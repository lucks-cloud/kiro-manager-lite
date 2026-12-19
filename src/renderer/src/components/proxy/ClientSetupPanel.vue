<script setup lang="ts">
/**
 * 「一键接入桌面 agent」面板：客户端卡片 + 详情弹窗 + 写入 / 还原的过程弹窗。
 *
 * 本地反代与 API反代两个页面 共用这一份：客户端列表、写入位置、原始备份都只有一套
 * （一个客户端同一时间只接一方，后写的覆盖先写的），所以状态都放在 proxy store 的 clients / busy 里，
 * 两边看到的永远是同一份。差别只在「写进去的是谁」：
 *  - local：写本地反代的地址与默认 Key，写之前要求已经生成 Key；
 *  - relay：写 API反代的当前供应商，没选供应商、供应商不支持该客户端的协议时不让写。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import {
  CopyOutlined,
  GlobalOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  RollbackOutlined,
  ThunderboltOutlined
} from '@ant-design/icons-vue'
import { I18nT, t } from '@/i18n'
import { useProxyStore } from '@/stores/proxy'
import { useRelayStore } from '@/stores/relay'
import { copyText } from '@/utils/ui'
import ClientIcon from '@/components/proxy/ClientIcon.vue'
import PathMenu from '@/components/common/PathMenu.vue'
import {
  CLI_TARGETS,
  CLIENT_META as clientMeta,
  CLIENT_RELAY_PROTOCOLS,
  OPENABLE,
  RELAY_PROTOCOL_LABEL
} from './clientMeta'
import type { ProxyClientState, ProxyClientTarget } from '@shared/types'

const props = defineProps<{ gateway: 'local' | 'relay' }>()

const store = useProxyStore()
const relayStore = useRelayStore()
const isRelay = computed(() => props.gateway === 'relay')

// 在实际展示面板时读取。两页快速切换时共用进行中的检测。
onMounted(() => { void store.ensureClients() })

/** 官网链接展示成去掉协议的短域名，卡片上不占地方 */
function siteLabel(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

function openSite(url: string): void {
  void window.api.openExternal(url)
}

/**
 * 每个目标的「重启才生效」提示。
 * 三个客户端都只在启动时读一次配置，桌面版还得完全退出（Cmd+Q / 托盘退出）才会重读。
 */
/** 一句话说明重启的必要性，不铺开讲原理 */
const RESTART_HINTS: Record<ProxyClientTarget, string> = {
  get claudeCode() { return t('proxy.restartHintClaudeCode') },
  get codex() { return t('proxy.restartHintCodex') },
  get codexApp() { return t('proxy.restartHintFullQuit') },
  get cursor() { return t('proxy.restartHintCursor') },
  get claudeApp() { return t('proxy.restartHintClaudeApp') },
  get kiroIde() { return t('proxy.restartHintKiroIde') },
  get vscode() { return t('proxy.restartHintVscode') },
  get deepseek() { return t('proxy.restartHintDeepseek') },
  get deepseekApp() { return t('proxy.restartHintDeepseekApp') },
  get workbuddy() { return t('proxy.restartHintWorkbuddy') },
  get qoder() { return t('proxy.restartHintQoder') },
  get zcode() { return t('proxy.restartHintZcode') },
  get kimi() { return t('proxy.restartHintKimi') }
}

/**
 * 写入 API反代供应商后的提示。
 * 本地反代那套里有几条点名了「带 Kiro 前缀的模型」「Kiro Manager Lite 供应商」，
 * 写的是第三方供应商时这些字样对不上，换成只说「当前供应商的模型」；其余几条与供应商无关，直接沿用。
 */
const RELAY_RESTART_HINTS: Record<ProxyClientTarget, string> = {
  get claudeCode() { return t('proxy.restartHintClaudeCode') },
  get codex() { return t('proxy.restartHintCodex') },
  get codexApp() { return t('proxy.restartHintFullQuit') },
  get cursor() { return t('proxy.restartHintCursor') },
  get claudeApp() { return t('proxy.restartHintClaudeApp') },
  get kiroIde() { return t('relay.restartHintKiroIde') },
  get vscode() { return t('relay.restartHintVscode') },
  get deepseek() { return t('proxy.restartHintDeepseek') },
  get deepseekApp() { return t('proxy.restartHintDeepseekApp') },
  get workbuddy() { return t('relay.restartHintWorkbuddy') },
  get qoder() { return t('relay.restartHintQoder') },
  get zcode() { return t('relay.restartHintZcode') },
  get kimi() { return t('relay.restartHintKimi') }
}

function stateOf(target: ProxyClientTarget): ProxyClientState | undefined {
  return store.clients.find((c) => c.target === target)
}

// ============ 卡片状态 ============

/**
 * 卡片右上角的状态角标与卡片下方的补充说明。
 *
 * 角标钉在卡片右上角、和名字抢同一行，只能放两三个字；「已接入其他供应商：xxx」这种长句放进
 * line（卡片第三行）和详情弹窗，角标只留短词，名字长了也不会被挤成省略号。
 * ok 表示接的正是当前这一边，卡片用绿色描边。
 */
interface ClientBadge {
  color: string
  /** 角标上的短词 */
  short: string
  /** 完整说法：角标的悬停提示、详情弹窗里的状态标签 */
  full: string
  /** 卡片第三行的补充说明，没有就不占这一行 */
  line?: string
  ok: boolean
}

/** 客户端能用的协议，用「或」连起来：只在说明「当前供应商不支持」时用 */
function protocolsText(target: ProxyClientTarget): string {
  return CLIENT_RELAY_PROTOCOLS[target].map((p) => RELAY_PROTOCOL_LABEL[p]).join(t('relay.protocolOr'))
}

/** API反代页 里「接的正是当前供应商」 */
function onCurrentProvider(item: ProxyClientState): boolean {
  const to = item.connectedTo
  return to?.kind === 'relay' && !!relayStore.currentId && to.providerId === relayStore.currentId
}

function badgeOf(item: ProxyClientState): ClientBadge {
  if (!item.installed) {
    const text = t('proxy.notInstalled')
    // 描边仍按「接的是不是这一边」算：装过、写过、后来卸了的，卡片照旧是绿边，和拆组件前一致
    return { color: 'default', short: text, full: text, ok: isRelay.value ? onCurrentProvider(item) : item.applied }
  }
  return isRelay.value ? relayBadge(item) : localBadge(item)
}

/** 本地反代页：applied 就是「接的是本地反代」，口径不变；接的是 API反代供应商时单独标出来 */
function localBadge(item: ProxyClientState): ClientBadge {
  if (item.applied) {
    return { color: 'success', short: t('proxy.connected'), full: t('proxy.pointedHere'), ok: true }
  }
  const to = item.connectedTo
  if (to?.kind === 'relay') {
    const full = t('relay.badgeOnRelay', { name: to.providerName })
    return { color: 'processing', short: t('relay.badgeOnRelayShort'), full, line: full, ok: false }
  }
  const text = t('proxy.notConfigured')
  return { color: 'default', short: text, full: text, ok: false }
}

/**
 * API反代页。顺序即优先级：
 * 接的就是当前供应商 → 没选供应商 → 当前供应商不支持 → 接的是别人 → 没接。
 * 「不支持」排在「接的是别人」前面：这时写入按钮是灰的，先告诉用户为什么点不了。
 */
function relayBadge(item: ProxyClientState): ClientBadge {
  const to = item.connectedTo
  if (onCurrentProvider(item)) {
    return { color: 'success', short: t('proxy.connected'), full: t('relay.badgeOnCurrent'), ok: true }
  }
  if (!relayStore.current) {
    const text = t('relay.badgeNoProvider')
    // 没选供应商时角标说不了接入关系，已经接在某一边的放到第三行
    let line: string | undefined
    if (to?.kind === 'local') line = t('relay.badgeOnLocal')
    else if (to?.kind === 'relay') line = t('relay.badgeOnRelay', { name: to.providerName })
    return { color: 'default', short: text, full: text, line, ok: false }
  }
  if (item.relaySupported === false) {
    return {
      color: 'warning',
      short: t('relay.badgeUnsupportedShort'),
      full: t('relay.badgeUnsupported'),
      line: t('relay.needsProtocolShort', { protocols: protocolsText(item.target) }),
      ok: false
    }
  }
  if (to?.kind === 'relay') {
    const full = t('relay.badgeOnOther', { name: to.providerName })
    return { color: 'processing', short: t('relay.badgeOnOtherShort'), full, line: full, ok: false }
  }
  if (to?.kind === 'local') {
    const full = t('relay.badgeOnLocal')
    return { color: 'processing', short: t('relay.badgeOnLocalShort'), full, line: full, ok: false }
  }
  const text = t('proxy.notConfigured')
  return { color: 'default', short: text, full: text, ok: false }
}

/**
 * 客户端分两组展示。
 *
 * Codex / Claude 的命令行版与桌面版是两件不同的事：前者各自读自己的配置文件，
 * 后者只认全局默认或专门的 3P 配置。混在一堆里用户会以为写一个另一个也跟着走反代，
 * 所以按运行形态分组，各自独立写入 / 还原。
 */
const clientGroups = computed(() => {
  const groups: { title: string; hint: string; targets: ProxyClientTarget[] }[] = [
    {
      title: t('proxy.groupCli'),
      hint: t('proxy.groupCliHint'),
      targets: ['claudeCode', 'codex', 'deepseek']
    },
    {
      title: t('proxy.groupDesktop'),
      hint: t('proxy.groupDesktopHint'),
      targets: [
        'claudeApp',
        'codexApp',
        'deepseekApp',
        'cursor',
        'kiroIde',
        'vscode',
        'workbuddy',
        'qoder',
        'zcode',
        'kimi'
      ]
    }
  ]
  return groups
    .map((group) => ({
      ...group,
      /*
       * 按 targets 的顺序排，而不是主进程返回的顺序：
       * 只 filter 的话卡片顺序取决于主进程列表，这里改 targets 顺序不会生效。
       * 角标在这里一并算好：模板里每张卡片要用好几次，不必每次重算。
       */
      items: group.targets
        .map((target) => stateOf(target))
        .filter((item): item is ProxyClientState => !!item)
        .map((item) => ({ item, badge: badgeOf(item) }))
    }))
    .filter((group) => group.items.length)
})

// ============ 写入 / 还原 ============

/**
 * 写入 / 还原之后的「重启客户端」引导。
 *
 * 这两个客户端都只在启动时读一次配置文件，已经开着的会话不会跟着变，
 * 所以完成后必须明确告诉用户去重启，而不是只弹一句 toast 就完事。
 */
interface ClientPrompt {
  target: ProxyClientTarget
  action: 'apply' | 'restore'
  /**
   * confirm：先说清楚要改什么，等用户点确认；
   * running：正在写入（可能要装 Cursor++，耗时较长）；
   * done / failed：已有结果。
   */
  stage: 'confirm' | 'running' | 'done' | 'failed'
  /** API反代写入时，确认那一刻的当前供应商名：过程中换了当前供应商，弹窗里的说法也不跟着变 */
  providerName?: string
  command?: string
  warning?: string
  error?: string
}
const clientPrompt = ref<ClientPrompt | null>(null)

/**
 * 写入过程的实时日志。
 * Cursor 首次接入会运行内置的 Cursor++ 离线安装器。
 */
const applyProgress = ref<{ target: ProxyClientTarget; lines: string[] } | null>(null)
let stopProgress: (() => void) | null = null

onMounted(() => {
  stopProgress = window.api.onProxyClientProgress(({ target, line }) => {
    if (!applyProgress.value || applyProgress.value.target !== target) {
      applyProgress.value = { target, lines: [] }
    }
    // 只留最近 200 行，安装日志很长
    const lines = applyProgress.value.lines
    lines.push(line)
    if (lines.length > 200) lines.splice(0, lines.length - 200)
  })
})

onUnmounted(() => stopProgress?.())

const promptTitle = computed(() => {
  const prompt = clientPrompt.value
  if (!prompt) return ''
  const name = clientMeta[prompt.target].name
  const apply = prompt.action === 'apply'
  if (prompt.stage === 'confirm') {
    return apply ? t('proxy.promptTitleApplyConfirm', { name }) : t('proxy.promptTitleRestoreConfirm', { name })
  }
  if (prompt.stage === 'running') {
    return apply ? t('proxy.promptTitleApplyRunning', { name }) : t('proxy.promptTitleRestoreRunning', { name })
  }
  if (prompt.stage === 'failed') {
    return apply ? t('proxy.promptTitleApplyFailed', { name }) : t('proxy.promptTitleRestoreFailed', { name })
  }
  return apply ? t('proxy.promptTitleApplyDone', { name }) : t('proxy.promptTitleRestoreDone', { name })
})

/** 成功一步的副标题：写入 API反代用不点名 Kiro 的那套；还原两边是同一件事，沿用原来的 */
const promptHint = computed(() => {
  const prompt = clientPrompt.value
  if (!prompt) return ''
  if (prompt.target === 'cursor' && prompt.action === 'restore') return t('proxy.confirmRestoreCursor')
  if (prompt.target === 'kiroIde' && prompt.action === 'restore') return t('proxy.restartHintFullQuit')
  const hints = prompt.action === 'apply' && isRelay.value ? RELAY_RESTART_HINTS : RESTART_HINTS
  return hints[prompt.target]
})

/**
 * 确认这一步要讲清楚的事：改哪些文件、能不能撤销、有没有额外副作用。
 * 只说会影响用户决定的，不铺开讲原理。
 */
const confirmLines = computed<string[]>(() => {
  const prompt = clientPrompt.value
  if (!prompt) return []
  const name = clientMeta[prompt.target].name

  if (prompt.action === 'restore') {
    const lines = [t('proxy.confirmRestore', { name })]
    if (prompt.target === 'codexApp') {
      lines.push(t('proxy.confirmRestoreCodexApp'))
    }
    if (prompt.target === 'cursor') {
      lines.push(t('proxy.confirmRestoreCursor'))
    }
    return lines
  }

  return isRelay.value ? relayApplyLines(prompt) : localApplyLines(prompt)
})

function localApplyLines(prompt: ClientPrompt): string[] {
  const name = clientMeta[prompt.target].name
  const lines = [prompt.target === 'kiroIde' ? t('proxy.restartHintKiroIde') : t('proxy.confirmApply', { name })]
  // 两边共用一个写入位置：现在接的是 API反代供应商的话，写入后就换成本地反代了，得先说一声
  const to = stateOf(prompt.target)?.connectedTo
  if (to?.kind === 'relay') {
    lines.push(t('relay.confirmOverwriteRelay', { name, provider: to.providerName }))
  }
  // 桌面版没有 profile 机制，只能改全局默认；而且运行时它会回写配置，必须先退出
  if (prompt.target === 'codexApp') {
    lines.push(t('proxy.confirmApplyCodexAppProvider'))
    lines.push(t('proxy.confirmApplyCodexAppQuit'))
  }
  if (prompt.target === 'cursor') {
    lines.push(t('proxy.confirmApplyCursor'))
  }
  if (prompt.target === 'claudeApp') {
    lines.push(t('proxy.confirmApplyClaudeApp'))
  }
  if (prompt.target === 'vscode') {
    lines.push(t('proxy.confirmApplyVscodeEndpoints'))
    lines.push(t('proxy.confirmApplyVscodeKey'))
  }
  // 桌面版和命令行版是两份互不相干的 profile，这点不说清楚用户会以为写一次就都通了
  if (prompt.target === 'deepseekApp') {
    lines.push(t('proxy.confirmApplyDeepseekAppProfile'))
    lines.push(t('proxy.confirmApplyDeepseekAppModel'))
    lines.push(t('proxy.confirmApplyDeepseekAppReload'))
  }
  if (prompt.target === 'qoder') {
    lines.push(t('proxy.confirmApplyQoderProviders'))
    lines.push(t('proxy.confirmApplyQoderVisible'))
  }
  if (prompt.target === 'kimi') {
    lines.push(t('proxy.confirmApplyKimi'))
  }
  if (prompt.target === 'zcode') {
    lines.push(t('proxy.confirmApplyZcode'))
  }
  if (prompt.target === 'workbuddy') {
    lines.push(t('proxy.confirmApplyWorkbuddy'))
  }
  return lines
}

/**
 * API反代的确认说明。与本地反代逐条对应，凡是提到「本地反代」「Kiro」的换成当前供应商，
 * 与写入对象无关的几条（桌面版要先退出、Cursor 首次要装 Cursor++ 等）直接沿用。
 */
function relayApplyLines(prompt: ClientPrompt): string[] {
  const name = clientMeta[prompt.target].name
  const lines = prompt.target === 'kiroIde'
    ? [t('relay.currentProviderTag', { name: prompt.providerName ?? '' }), t('relay.restartHintKiroIde')]
    : [t('relay.confirmApply', { name, provider: prompt.providerName ?? '' })]
  const to = stateOf(prompt.target)?.connectedTo
  if (to?.kind === 'local') {
    lines.push(t('relay.confirmOverwriteLocal', { name }))
  } else if (to?.kind === 'relay' && to.providerId !== relayStore.currentId) {
    lines.push(t('relay.confirmOverwriteOther', { name, provider: to.providerName }))
  }
  if (prompt.target === 'codexApp') {
    lines.push(t('relay.confirmApplyCodexAppProvider'))
    lines.push(t('proxy.confirmApplyCodexAppQuit'))
  }
  if (prompt.target === 'cursor') {
    lines.push(t('proxy.confirmApplyCursor'))
  }
  if (prompt.target === 'claudeApp') {
    lines.push(t('relay.confirmApplyClaudeApp'))
  }
  if (prompt.target === 'vscode') {
    lines.push(t('relay.confirmApplyVscodeEndpoints'))
    lines.push(t('proxy.confirmApplyVscodeKey'))
  }
  if (prompt.target === 'deepseekApp') {
    lines.push(t('proxy.confirmApplyDeepseekAppProfile'))
    lines.push(t('relay.confirmApplyDeepseekAppModel'))
    lines.push(t('proxy.confirmApplyDeepseekAppReload'))
  }
  if (prompt.target === 'qoder') {
    lines.push(t('relay.confirmApplyQoderProviders'))
    lines.push(t('proxy.confirmApplyQoderVisible'))
  }
  if (prompt.target === 'kimi') {
    lines.push(t('relay.confirmApplyKimi'))
  }
  if (prompt.target === 'zcode') {
    lines.push(t('relay.confirmApplyZcode'))
  }
  if (prompt.target === 'workbuddy') {
    lines.push(t('relay.confirmApplyWorkbuddy'))
  }
  return lines
}

/**
 * 客户端详情弹窗。
 * 列表卡片只放图标、名字、官网，配置文件路径与写入/还原/启动按钮都收进这里，
 * 免得八个客户端把整页撑成一堵字墙。
 */
const clientDetail = ref<ProxyClientTarget | null>(null)

const detailState = computed(() => {
  const target = clientDetail.value
  if (!target) return null
  return stateOf(target) ?? null
})

const detailBadge = computed(() => (detailState.value ? badgeOf(detailState.value) : null))

/**
 * API反代页 的详情弹窗里补一个「现在接的是谁」。
 * 状态标签显示「未选择供应商 / 当前供应商不支持」时优先说的是为什么写不了，
 * 这时客户端其实可能已经接在本地反代或某个供应商上，不补一句用户就看不到了。
 */
const detailConnection = computed(() => {
  const state = detailState.value
  const to = state?.connectedTo
  if (!isRelay.value || !state?.installed || !to || onCurrentProvider(state)) return ''
  if (relayStore.current && state.relaySupported !== false) return ''
  return to.kind === 'local' ? t('relay.badgeOnLocal') : t('relay.badgeOnRelay', { name: to.providerName })
})

/** API反代页 里写入按钮能不能点：没装、没选供应商、协议对不上都不让写 */
const relayApplyDisabled = computed(() => {
  const state = detailState.value
  if (!state) return true
  return !state.installed || !relayStore.current || state.relaySupported === false
})

/**
 * API反代页 里写入按钮为什么是灰的（悬停提示与弹窗里的警告）；能写时为空。
 * 没装的情况沿用主进程给的 warning，和本地反代页 一致。
 */
const relayBlockReason = computed(() => {
  const state = detailState.value
  if (!state || !isRelay.value) return ''
  if (!state.installed) return state.warning ?? ''
  const provider = relayStore.current
  if (!provider) return t('relay.selectProviderFirst')
  if (state.relaySupported === false) {
    return t('relay.needsProtocol', {
      name: clientMeta[state.target].name,
      protocols: protocolsText(state.target),
      provider: provider.name
    })
  }
  return ''
})

/** 开弹窗，停在确认这一步；真正的写入由 runClientAction 触发 */
function applyClient(target: ProxyClientTarget): void {
  if (isRelay.value) {
    const provider = relayStore.current
    if (!provider) return void message.warning(t('relay.selectProviderFirst'))
    clientDetail.value = null
    clientPrompt.value = { target, action: 'apply', stage: 'confirm', providerName: provider.name }
    return
  }
  if (!store.config.apiKey.trim()) {
    return void message.warning(t('proxy.generateKeyFirst'))
  }
  clientDetail.value = null
  clientPrompt.value = { target, action: 'apply', stage: 'confirm' }
}

function restoreClient(target: ProxyClientTarget): void {
  clientDetail.value = null
  clientPrompt.value = { target, action: 'restore', stage: 'confirm' }
}

/**
 * 执行写入 / 还原。
 * 在同一个弹窗内保留扩展安装、配置写入的进度和结果。
 */
async function runClientAction(): Promise<void> {
  const prompt = clientPrompt.value
  if (!prompt) return
  const { target, action, providerName } = prompt

  applyProgress.value = { target, lines: [] }
  clientPrompt.value = { target, action, providerName, stage: 'running' }

  let result: { state?: ProxyClientState; error?: string }
  if (action === 'restore') result = await store.restoreClient(target)
  else if (isRelay.value) result = await store.applyRelayClient(target)
  else result = await store.applyClient(target)
  const { state, error } = result

  clientPrompt.value = {
    target,
    action,
    providerName,
    stage: error ? 'failed' : 'done',
    command: action === 'apply' ? state?.command : undefined,
    warning: state?.warning,
    error
  }
}

/** 当前弹窗对应客户端的进度日志 */
const failLogLines = computed(() => {
  const prompt = clientPrompt.value
  const progress = applyProgress.value
  return prompt && progress && progress.target === prompt.target ? progress.lines : []
})

/** 复制写入/还原失败的完整日志，方便用户反馈排查 */
function copyFailLog(): void {
  const prompt = clientPrompt.value
  if (!prompt) return
  const name = clientMeta[prompt.target].name
  const parts: string[] = [
    prompt.action === 'apply'
      ? t('proxy.copyLogTitleApply', { name })
      : t('proxy.copyLogTitleRestore', { name }),
    t('proxy.copyLogTime', { time: new Date().toLocaleString() }),
    t('proxy.copyLogPlatform', { platform: navigator.userAgent })
  ]
  if (prompt.error) parts.push(t('proxy.copyLogError', { error: prompt.error }))
  // 只取这次操作的进度：别的客户端的日志混进来会误导排查
  const lines = failLogLines.value
  if (lines.length) parts.push('', t('proxy.copyLogDetails'), ...lines)
  copyText(parts.join('\n'), t('proxy.logCopied'))
}

// ============ 打开 / 重启客户端 ============

/**
 * 代为打开 / 重启客户端。
 * 图形界面的由主进程退出再拉起，命令行的开一个新终端窗口跑对应命令。
 */
const launching = ref(false)

async function openClient(target: ProxyClientTarget): Promise<void> {
  launching.value = true
  try {
    const res = await window.api.openProxyClient(target)
    if (res.success) {
      message.success(t('proxy.clientLaunched', { name: clientMeta[target].name }))
      clientPrompt.value = null
      clientDetail.value = null
    } else {
      message.error(res.error || t('proxy.launchFailed'))
    }
  } finally {
    launching.value = false
  }
}

/**
 * 按钮文案。
 * 图形界面客户端能探测进程，据此说「重启」还是「打开」；
 * 命令行客户端没有常驻进程，一律是「打开终端」。
 */
function openVerb(target: ProxyClientTarget): string {
  if (CLI_TARGETS.includes(target)) return t('proxy.openInTerminal')
  return stateOf(target)?.appRunning ? t('proxy.restartApp') : t('proxy.openApp')
}

/** 写入成功后的「立即打开 / 重启」按钮：动词和客户端名的语序各语言不同，按 openVerb 的三种情况各用一整句 */
function openNowLabel(target: ProxyClientTarget): string {
  const name = clientMeta[target].name
  if (CLI_TARGETS.includes(target)) return t('proxy.openNowTerminal', { name })
  return stateOf(target)?.appRunning ? t('proxy.openNowRestart', { name }) : t('proxy.openNowOpen', { name })
}

/** 确认这一步展示的文件列表，比一句「本地配置文件」具体 */
const promptPaths = computed(() => {
  const target = clientPrompt.value?.target
  if (!target) return []
  return stateOf(target)?.paths ?? []
})

/** 步骤条：确认 → 执行 → 完成 */
const promptStep = computed(() => {
  const stage = clientPrompt.value?.stage
  if (stage === 'confirm') return 0
  if (stage === 'running') return 1
  return 2
})

/** 弹窗底部按钮：只在写入/还原成功后出现 */
const promptApp = computed(() => {
  const prompt = clientPrompt.value
  if (!prompt || prompt.stage !== 'done') return null
  const target = prompt.target
  if (!OPENABLE.includes(target)) return null
  return { verb: openNowLabel(target), target }
})

// ============ 安装位置与配置文件 ============

/**
 * 手动指定安装位置。选择框由主进程弹出并校验（选错了应用会直接报错、不保存），
 * 这里只负责把刷新后的状态放回 store；用户点取消时 data 为 null，不提示。
 */
async function pickInstallPath(target: ProxyClientTarget): Promise<void> {
  const res = await window.api.pickProxyClientPath(target)
  if (!res.success) return void message.error(res.error || t('proxy.setFailed'))
  if (!res.data) return
  store.replaceClients(res.data)
  message.success(t('proxy.installPathSet', { name: clientMeta[target].name }))
}

const rechecking = ref(false)

async function recheckInstall(): Promise<void> {
  const target = clientDetail.value
  if (!target) return
  rechecking.value = true
  try {
    await store.loadClients(true)
    const installed = stateOf(target)?.installed
    if (installed) message.success(t('proxy.installDetected', { name: clientMeta[target].name }))
    else message.warning(t('proxy.installStillMissing', { name: clientMeta[target].name }))
  } finally {
    rechecking.value = false
  }
}

async function clearInstallPath(target: ProxyClientTarget): Promise<void> {
  const res = await window.api.clearProxyClientPath(target)
  if (!res.success || !res.data) return void message.error(res.error || t('proxy.operationFailed'))
  store.replaceClients(res.data)
  message.success(t('proxy.autoDetectRestored'))
}

async function revealPath(target: ProxyClientTarget, index: number): Promise<void> {
  const res = await window.api.revealProxyClientFile(target, index)
  if (!res.success) message.error(res.error || t('proxy.revealFailed'))
}
</script>

<template>
  <!-- 客户端接入 -->
  <a-card class="tool-card" :bordered="false" :title="$t('proxy.clientsTitle')">
    <!-- API反代页：写进去的是谁放在标题栏右侧，一眼看到不用往上翻 -->
    <template v-if="isRelay" #extra>
      <a-tag v-if="relayStore.current" :bordered="false" color="processing" class="current-tag">
        {{ $t('relay.currentProviderTag', { name: relayStore.current.name }) }}
      </a-tag>
      <a-tag v-else :bordered="false" color="default" class="current-tag">{{ $t('relay.badgeNoProvider') }}</a-tag>
    </template>

    <div v-for="group in clientGroups" :key="group.title" class="client-group">
      <div class="client-group-head">
        <span class="client-group-title">{{ group.title }}</span>
        <span class="muted client-group-hint">{{ group.hint }}</span>
      </div>
      <!-- 卡片只回答「这是谁、配了没」，改什么文件、怎么写都在点开后的弹窗里 -->
      <div class="client-grid">
        <div
          v-for="{ item, badge } in group.items"
          :key="item.target"
          class="client-tile"
          :class="{ applied: badge.ok, off: !item.installed }"
          role="button"
          tabindex="0"
          @click="clientDetail = item.target"
          @keydown.enter.prevent="clientDetail = item.target"
          @keydown.space.prevent="clientDetail = item.target"
        >
          <!-- 状态角标：钉在右上角，不跟名字抢一行，名字长了也不会把它挤掉 -->
          <!-- 悬停给完整说法：API反代页 的角标是缩写；本地反代页 的老状态不加，保持原样 -->
          <a-tag
            :bordered="false"
            :color="badge.color"
            class="tile-badge"
            :title="isRelay || badge.line ? badge.full : undefined"
          >
            {{ badge.short }}
          </a-tag>
          <span class="tile-icon"><ClientIcon :target="item.target" :size="36" /></span>
          <span class="tile-main">
            <span class="tile-head">
              <strong class="tile-name">{{ clientMeta[item.target].name }}</strong>
            </span>
            <!--
              卡片上只写厂商、不放链接：整张卡片本身是打开详情的点击区，
              里面再嵌一个跳外链的热区很容易误触。要访问官网去详情弹窗里点。
            -->
            <span class="tile-site">{{ $t('proxy.vendor', { vendor: clientMeta[item.target].vendor }) }}</span>
            <!-- 接的是另一边、或当前供应商不支持时的补充说明；角标放不下这么长的话 -->
            <span v-if="badge.line" class="tile-line" :class="badge.color" :title="badge.line">{{ badge.line }}</span>
          </span>
        </div>
      </div>
    </div>
    <div class="tool-hint">
      <template v-if="isRelay">{{ $t('relay.clientsHint') }}</template>
      <I18nT v-else keypath="proxy.clientsHint">
        <template #url><span class="mono">{{ store.openAiBaseUrl }}</span></template>
      </I18nT>
    </div>
  </a-card>

  <!--
    客户端详情：状态 + 官网 + 配置文件目录 + 写入/还原/启动。
    列表上只留图标、名字和官网，这些细节等用户真要动手时再给。
  -->
  <a-modal
    v-if="detailState"
    :open="true"
    :width="640"
    centered
    :footer="null"
    @cancel="clientDetail = null"
  >
    <template #title>
      <span class="modal-title">
        <ClientIcon v-if="detailState" :target="detailState.target" :size="18" />
        {{ detailState ? clientMeta[detailState.target].name : '' }}
      </span>
    </template>

    <div v-if="detailState && detailBadge" class="client-detail">
      <div class="cd-top">
        <a-tag :bordered="false" :color="detailBadge.color">{{ detailBadge.full }}</a-tag>
        <a-tag v-if="detailConnection" :bordered="false" color="processing">{{ detailConnection }}</a-tag>
        <!-- 和左边的状态 tag 同一种 a-tag（无边框、default 色），只多一个地球图标和点击 -->
        <a-tag
          :bordered="false"
          color="default"
          class="cd-site"
          :title="clientMeta[detailState.target].site"
          @click="openSite(clientMeta[detailState.target].site)"
        >
          <template #icon><GlobalOutlined /></template>
          {{ siteLabel(clientMeta[detailState.target].site) }}
        </a-tag>
      </div>

      <a-alert
        v-if="detailState.target === 'cursor' && detailState.installed"
        type="info"
        show-icon
        :message="$t('proxy.confirmApplyCursor')"
      />
      <a-alert
        v-if="detailState.warning"
        :type="detailState.installed ? 'info' : 'warning'"
        show-icon
      >
        <template #message>
          {{ detailState.warning }}
          <!-- 装在非默认位置时自动检测会漏，让用户自己指一次 -->
          <template v-if="!detailState.installed">
          <I18nT keypath="proxy.installedPickHint">
            <template #link>
              <a
                class="pick-link"
                role="button"
                tabindex="0"
                @click="pickInstallPath(detailState.target)"
                @keydown.enter="pickInstallPath(detailState.target)"
              >{{ $t('proxy.clickToSet') }}</a>
            </template>
          </I18nT>
          </template>
        </template>
      </a-alert>

      <!-- API反代：已安装但写不了（没选供应商 / 协议不对），把原因摆出来，不让用户对着灰按钮猜 -->
      <a-alert
        v-if="isRelay && detailState.installed && relayBlockReason"
        type="warning"
        show-icon
        :message="relayBlockReason"
      />

      <!-- API反代：客户端里写的是本机转发地址，再由它转给哪个供应商、哪个地址，点写入之前看得到 -->
      <div v-if="isRelay && relayStore.current" class="cd-sect">
        <div class="cd-title">{{ $t('relay.currentProvider') }}</div>
        <div class="client-path">
          <span class="cd-provider">{{ relayStore.current.name }}</span>
          <span class="mono">{{ relayStore.current.baseUrl }}</span>
        </div>
        <div class="client-path">
          <span class="cd-provider">{{ $t('relay.serverLabel') }}</span>
          <span class="mono">{{ relayStore.server.baseUrl }}</span>
        </div>
      </div>

      <!-- 认的是哪一份：同一台机器上装了多份（或便携版）时，用户得能看出来、能改 -->
      <div v-if="detailState.installPath" class="cd-sect">
        <div class="cd-title">
          {{ $t('proxy.installLocation') }}
          <a-tag v-if="detailState.customPath" :bordered="false" color="processing" class="mini-tag">
            {{ $t('proxy.customPathTag') }}
          </a-tag>
        </div>
        <div class="client-path">
          <span class="mono">{{ detailState.installPath }}</span>
          <a-button type="link" size="small" @click="pickInstallPath(detailState.target)">
            {{ detailState.customPath ? $t('proxy.reselect') : $t('proxy.change') }}
          </a-button>
          <a-button
            v-if="detailState.customPath"
            type="link"
            size="small"
            @click="clearInstallPath(detailState.target)"
          >
            {{ $t('proxy.restoreAutoDetect') }}
          </a-button>
        </div>
      </div>

      <!-- Codex 走 profile，不带参数不会用到我们的配置，这行必须给出来 -->
      <div v-if="detailState.command" class="cd-sect">
        <div class="cd-title">{{ $t('proxy.launchCommand') }}</div>
        <div class="restart-cmd">
          <span class="mono">{{ detailState.command }}</span>
          <a-button
            type="text"
            size="small"
            @click="copyText(detailState.command, $t('proxy.commandCopied'))"
          >
            <template #icon><CopyOutlined /></template>
          </a-button>
        </div>
      </div>

      <div v-if="detailState.paths.length" class="cd-sect">
        <div class="cd-title">{{ $t('proxy.configFiles') }}</div>
        <div v-for="(path, index) in detailState.paths" :key="path" class="client-path">
          <PathMenu :path="path" @reveal="revealPath(detailState.target, index)" />
        </div>
      </div>

      <!-- 要不要重启在写入成功那一步再说，这里只放操作 -->
      <div class="cd-actions">
        <!-- 刚装完不用关弹窗再开：点一下重新查。已装的用不上，不显示 -->
        <a-button
          v-if="!detailState.installed"
          class="cd-recheck"
          :loading="rechecking"
          @click="recheckInstall"
        >
          <template #icon><ReloadOutlined /></template>
          {{ $t('proxy.recheck') }}
        </a-button>
        <!-- 没装就禁掉：写下去只会给不存在的客户端造出配置文件；API反代另外要求有供应商、协议对得上 -->
        <a-tooltip v-if="isRelay" :title="relayBlockReason">
          <a-button
            type="primary"
            :disabled="relayApplyDisabled"
            :loading="store.busy === `apply:${detailState.target}`"
            @click="applyClient(detailState.target)"
          >
            <template #icon><ThunderboltOutlined /></template>
            {{ $t('relay.applyCurrent') }}
          </a-button>
        </a-tooltip>
        <a-tooltip v-else :title="detailState.installed ? '' : detailState.warning">
          <a-button
            type="primary"
            :disabled="!detailState.installed"
            :loading="store.busy === `apply:${detailState.target}`"
            @click="applyClient(detailState.target)"
          >
            <template #icon><ThunderboltOutlined /></template>
            {{ $t('proxy.oneClickApply') }}
          </a-button>
        </a-tooltip>
        <a-button
          :disabled="!detailState.hasBackup"
          :loading="store.busy === `restore:${detailState.target}`"
          @click="restoreClient(detailState.target)"
        >
          <template #icon><RollbackOutlined /></template>
          {{ $t('proxy.restore') }}
        </a-button>
        <!-- 代为打开 / 重启：图形界面退出再拉起，命令行开新终端 -->
        <a-button
          v-if="OPENABLE.includes(detailState.target)"
          :disabled="!detailState.installed"
          :loading="launching"
          @click="openClient(detailState.target)"
        >
          <template #icon><PlayCircleOutlined /></template>
          {{ openVerb(detailState.target) }}
        </a-button>
      </div>
    </div>
  </a-modal>

  <!--
    写入 / 还原的过程与结果。
    尺寸、居中、固定高度都与「订阅管理」弹窗一致：加载完不会整块跳一下。
  -->
  <a-modal
    v-if="clientPrompt"
    :open="true"
    centered
    width="820px"
    :footer="null"
    :mask-closable="clientPrompt.stage !== 'running'"
    :closable="clientPrompt.stage !== 'running'"
    @cancel="clientPrompt = null"
  >
    <template #title>
      <span class="modal-title">
        <ClientIcon :target="clientPrompt.target" :size="18" />
        {{ promptTitle }}
      </span>
    </template>

    <div class="modal-body">
      <a-steps
        class="prompt-steps"
        size="small"
        :current="promptStep"
        :status="clientPrompt.stage === 'failed' ? 'error' : 'process'"
        :items="[
          { title: $t('proxy.stepConfirm') },
          { title: clientPrompt.action === 'apply' ? $t('proxy.stepApply') : $t('proxy.stepRestore') },
          { title: $t('common.done') }
        ]"
      />

      <!-- 第一步：说清楚要改什么、能不能撤销，再让用户点 -->
      <div v-if="clientPrompt.stage === 'confirm'" class="stage">
        <a-result
          status="warning"
          :title="promptTitle"
          :sub-title="$t('proxy.filesToModify', { name: clientMeta[clientPrompt.target].name })"
        >
          <template #extra>
            <div class="result-extra">
              <ul class="confirm-list">
                <li v-for="(line, i) in confirmLines" :key="i">{{ line }}</li>
              </ul>

              <!-- 把实际会动到的文件列出来，比一句「本地配置文件」具体得多 -->
              <div v-if="promptPaths.length" class="confirm-paths">
                <div v-for="p in promptPaths" :key="p" class="mono">{{ p }}</div>
              </div>

              <a-space>
                <a-button @click="clientPrompt = null">{{ $t('common.cancel') }}</a-button>
                <a-button
                  type="primary"
                  :danger="clientPrompt.action === 'restore'"
                  @click="runClientAction()"
                >
                  <template #icon><ThunderboltOutlined /></template>
                  {{ clientPrompt.action === 'apply' ? $t('proxy.startApply') : $t('proxy.startRestore') }}
                </a-button>
              </a-space>
            </div>
          </template>
        </a-result>
      </div>

      <!-- 进行中：转圈 + 实时日志，Cursor 首次要装 Cursor++ -->
      <div v-else-if="clientPrompt.stage === 'running'" class="stage">
        <a-spin size="large" />
        <span class="stage-text muted">
          {{
            applyProgress && applyProgress.lines.length
              ? applyProgress.lines[applyProgress.lines.length - 1]
              : $t('proxy.writingConfig')
          }}
        </span>
        <div v-if="applyProgress && applyProgress.lines.length > 1" class="stage-log">
          <div v-for="(line, i) in applyProgress.lines.slice(-8)" :key="i" class="mono">
            {{ line }}
          </div>
        </div>
      </div>

      <!-- 失败：原始报错留在屏幕上，给关闭 / 重试 -->
      <div v-else-if="clientPrompt.stage === 'failed'" class="stage">
        <a-result
          status="error"
          :title="
            clientPrompt.action === 'apply'
              ? $t('proxy.promptTitleApplyFailed', { name: clientMeta[clientPrompt.target].name })
              : $t('proxy.promptTitleRestoreFailed', { name: clientMeta[clientPrompt.target].name })
          "
          :sub-title="clientPrompt.error"
        >
          <template #extra>
            <!-- 报错里常写「详见上面的日志」，失败时把最后几行留在屏幕上，完整内容走复制 -->
            <div v-if="failLogLines.length" class="stage-log fail-log">
              <div v-for="(line, i) in failLogLines.slice(-8)" :key="i" class="mono">
                {{ line }}
              </div>
            </div>
            <a-space>
              <a-button @click="clientPrompt = null">{{ $t('common.close') }}</a-button>
              <a-button @click="copyFailLog()">
                <template #icon><CopyOutlined /></template>
                {{ $t('proxy.copyLog') }}
              </a-button>
              <a-button
                type="primary"
                @click="
                  clientPrompt.action === 'apply'
                    ? applyClient(clientPrompt.target)
                    : restoreClient(clientPrompt.target)
                "
              >
                <template #icon><ReloadOutlined /></template>
                {{ $t('common.retry') }}
              </a-button>
            </a-space>
          </template>
        </a-result>
      </div>

      <!-- 成功：图标 + 标题 + 说明 + 打开/重启 -->
      <div v-else class="stage">
        <a-result
          status="success"
          :title="
            clientPrompt.action === 'apply'
              ? $t('proxy.resultApplied', { name: clientMeta[clientPrompt.target].name })
              : $t('proxy.resultRestored', { name: clientMeta[clientPrompt.target].name })
          "
          :sub-title="promptHint"
        >
          <template #extra>
            <div class="result-extra">
              <!-- 命令行版靠 --profile 生效，这条命令必须给出来 -->
              <div v-if="clientPrompt.action === 'apply' && clientPrompt.command" class="restart-cmd">
                <!-- 标签只是说明，复制按钮只复制命令本身 -->
                <span class="cmd-label">{{ $t('proxy.runInTerminal') }}</span>
                <span class="mono">{{ clientPrompt.command }}</span>
                <a-button
                  type="text"
                  size="small"
                  @click="copyText(clientPrompt.command, $t('proxy.commandCopied'))"
                >
                  <template #icon><CopyOutlined /></template>
                </a-button>
              </div>

              <!-- 只有真正会导致连不上的问题才提示 -->
              <a-alert
                v-if="clientPrompt.warning"
                type="warning"
                show-icon
                :message="clientPrompt.warning"
              />

              <!--
                按钮直接作 a-space 的子节点，别再包一层 <template v-if>：
                a-space 按子节点逐个加间距，包起来的两个按钮会被当成一个节点，中间一点空隙都没有。
              -->
              <a-space :size="12" class="result-actions">
                <a-button v-if="promptApp" :disabled="launching" @click="clientPrompt = null">
                  {{ $t('proxy.later') }}
                </a-button>
                <a-button
                  v-if="promptApp"
                  type="primary"
                  :loading="launching"
                  @click="openClient(promptApp.target)"
                >
                  <template #icon><PlayCircleOutlined /></template>
                  {{ promptApp.verb }}
                </a-button>
                <a-button v-else type="primary" @click="clientPrompt = null">{{ $t('proxy.gotIt') }}</a-button>
              </a-space>
            </div>
          </template>
        </a-result>
      </div>
    </div>
  </a-modal>
</template>

<style scoped>
/* 以下样式从 ProxyView 原样搬来：本地反代页 的外观不能因为拆组件而变 */
/* 无边框 a-card 默认带一层阴影，这里去掉，只保留描边 */
.tool-card { border: 1px solid var(--kal-border); box-shadow: none; }
.tool-hint { margin-top: 10px; color: var(--kal-muted); font-size: 12px; line-height: 1.7; }
.mini-tag { margin: 0; font-size: 11px; line-height: 17px; }
.current-tag { margin: 0; }

/*
 * 未安装提示里的「点击此处设置」：在警告色的文字里要能认出是可点的。
 * 没有 href 的 <a> 浏览器不给手型，得自己补；悬停时铺一层浅主题色底，确认是可点的。
 */
.pick-link {
  margin: 0 2px;
  padding: 0 2px;
  border-radius: 3px;
  color: var(--kal-primary);
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}
.pick-link:hover,
.pick-link:focus-visible {
  color: var(--kal-primary);
  background: color-mix(in srgb, var(--kal-primary) 12%, transparent);
  outline: none;
}
.cd-title .mini-tag { margin-left: 6px; }

.client-group + .client-group { margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--kal-border); }
.client-group-head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 10px; }
.client-group-title { font-size: 13px; font-weight: 600; }
.client-group-hint { font-size: 12px; }

/* 客户端卡片：左图标右文字，圆角包裹，整块可点 */
.client-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(305px, 1fr));
  gap: 10px;
}
.client-tile {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--kal-border);
  border-radius: 12px;
  background: var(--kal-block-bg);
  cursor: pointer;
  transition: border-color 0.15s;
}
.client-tile.applied { border-color: color-mix(in srgb, #52c41a 45%, transparent); }
.client-tile:hover,
.client-tile:focus-visible {
  border-color: var(--kal-primary);
  outline: none;
}
.client-tile:is(:hover, :focus-visible) .tile-name { color: var(--kal-primary); }
.client-tile.off { opacity: 0.68; }
.tile-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 56px;
  height: 56px;
  border-radius: 14px;
  background: var(--kal-card-bg, rgba(255, 255, 255, 0.55));
}
/*
 * 右边这一栏占满卡片剩余宽度（flex: 1），标题和链接都按整宽排、超出省略。
 * 角标只压在第一行的右上角，所以只给标题那一行留出角标的宽度；
 * 不要给整张卡片右侧留白，否则链接那一行也会被白白吃掉一截。
 */
.tile-main { display: flex; flex: 1 1 auto; flex-direction: column; gap: 3px; min-width: 0; }
.tile-head { display: flex; align-items: center; gap: 6px; min-width: 0; padding-right: 44px; }
.tile-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
}
/*
 * 状态角标贴死在卡片右上角，不留间距。
 * 定位参照的是卡片的内边距盒（在 1px 边框里面），所以 0/0 正好落在边框内侧；
 * 右上圆角取 11px = 卡片 12px 圆角减去 1px 边框，和卡片的弧线严丝合缝，
 * 左下给一个小圆角，看起来像从角上长出来的标签。
 */
.tile-badge {
  position: absolute;
  top: 0;
  right: 0;
  margin: 0;
  padding: 0 8px;
  border-radius: 0 11px 0 8px;
  font-size: 11px;
  line-height: 20px;
}
/* 必须是 block：text-overflow 在 inline-flex 上不生效，长链接会被硬切、没有省略号 */
.tile-site,
.tile-line {
  display: block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--kal-muted);
  font-size: 12px;
}
/* 补充说明跟角标同色：蓝色是「接在另一边」，橙色是「当前供应商不支持」 */
/* processing 角标用的是 antd 的 info 色（蓝），不是应用主题色，这里取同一个色 */
.tile-line.processing { color: var(--ant-color-info, #1677ff); }
.tile-line.warning { color: #d48806; }

/* 客户端详情弹窗 */
.client-detail { display: flex; flex-direction: column; gap: 12px; }
.cd-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
.cd-top :deep(.ant-tag) { margin: 0; }
/* 官网 tag：外观交给 a-tag，这里只补可点击的手势、悬停色和长网址省略 */
.cd-site {
  cursor: pointer;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.2s;
}
.cd-site:hover { color: var(--kal-primary); }
.cd-sect { display: flex; flex-direction: column; gap: 4px; }
.cd-title { font-size: 12px; font-weight: 600; }
.cd-provider { color: var(--kal-text, inherit); font-weight: 600; }
.cd-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px solid var(--kal-border);
}
/* 重新检测放最左边，和右侧的写入 / 还原 / 打开分开：它只是查一遍，不改任何东西 */
.cd-actions .cd-recheck { margin-right: auto; }
/* ===== 写入 / 还原弹窗：尺寸与「订阅管理」保持一致 ===== */
.modal-title { display: inline-flex; align-items: center; gap: 8px; }

/* 固定高度：三个阶段（进行中 / 失败 / 成功）切换时弹窗不会先小后大跳一下 */
.modal-body { display: flex; flex-direction: column; min-height: 420px; }
/* 步骤条固定在内容区顶部，不参与下方 stage 的居中 */
.prompt-steps {
  flex: 0 0 auto;
  max-width: 560px;
  margin: 4px auto 18px;
}
.confirm-list {
  max-width: 620px;
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.9;
  text-align: left;
  color: var(--kal-text, inherit);
}
/* 会动到的文件：等宽小字，长路径允许断行 */
.confirm-paths {
  width: 100%;
  max-width: 620px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--kal-code-bg, rgba(5, 5, 5, 0.04));
  font-size: 11px;
  line-height: 1.8;
  text-align: left;
  color: var(--kal-muted);
  word-break: break-all;
}

.stage {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
}
.stage-text { font-size: 13px; text-align: center; }
/* 安装日志：等宽、限高，只作为「还在动」的证据，不要求用户细读 */
.stage-log {
  width: 100%;
  max-width: 620px;
  max-height: 150px;
  overflow: hidden;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--kal-code-bg, rgba(5, 5, 5, 0.04));
  font-size: 11px;
  line-height: 1.7;
  color: var(--kal-muted);
}
.stage-log .mono { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* 失败时的日志是排查依据：左对齐、可滚动、长行换行，不截断 */
.stage-log.fail-log { margin: 0 auto 16px; overflow-y: auto; text-align: left; }
.stage-log.fail-log .mono { white-space: pre-wrap; word-break: break-all; }
.stage :deep(.ant-result) { padding: 0; }
/* 报错原文可能很长，限宽换行，别把弹窗顶宽 */
.stage :deep(.ant-result-subtitle) {
  max-width: 620px;
  margin: 0 auto;
  word-break: break-word;
}
.stage :deep(.ant-result-extra) { margin-top: 28px; }
/* 成功态里可能叠着启动命令、警告、按钮，竖排居中 */
.result-extra {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.result-extra .restart-cmd { margin: 0; }
.result-extra :deep(.ant-alert) { max-width: 620px; text-align: left; }
/* 命令前的说明文字：用正文字体和次要色，和等宽的命令本身区分开 */
.restart-cmd .cmd-label { flex: 0 0 auto; color: var(--kal-muted); }
/* 结果页底部按钮和上面的重启说明 / 启动命令拉开距离，一眼看出这是最后一步的操作 */
.result-actions { margin-top: 28px; }

.client-path {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px 6px;
  margin-top: 2px;
  font-size: 12px;
  color: var(--kal-muted);
}
.client-path .mono { word-break: break-all; }
.client-path :deep(.ant-btn-link) { padding: 0 4px; height: 20px; font-size: 12px; }

/* 重启引导里的启动命令 */
.restart-cmd {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--kal-code-bg);
  font-size: 13px;
}
.restart-cmd .mono { flex: 1 1 auto; min-width: 0; font-weight: 600; word-break: break-all; }

.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>

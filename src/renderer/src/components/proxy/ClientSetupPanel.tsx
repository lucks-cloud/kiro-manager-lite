import { message, Card, Tag, Modal, Alert, Button, Tooltip, Steps, Result, Space, Spin } from 'antd'
import { useEffect } from 'react'
import { useDerived, useCell, useInitialLoad } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import I18nT from '@/i18n/I18nT'
import './ClientSetupPanel.css'
import {
  CopyOutlined,
  GlobalOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  RollbackOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import { t, type MessageKey } from '@/i18n'
import { getProxyStore } from '@/stores/proxy'
import { getRelayStore } from '@/stores/relay'
import { copyText } from '@/utils/ui'
import ClientIcon from '@/components/proxy/ClientIcon'
import PathMenu from '@/components/common/PathMenu'
import {
  CLI_TARGETS,
  CLIENT_META as clientMeta,
  CLIENT_RELAY_PROTOCOLS,
  OPENABLE,
  RELAY_PROTOCOL_LABEL
} from './clientMeta'
import type { ProxyClientState, ProxyClientTarget } from '@shared/types'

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

/** 客户端配置写入、还原与重启提示。 */
interface ClientPrompt {
  target: ProxyClientTarget
  action: 'apply' | 'restore'
  stage: 'confirm' | 'running' | 'done' | 'failed'
  /** API反代写入时，确认那一刻的当前供应商名：过程中换了当前供应商，弹窗里的说法也不跟着变 */
  providerName?: string
  command?: string
  warning?: string
  error?: string
}

type Props = {
  gateway: 'local' | 'relay'
}

const RESTART_HINTS = {
  claudeCode: 'proxy.restartHintClaudeCode',
  codex: 'proxy.restartHintCodex',
  codexApp: 'proxy.restartHintFullQuit',
  cursor: 'proxy.restartHintCursor',
  claudeApp: 'proxy.restartHintClaudeApp',
  kiroIde: 'proxy.restartHintKiroIde',
  vscode: 'proxy.restartHintVscode',
  deepseek: 'proxy.restartHintDeepseek',
  deepseekApp: 'proxy.restartHintDeepseekApp',
  workbuddy: 'proxy.restartHintWorkbuddy',
  qoder: 'proxy.restartHintQoder',
  zcode: 'proxy.restartHintZcode',
  kimi: 'proxy.restartHintKimi'
} satisfies Record<ProxyClientTarget, MessageKey>

// 仅替换与供应商名称或模型前缀有关的提示。
const RELAY_RESTART_HINTS = {
  ...RESTART_HINTS,
  kiroIde: 'relay.restartHintKiroIde',
  vscode: 'relay.restartHintVscode',
  workbuddy: 'relay.restartHintWorkbuddy',
  qoder: 'relay.restartHintQoder',
  zcode: 'relay.restartHintZcode',
  kimi: 'relay.restartHintKimi'
} satisfies Record<ProxyClientTarget, MessageKey>

export default observer(function ClientSetupPanel(props: Props) {
  const store = getProxyStore()
  const relayStore = getRelayStore()
  const isRelay = useDerived(() => props.gateway === 'relay', [props.gateway])

  // 在实际展示面板时读取。两页快速切换时共用进行中的检测。
  useInitialLoad(() => store.ensureClients())

  /** 官网链接展示成去掉协议的短域名，卡片上不占地方 */
  function siteLabel(url: string): string {
    return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  }
  function openSite(url: string): void {
    void window.api.openExternal(url)
  }

  function stateOf(target: ProxyClientTarget): ProxyClientState | undefined {
    return store.clients.find((c) => c.target === target)
  }

  // 卡片状态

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
      // 描边表示配置是否指向当前网关，与客户端是否安装无关。
      return {
        color: 'default',
        short: text,
        full: text,
        ok: isRelay.value ? onCurrentProvider(item) : item.applied
      }
    }
    return isRelay.value ? relayBadge(item) : localBadge(item)
  }

  /** 本地反代页：applied 就是「接的是本地反代」，口径不变；接的是 API反代供应商时单独标出来 */
  function localBadge(item: ProxyClientState): ClientBadge {
    if (item.applied) {
      return {
        color: 'success',
        short: t('proxy.connected'),
        full: t('proxy.pointedHere'),
        ok: true
      }
    }
    const to = item.connectedTo
    if (to?.kind === 'relay') {
      const full = t('relay.badgeOnRelay', {
        name: to.providerName
      })
      return {
        color: 'processing',
        short: t('relay.badgeOnRelayShort'),
        full,
        line: full,
        ok: false
      }
    }
    const text = t('proxy.notConfigured')
    return {
      color: 'default',
      short: text,
      full: text,
      ok: false
    }
  }

  /**
   * API反代页。顺序即优先级：
   * 接的就是当前供应商 → 没选供应商 → 当前供应商不支持 → 接的是别人 → 没接。
   * 「不支持」排在「接的是别人」前面：这时写入按钮是灰的，先告诉用户为什么点不了。
   */
  function relayBadge(item: ProxyClientState): ClientBadge {
    const to = item.connectedTo
    if (onCurrentProvider(item)) {
      return {
        color: 'success',
        short: t('proxy.connected'),
        full: t('relay.badgeOnCurrent'),
        ok: true
      }
    }
    if (!relayStore.current) {
      const text = t('relay.badgeNoProvider')
      // 没选供应商时角标说不了接入关系，已经接在某一边的放到第三行
      let line: string | undefined
      if (to?.kind === 'local') line = t('relay.badgeOnLocal')
      else if (to?.kind === 'relay')
        line = t('relay.badgeOnRelay', {
          name: to.providerName
        })
      return {
        color: 'default',
        short: text,
        full: text,
        line,
        ok: false
      }
    }
    if (item.relaySupported === false) {
      return {
        color: 'warning',
        short: t('relay.badgeUnsupportedShort'),
        full: t('relay.badgeUnsupported'),
        line: t('relay.needsProtocolShort', {
          protocols: protocolsText(item.target)
        }),
        ok: false
      }
    }
    if (to?.kind === 'relay') {
      const full = t('relay.badgeOnOther', {
        name: to.providerName
      })
      return {
        color: 'processing',
        short: t('relay.badgeOnOtherShort'),
        full,
        line: full,
        ok: false
      }
    }
    if (to?.kind === 'local') {
      const full = t('relay.badgeOnLocal')
      return {
        color: 'processing',
        short: t('relay.badgeOnLocalShort'),
        full,
        line: full,
        ok: false
      }
    }
    const text = t('proxy.notConfigured')
    return {
      color: 'default',
      short: text,
      full: text,
      ok: false
    }
  }

  /**
   * 客户端分两组展示。
   *
   * Codex / Claude 的命令行版与桌面版是两件不同的事：前者各自读自己的配置文件，
   * 后者只认全局默认或专门的 3P 配置。混在一堆里用户会以为写一个另一个也跟着走反代，
   * 所以按运行形态分组，各自独立写入 / 还原。
   */
  const clientGroups = useDerived(() => {
    const groups: {
      title: string
      hint: string
      targets: ProxyClientTarget[]
    }[] = [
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
         * 角标在这里一并算好：渲染时每张卡片要用好几次，不必每次重算。
         */
        items: group.targets
          .map((target) => stateOf(target))
          .filter((item): item is ProxyClientState => !!item)
          .map((item) => ({
            item,
            badge: badgeOf(item)
          }))
      }))
      .filter((group) => group.items.length)
  }, [props.gateway])

  // 写入 / 还原

  const clientPrompt = useCell<ClientPrompt | null>(null)

  /**
   * 写入过程的实时日志。
   * Cursor 首次接入会运行内置的 Cursor++ 离线安装器。
   */
  const applyProgress = useCell<{
    target: ProxyClientTarget
    lines: string[]
  } | null>(null)
  useEffect(
    () =>
      window.api.onProxyClientProgress(({ target, line }) => {
        if (applyProgress.value?.target !== target) applyProgress.value = { target, lines: [] }
        // 只留最近 200 行，安装日志很长。
        const lines = applyProgress.value.lines
        lines.push(line)
        if (lines.length > 200) lines.splice(0, lines.length - 200)
      }),
    [applyProgress]
  )
  const promptTitle = useDerived(() => {
    const prompt = clientPrompt.value
    if (!prompt) return ''
    const name = clientMeta[prompt.target].name
    const apply = prompt.action === 'apply'
    if (prompt.stage === 'confirm') {
      return apply
        ? t('proxy.promptTitleApplyConfirm', {
            name
          })
        : t('proxy.promptTitleRestoreConfirm', {
            name
          })
    }
    if (prompt.stage === 'running') {
      return apply
        ? t('proxy.promptTitleApplyRunning', {
            name
          })
        : t('proxy.promptTitleRestoreRunning', {
            name
          })
    }
    if (prompt.stage === 'failed') {
      return apply
        ? t('proxy.promptTitleApplyFailed', {
            name
          })
        : t('proxy.promptTitleRestoreFailed', {
            name
          })
    }
    return apply
      ? t('proxy.promptTitleApplyDone', {
          name
        })
      : t('proxy.promptTitleRestoreDone', {
          name
        })
  })

  /** 根据接入目标选择写入成功提示，还原操作共用提示。 */
  const promptHint = useDerived(() => {
    const prompt = clientPrompt.value
    if (!prompt) return ''
    if (prompt.target === 'cursor' && prompt.action === 'restore') return t('proxy.confirmRestoreCursor')
    if (prompt.target === 'kiroIde' && prompt.action === 'restore') return t('proxy.restartHintFullQuit')
    const hints = prompt.action === 'apply' && isRelay.value ? RELAY_RESTART_HINTS : RESTART_HINTS
    return t(hints[prompt.target])
  }, [props.gateway])

  // 用户确认前展示写入范围、回滚方式与操作影响。
  const confirmLines = useDerived<string[]>(() => {
    const prompt = clientPrompt.value
    if (!prompt) return []
    const name = clientMeta[prompt.target].name
    if (prompt.action === 'restore') {
      const lines = [
        t('proxy.confirmRestore', {
          name
        })
      ]
      if (prompt.target === 'codexApp') {
        lines.push(t('proxy.confirmRestoreCodexApp'))
      }
      if (prompt.target === 'cursor') {
        lines.push(t('proxy.confirmRestoreCursor'))
      }
      return lines
    }
    return isRelay.value ? relayApplyLines(prompt) : localApplyLines(prompt)
  }, [props.gateway])
  function localApplyLines(prompt: ClientPrompt): string[] {
    const name = clientMeta[prompt.target].name
    const lines = [
      prompt.target === 'kiroIde'
        ? t('proxy.restartHintKiroIde')
        : t('proxy.confirmApply', {
            name
          })
    ]
    // 两种转发方式共用配置位置，切换前提示用户确认目标。
    const to = stateOf(prompt.target)?.connectedTo
    if (to?.kind === 'relay') {
      lines.push(
        t('relay.confirmOverwriteRelay', {
          name,
          provider: to.providerName
        })
      )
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
    const lines =
      prompt.target === 'kiroIde'
        ? [
            t('relay.currentProviderTag', {
              name: prompt.providerName ?? ''
            }),
            t('relay.restartHintKiroIde')
          ]
        : [
            t('relay.confirmApply', {
              name,
              provider: prompt.providerName ?? ''
            })
          ]
    const to = stateOf(prompt.target)?.connectedTo
    if (to?.kind === 'local') {
      lines.push(
        t('relay.confirmOverwriteLocal', {
          name
        })
      )
    } else if (to?.kind === 'relay' && to.providerId !== relayStore.currentId) {
      lines.push(
        t('relay.confirmOverwriteOther', {
          name,
          provider: to.providerName
        })
      )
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
  const clientDetail = useCell<ProxyClientTarget | null>(null)
  const detailState = useDerived(() => {
    const target = clientDetail.value
    if (!target) return null
    return stateOf(target) ?? null
  })
  const detailBadge = useDerived(() => (detailState.value ? badgeOf(detailState.value) : null), [props.gateway])

  /** 详情显示当前连接目标，状态标签提示配置限制。 */
  const detailConnection = useDerived(() => {
    const state = detailState.value
    const to = state?.connectedTo
    if (!isRelay.value || !state?.installed || !to || onCurrentProvider(state)) return ''
    if (relayStore.current && state.relaySupported !== false) return ''
    return to.kind === 'local'
      ? t('relay.badgeOnLocal')
      : t('relay.badgeOnRelay', {
          name: to.providerName
        })
  }, [props.gateway])

  /** API反代页 里写入按钮能不能点：没装、没选供应商、协议对不上都不让写 */
  const relayApplyDisabled = useDerived(() => {
    const state = detailState.value
    if (!state) return true
    return !state.installed || !relayStore.current || state.relaySupported === false
  })

  /**
   * API反代页 里写入按钮为什么是灰的（悬停提示与弹窗里的警告）；能写时为空。
   * 没装的情况沿用主进程给的 warning，和本地反代页 一致。
   */
  const relayBlockReason = useDerived(() => {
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
  }, [props.gateway])

  /** 开弹窗，停在确认这一步；真正的写入由 runClientAction 触发 */
  function applyClient(target: ProxyClientTarget): void {
    if (isRelay.value) {
      const provider = relayStore.current
      if (!provider) return void message.warning(t('relay.selectProviderFirst'))
      clientDetail.value = null
      clientPrompt.value = {
        target,
        action: 'apply',
        stage: 'confirm',
        providerName: provider.name
      }
      return
    }
    if (!store.config.apiKey.trim()) {
      return void message.warning(t('proxy.generateKeyFirst'))
    }
    clientDetail.value = null
    clientPrompt.value = {
      target,
      action: 'apply',
      stage: 'confirm'
    }
  }
  function restoreClient(target: ProxyClientTarget): void {
    clientDetail.value = null
    clientPrompt.value = {
      target,
      action: 'restore',
      stage: 'confirm'
    }
  }

  /**
   * 执行写入 / 还原。
   * 在同一个弹窗内保留扩展安装、配置写入的进度和结果。
   */
  async function runClientAction(): Promise<void> {
    const prompt = clientPrompt.value
    if (!prompt) return
    const { target, action, providerName } = prompt
    applyProgress.value = {
      target,
      lines: []
    }
    clientPrompt.value = {
      target,
      action,
      providerName,
      stage: 'running'
    }
    let result: {
      state?: ProxyClientState
      error?: string
    }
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
  const failLogLines = useDerived(() => {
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
        ? t('proxy.copyLogTitleApply', {
            name
          })
        : t('proxy.copyLogTitleRestore', {
            name
          }),
      t('proxy.copyLogTime', {
        time: new Date().toLocaleString()
      }),
      t('proxy.copyLogPlatform', {
        platform: navigator.userAgent
      })
    ]
    if (prompt.error)
      parts.push(
        t('proxy.copyLogError', {
          error: prompt.error
        })
      )
    // 只取这次操作的进度：别的客户端的日志混进来会误导排查
    const lines = failLogLines.value
    if (lines.length) parts.push('', t('proxy.copyLogDetails'), ...lines)
    copyText(parts.join('\n'), t('proxy.logCopied'))
  }

  // 打开 / 重启客户端

  /**
   * 代为打开 / 重启客户端。
   * 图形界面的由主进程退出再拉起，命令行的开一个新终端窗口跑对应命令。
   */
  const launching = useCell(false)
  async function openClient(target: ProxyClientTarget): Promise<void> {
    launching.value = true
    try {
      const res = await window.api.openProxyClient(target)
      if (res.success) {
        message.success(
          t('proxy.clientLaunched', {
            name: clientMeta[target].name
          })
        )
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
    if (CLI_TARGETS.includes(target))
      return t('proxy.openNowTerminal', {
        name
      })
    return stateOf(target)?.appRunning
      ? t('proxy.openNowRestart', {
          name
        })
      : t('proxy.openNowOpen', {
          name
        })
  }

  /** 确认这一步展示的文件列表，比一句「本地配置文件」具体 */
  const promptPaths = useDerived(() => {
    const target = clientPrompt.value?.target
    if (!target) return []
    return stateOf(target)?.paths ?? []
  })

  /** 步骤条：确认 → 执行 → 完成 */
  const promptStep = useDerived(() => {
    const stage = clientPrompt.value?.stage
    if (stage === 'confirm') return 0
    if (stage === 'running') return 1
    return 2
  })

  /** 弹窗底部按钮：只在写入/还原成功后出现 */
  const promptApp = useDerived(() => {
    const prompt = clientPrompt.value
    if (!prompt || prompt.stage !== 'done') return null
    const target = prompt.target
    if (!OPENABLE.includes(target)) return null
    return {
      verb: openNowLabel(target),
      target
    }
  })

  // 安装位置与配置文件

  /**
   * 手动指定安装位置。选择框由主进程弹出并校验（选错了应用会直接报错、不保存），
   * 这里只负责把刷新后的状态放回 store；用户点取消时 data 为 null，不提示。
   */
  async function pickInstallPath(target: ProxyClientTarget): Promise<void> {
    const res = await window.api.pickProxyClientPath(target)
    if (!res.success) return void message.error(res.error || t('proxy.setFailed'))
    if (!res.data) return
    store.replaceClients(res.data)
    message.success(
      t('proxy.installPathSet', {
        name: clientMeta[target].name
      })
    )
  }
  const rechecking = useCell(false)
  async function recheckInstall(): Promise<void> {
    const target = clientDetail.value
    if (!target) return
    rechecking.value = true
    try {
      await store.loadClients(true)
      const installed = stateOf(target)?.installed
      if (installed)
        message.success(
          t('proxy.installDetected', {
            name: clientMeta[target].name
          })
        )
      else
        message.warning(
          t('proxy.installStillMissing', {
            name: clientMeta[target].name
          })
        )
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
  const selectedClient = detailState.value
  const prompt = clientPrompt.value
  const currentPromptApp = promptApp.value
  return (
    <>
      <Card
        variant="borderless"
        title={t('proxy.clientsTitle')}
        extra={
          isRelay.value ? (
            relayStore.current ? (
              <Tag variant="filled" color="processing" className="current-tag">
                {t('relay.currentProviderTag', {
                  name: relayStore.current.name
                })}
              </Tag>
            ) : (
              <Tag variant="filled" color="default" className="current-tag">
                {t('relay.badgeNoProvider')}
              </Tag>
            )
          ) : null
        }
        className="client-setup-panel tool-card"
      >
        {clientGroups.value.map((group) => (
          <div key={group.title} className="client-group">
            <div className="client-group-head">
              <span className="client-group-title">{group.title}</span>
              <span className="muted client-group-hint">{group.hint}</span>
            </div>
            <div className="client-grid">
              {group.items.map(({ item, badge }) => (
                <div
                  key={item.target}
                  role="button"
                  tabIndex={0}
                  className={clsx('client-tile', {
                    applied: badge.ok,
                    off: !item.installed
                  })}
                  onClick={() => {
                    clientDetail.value = item.target
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== ' ') return
                    event.preventDefault()
                    clientDetail.value = item.target
                  }}
                >
                  <Tag
                    variant="filled"
                    color={badge.color}
                    title={isRelay.value || badge.line ? badge.full : undefined}
                    className="tile-badge"
                  >
                    {badge.short}
                  </Tag>
                  <span className="tile-icon">
                    <ClientIcon target={item.target} size={36} />
                  </span>
                  <span className="tile-main">
                    <span className="tile-head">
                      <strong className="tile-name">{clientMeta[item.target].name}</strong>
                    </span>
                    <span className="tile-site">
                      {t('proxy.vendor', {
                        vendor: clientMeta[item.target].vendor
                      })}
                    </span>
                    {badge.line ? (
                      <span title={badge.line} className={clsx('tile-line', badge.color)}>
                        {badge.line}
                      </span>
                    ) : null}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="tool-hint">
          {isRelay.value ? (
            t('relay.clientsHint')
          ) : (
            <I18nT
              keypath="proxy.clientsHint"
              components={{ url: <span className="mono">{store.openAiBaseUrl}</span> }}
            />
          )}
        </div>
      </Card>
      {selectedClient ? (
        <Modal
          className="client-setup-panel-dialog"
          open
          width={640}
          centered
          footer={null}
          title={
            <span className="modal-title">
              {selectedClient ? <ClientIcon target={selectedClient.target} size={18} /> : null}{' '}
              {selectedClient ? clientMeta[selectedClient.target].name : ''}
            </span>
          }
          onCancel={() => {
            clientDetail.value = null
          }}
        >
          {selectedClient && detailBadge.value ? (
            <div className="client-detail">
              <div className="cd-top">
                <Tag variant="filled" color={detailBadge.value.color}>
                  {detailBadge.value.full}
                </Tag>
                {detailConnection.value ? (
                  <Tag variant="filled" color="processing">
                    {detailConnection.value}
                  </Tag>
                ) : null}
                <Tag
                  variant="filled"
                  color="default"
                  title={clientMeta[selectedClient.target].site}
                  icon={<GlobalOutlined />}
                  className="cd-site"
                  onClick={() => {
                    openSite(clientMeta[selectedClient.target].site)
                  }}
                >
                  {siteLabel(clientMeta[selectedClient.target].site)}
                </Tag>
              </div>
              {selectedClient.target === 'cursor' && selectedClient.installed ? (
                <Alert type="info" showIcon title={t('proxy.confirmApplyCursor')} />
              ) : null}
              {selectedClient.warning ? (
                <Alert
                  type={selectedClient.installed ? 'info' : 'warning'}
                  showIcon
                  title={
                    <>
                      {selectedClient.warning}{' '}
                      {!selectedClient.installed ? (
                        <I18nT
                          keypath="proxy.installedPickHint"
                          components={{
                            link: (
                              <a
                                role="button"
                                tabIndex={0}
                                className="pick-link"
                                onClick={() => {
                                  pickInstallPath(selectedClient.target)
                                }}
                                onKeyDown={(event) => {
                                  if (event.key !== 'Enter') return
                                  pickInstallPath(selectedClient.target)
                                }}
                              >
                                {t('proxy.clickToSet')}
                              </a>
                            )
                          }}
                        />
                      ) : null}
                    </>
                  }
                />
              ) : null}
              {isRelay.value && selectedClient.installed && relayBlockReason.value ? (
                <Alert type="warning" showIcon title={relayBlockReason.value} />
              ) : null}
              {isRelay.value && relayStore.current ? (
                <div className="cd-sect">
                  <div className="cd-title">{t('relay.currentProvider')}</div>
                  <div className="client-path">
                    <span className="cd-provider">{relayStore.current.name}</span>
                    <span className="mono">{relayStore.current.baseUrl}</span>
                  </div>
                  <div className="client-path">
                    <span className="cd-provider">{t('relay.serverLabel')}</span>
                    <span className="mono">{relayStore.server.baseUrl}</span>
                  </div>
                </div>
              ) : null}
              {selectedClient.installPath ? (
                <div className="cd-sect">
                  <div className="cd-title">
                    {t('proxy.installLocation')}{' '}
                    {selectedClient.customPath ? (
                      <Tag variant="filled" color="processing" className="mini-tag">
                        {t('proxy.customPathTag')}
                      </Tag>
                    ) : null}
                  </div>
                  <div className="client-path">
                    <span className="mono">{selectedClient.installPath}</span>
                    <Button
                      type="link"
                      size="small"
                      onClick={() => {
                        pickInstallPath(selectedClient.target)
                      }}
                    >
                      {selectedClient.customPath ? t('proxy.reselect') : t('proxy.change')}
                    </Button>
                    {selectedClient.customPath ? (
                      <Button
                        type="link"
                        size="small"
                        onClick={() => {
                          clearInstallPath(selectedClient.target)
                        }}
                      >
                        {t('proxy.restoreAutoDetect')}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}
              {selectedClient.command ? (
                <div className="cd-sect">
                  <div className="cd-title">{t('proxy.launchCommand')}</div>
                  <div className="restart-cmd">
                    <span className="mono">{selectedClient.command}</span>
                    <Button
                      type="text"
                      size="small"
                      icon={<CopyOutlined />}
                      onClick={() => {
                        if (selectedClient.command) copyText(selectedClient.command, t('proxy.commandCopied'))
                      }}
                    />
                  </div>
                </div>
              ) : null}
              {selectedClient.paths.length ? (
                <div className="cd-sect">
                  <div className="cd-title">{t('proxy.configFiles')}</div>
                  {selectedClient.paths.map((path, index) => (
                    <div key={path} className="client-path">
                      <PathMenu
                        path={path}
                        onReveal={() => {
                          revealPath(selectedClient.target, index)
                        }}
                      />
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="cd-actions">
                {!selectedClient.installed ? (
                  <Button
                    loading={rechecking.value}
                    icon={<ReloadOutlined />}
                    className="cd-recheck"
                    onClick={() => recheckInstall()}
                  >
                    {t('proxy.recheck')}
                  </Button>
                ) : null}
                {isRelay.value ? (
                  <Tooltip title={relayBlockReason.value}>
                    <Button
                      type="primary"
                      disabled={relayApplyDisabled.value}
                      loading={store.busy === `apply:${selectedClient.target}`}
                      icon={<ThunderboltOutlined />}
                      onClick={() => {
                        applyClient(selectedClient.target)
                      }}
                    >
                      {t('relay.applyCurrent')}
                    </Button>
                  </Tooltip>
                ) : (
                  <Tooltip title={selectedClient.installed ? '' : selectedClient.warning}>
                    <Button
                      type="primary"
                      disabled={!selectedClient.installed}
                      loading={store.busy === `apply:${selectedClient.target}`}
                      icon={<ThunderboltOutlined />}
                      onClick={() => {
                        applyClient(selectedClient.target)
                      }}
                    >
                      {t('proxy.oneClickApply')}
                    </Button>
                  </Tooltip>
                )}
                <Button
                  disabled={!selectedClient.hasBackup}
                  loading={store.busy === `restore:${selectedClient.target}`}
                  icon={<RollbackOutlined />}
                  onClick={() => {
                    restoreClient(selectedClient.target)
                  }}
                >
                  {t('proxy.restore')}
                </Button>
                {OPENABLE.includes(selectedClient.target) ? (
                  <Button
                    disabled={!selectedClient.installed}
                    loading={launching.value}
                    icon={<PlayCircleOutlined />}
                    onClick={() => {
                      openClient(selectedClient.target)
                    }}
                  >
                    {openVerb(selectedClient.target)}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </Modal>
      ) : null}
      {prompt ? (
        <Modal
          className="client-setup-panel-dialog"
          open
          centered
          width="820px"
          footer={null}
          closable={prompt.stage !== 'running'}
          title={
            <span className="modal-title">
              <ClientIcon target={prompt.target} size={18} /> {promptTitle.value}
            </span>
          }
          mask={{ closable: prompt.stage !== 'running' }}
          onCancel={() => {
            clientPrompt.value = null
          }}
        >
          <div className="modal-body">
            <Steps
              size="small"
              current={promptStep.value}
              status={prompt.stage === 'failed' ? 'error' : 'process'}
              items={[
                {
                  title: t('proxy.stepConfirm')
                },
                {
                  title: prompt.action === 'apply' ? t('proxy.stepApply') : t('proxy.stepRestore')
                },
                {
                  title: t('common.done')
                }
              ]}
              className="prompt-steps"
            />
            {prompt.stage === 'confirm' ? (
              <div className="stage">
                <Result
                  status="warning"
                  title={promptTitle.value}
                  subTitle={t('proxy.filesToModify', {
                    name: clientMeta[prompt.target].name
                  })}
                  extra={
                    <div className="result-extra">
                      <ul className="confirm-list">
                        {confirmLines.value.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                      {promptPaths.value.length ? (
                        <div className="confirm-paths">
                          {promptPaths.value.map((p) => (
                            <div key={p} className="mono">
                              {p}
                            </div>
                          ))}
                        </div>
                      ) : null}
                      <Space>
                        <Button
                          onClick={() => {
                            clientPrompt.value = null
                          }}
                        >
                          {t('common.cancel')}
                        </Button>
                        <Button
                          type="primary"
                          danger={prompt.action === 'restore'}
                          icon={<ThunderboltOutlined />}
                          onClick={() => {
                            runClientAction()
                          }}
                        >
                          {prompt.action === 'apply' ? t('proxy.startApply') : t('proxy.startRestore')}
                        </Button>
                      </Space>
                    </div>
                  }
                />
              </div>
            ) : prompt.stage === 'running' ? (
              <div className="stage">
                <Spin size="large" />
                <span className="stage-text muted">
                  {applyProgress.value && applyProgress.value.lines.length
                    ? applyProgress.value.lines[applyProgress.value.lines.length - 1]
                    : t('proxy.writingConfig')}
                </span>
                {applyProgress.value && applyProgress.value.lines.length > 1 ? (
                  <div className="stage-log">
                    {applyProgress.value.lines.slice(-8).map((line, i) => (
                      <div key={i} className="mono">
                        {line}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : prompt.stage === 'failed' ? (
              <div className="stage">
                <Result
                  status="error"
                  title={
                    prompt.action === 'apply'
                      ? t('proxy.promptTitleApplyFailed', {
                          name: clientMeta[prompt.target].name
                        })
                      : t('proxy.promptTitleRestoreFailed', {
                          name: clientMeta[prompt.target].name
                        })
                  }
                  subTitle={prompt.error}
                  extra={
                    <>
                      {failLogLines.value.length ? (
                        <div className="stage-log fail-log">
                          {failLogLines.value.slice(-8).map((line, i) => (
                            <div key={i} className="mono">
                              {line}
                            </div>
                          ))}
                        </div>
                      ) : null}
                      <Space>
                        <Button
                          onClick={() => {
                            clientPrompt.value = null
                          }}
                        >
                          {t('common.close')}
                        </Button>
                        <Button
                          icon={<CopyOutlined />}
                          onClick={() => {
                            copyFailLog()
                          }}
                        >
                          {t('proxy.copyLog')}
                        </Button>
                        <Button
                          type="primary"
                          icon={<ReloadOutlined />}
                          onClick={() => {
                            prompt.action === 'apply' ? applyClient(prompt.target) : restoreClient(prompt.target)
                          }}
                        >
                          {t('common.retry')}
                        </Button>
                      </Space>
                    </>
                  }
                />
              </div>
            ) : (
              <div className="stage">
                <Result
                  status="success"
                  title={
                    prompt.action === 'apply'
                      ? t('proxy.resultApplied', {
                          name: clientMeta[prompt.target].name
                        })
                      : t('proxy.resultRestored', {
                          name: clientMeta[prompt.target].name
                        })
                  }
                  subTitle={promptHint.value}
                  extra={
                    <div className="result-extra">
                      {prompt.action === 'apply' && prompt.command ? (
                        <div className="restart-cmd">
                          <span className="cmd-label">{t('proxy.runInTerminal')}</span>
                          <span className="mono">{prompt.command}</span>
                          <Button
                            type="text"
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={() => {
                              if (prompt.command) copyText(prompt.command, t('proxy.commandCopied'))
                            }}
                          />
                        </div>
                      ) : null}
                      {prompt.warning ? <Alert type="warning" showIcon title={prompt.warning} /> : null}
                      <Space size={12} className="result-actions">
                        {currentPromptApp ? (
                          <Button
                            disabled={launching.value}
                            onClick={() => {
                              clientPrompt.value = null
                            }}
                          >
                            {t('proxy.later')}
                          </Button>
                        ) : null}
                        {currentPromptApp ? (
                          <Button
                            type="primary"
                            loading={launching.value}
                            icon={<PlayCircleOutlined />}
                            onClick={() => {
                              openClient(currentPromptApp.target)
                            }}
                          >
                            {currentPromptApp.verb}
                          </Button>
                        ) : (
                          <Button
                            type="primary"
                            onClick={() => {
                              clientPrompt.value = null
                            }}
                          >
                            {t('proxy.gotIt')}
                          </Button>
                        )}
                      </Space>
                    </div>
                  }
                />
              </div>
            )}
          </div>
        </Modal>
      ) : null}
    </>
  )
})

import { errorMessage } from '@shared/errors'
import clsx from 'clsx'
import {
  message,
  theme,
  Alert,
  Button,
  Card,
  Tag,
  Tooltip,
  Radio,
  Select,
  Switch,
  InputNumber,
  Divider,
  Checkbox,
  Space,
  Modal,
  Form,
  Descriptions
} from 'antd'
import { useRef, useEffect, useEffectEvent } from 'react'
import { useCell, useChange, useDerived, useChanges, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { lazyComponent } from '@/utils/lazyComponent'
import I18nT from '@/i18n/I18nT'
import '../components/common/requestLog.css'
import './ProxyView.css'
import {
  ClearOutlined,
  CloudServerOutlined,
  DeleteOutlined,
  DownOutlined,
  ExclamationCircleFilled,
  PlayCircleOutlined,
  PoweroffOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  UpOutlined
} from '@ant-design/icons'
import { t } from '@/i18n'
import { compactTokens, tokenCell } from '@/utils/logTokens'
import { getProxyStore } from '@/stores/proxy'
import { getAccountsStore } from '@/stores/accounts'
import { getSettingsStore } from '@/stores/settings'
import { getKeysStore } from '@/stores/keys'
import { confirmDanger, copyText } from '@/utils/ui'
import { displayEmail, displayKey, displayNote, endpointName, maskKey } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { formatCheckedAt, formatCredits, formatLogTime, maskEmail } from '@/utils/format'
import { toCascaderModel, withDefaultEffort, type CascaderModel } from '@/utils/models'
import { LogDrawer, LogStateTag, createLogTable, useNearby } from '@/components/proxy/deferredLog'
import { CLIENT_META } from '@/components/proxy/clientMeta'
import { useLogDrawerLabelStyle, useLogDrawerWidth } from '@/components/proxy/logDrawer'
import {
  DEFAULT_PROXY_CONFIG,
  HEARTBEAT_MAX_SEC,
  HEARTBEAT_MIN_SEC,
  KEEP_ALIVE_MAX_SEC,
  KEEP_ALIVE_MIN_SEC,
  PAYLOAD_LIMIT_MAX_KB,
  PAYLOAD_LIMIT_MIN_KB,
  type ProxyConfig,
  type ProxyInputType,
  type ProxyLogEntry,
  type ProxyOutputType
} from '@shared/types'
import { FALLBACK_MODEL_IDS } from '@shared/proxyModels'
import { groupIdsOf, type Groupable } from '@shared/itemGroups'

// Client setup appears below the settings. Load its UI independently so
// resolving the route never waits for its dialogs and client artwork.
const AccountUsageList = lazyComponent(() => import('@/components/proxy/AccountUsageList'))
const ModelCascader = lazyComponent(() => import('@/components/common/ModelCascader'))
const ClientSetupPanel = lazyComponent(() => import('@/components/proxy/ClientSetupPanel'))
const ClientIcon = lazyComponent(() => import('@/components/proxy/ClientIcon'))
const ProxyKeysModal = lazyComponent(() => import('@/components/proxy/ProxyKeysModal'))
const ProxyEndpointsModal = lazyComponent(() => import('@/components/proxy/ProxyEndpointsModal'))

const LogTable = createLogTable<ProxyLogEntry>()

/*
 * 风险细则的展开 / 收起。
 * 记在 localStorage：只是一个界面偏好，不值得进主进程的配置；
 * 不记的话每次进页面都得再点一次收起。首次默认展开——没看过的人必须先看到。
 */
const RISK_OPEN_KEY = 'proxy.riskOpen'

/**
 * 秒数输入框的统一处理：清空或输错时回落默认值，不让「没填」变成 0 或 NaN 存下去。
 * 合法值夹到范围内并取整。
 */
const SECONDS_RANGE = {
  upstreamKeepAliveSec: [KEEP_ALIVE_MIN_SEC, KEEP_ALIVE_MAX_SEC],
  heartbeatIntervalSec: [HEARTBEAT_MIN_SEC, HEARTBEAT_MAX_SEC]
} as const

// x 等于各列宽之和：小于它时固定列会和普通列重叠
const LOG_SCROLL = {
  x: 1622,
  y: 420
}

const INPUT_LABEL: Record<ProxyInputType, string> = {
  get text() {
    return t('proxy.typeText')
  },
  get image() {
    return t('proxy.typeImage')
  },
  get toolResult() {
    return t('proxy.typeToolResult')
  }
}

const OUTPUT_LABEL: Record<ProxyOutputType, string> = {
  get text() {
    return t('proxy.typeText')
  },
  get thinking() {
    return t('proxy.typeThinking')
  },
  get toolUse() {
    return t('proxy.typeToolUse')
  },
  get webSearch() {
    return t('proxy.typeWebSearch')
  }
}

const PROTOCOL_LABEL: Record<ProxyLogEntry['protocol'], string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  responses: 'Responses',
  gemini: 'Gemini'
}

export default observer(function ProxyView() {
  const store = getProxyStore()
  const accountsStore = getAccountsStore()
  const settingsStore = getSettingsStore()
  const { anchor: clientAnchor, visible: showClients } = useNearby(store.loading)
  const { anchor: logTableAnchor, visible: showLogTable } = useNearby(store.loading && !store.logs.length)
  const { anchor: networkAnchor, visible: showNetwork } = useNearby(store.loading)
  // Preserve native Find and Select All across offscreen blocks.
  const showAllUsage = useCell(false)
  const revealUsage = useEffectEvent((event: KeyboardEvent) => {
    if (!event.ctrlKey && !event.metaKey) return
    const key = event.key.toLowerCase()
    if (key === 'a' && event.target instanceof Element && event.target.closest('input,textarea,[contenteditable]'))
      return
    if (key === 'a' || key === 'f') showAllUsage.value = true
  })
  const { anchor: usageAnchor, visible: showUsage } = useNearby(store.loading)
  useChange(showUsage || showAllUsage.value, (visible) => {
    if (visible) void store.loadUsage()
  })
  const keysStore = getKeysStore()

  /** 隐私打码按字段生效：账号与 API Key 各自的打码范围 */
  const { maskAccount, maskKey: maskKeyField } = getPrivacy()
  /**
   * 卡片标题栏的按钮组跟随设置里的控件尺寸，口径与两个列表页的工具栏一致
   * （默认尺寸用 small，大尺寸用 middle）；参数里的选择器不写 size，直接跟随全局尺寸。
   */
  const toolbarSize = useDerived(() => settingsStore.toolbarSize)
  const config = useDerived(() => store.config)

  const riskOpen = useCell(() => localStorage.getItem(RISK_OPEN_KEY) !== '0')
  function toggleRisk(): void {
    riskOpen.value = !riskOpen.value
    localStorage.setItem(RISK_OPEN_KEY, riskOpen.value ? '1' : '0')
  }

  /** 账号下拉：打码跟随全局隐私开关 */
  const accountOptions = useDerived(() =>
    // 回收站里的账号不会被选用，下拉里也不列
    accountsStore.liveAccounts.map((account) => ({
      value: account.id,
      label: `${displayEmail(account.email, maskAccount('email'))}${account.nickname && !maskAccount('nickname') ? ` · ${account.nickname}` : ''}`,
      disabled: account.status === 'banned'
    }))
  )

  /** 级联选择模型与推理档位。档位取自模型的 schema，兜底列表仅提供模型。 */
  const cascaderModels = useDerived<CascaderModel[]>(() => {
    const models: CascaderModel[] = store.models?.models.map(toCascaderModel) ?? FALLBACK_MODEL_IDS.map((id) => ({ id }))
    // 当前选中的模型不在新列表里（换了账号或上游下架）：保留一项，免得选择器显示成空白
    if (!models.some((m) => m.id === config.value.defaultModel)) {
      models.push({
        id: config.value.defaultModel,
        name: t('proxy.modelUnavailable', {
          model: config.value.defaultModel
        })
      })
    }
    return models
  })
  const modelSelection = useDerived(() =>
    config.value.defaultEffort
      ? [config.value.defaultModel, config.value.defaultEffort]
      : [config.value.defaultModel]
  )

  /** 选中模型的档位 schema，用于说明文字 */
  const selectedEffort = useDerived(
    () => cascaderModels.value.find((m) => m.id === config.value.defaultModel)?.effort
  )
  function onModelChange(path: string[]): void {
    const [defaultModel, defaultEffort = ''] = path
    if (!defaultModel) return
    void store.save({
      defaultModel,
      defaultEffort
    })
  }

  /** 模型切换时校验档位，无效值回退到默认档位。 */
  useChange(
    store.models?.fetchedAt,
    () => {
      const effort = selectedEffort.value
      const current = config.value.defaultEffort
      if (!effort?.options.length) {
        if (current)
          void store.save({
            defaultEffort: ''
          })
        return
      }
      if (current && effort.options.includes(current)) return
      const next = withDefaultEffort(cascaderModels.value, [config.value.defaultModel])
      if ((next[1] ?? '') !== current)
        void store.save({
          defaultEffort: next[1] ?? ''
        })
    },
    store.modelsChangedOnEntry
  )

  /**
   * 模型列表来自哪个账号、什么时候拉的。
   * 来源邮箱一律打码（不看隐私开关）：这行说明文字常被截图，点一下即可复制明文。
   * 来源是 API Key 时这里可能是备注或已打码的 Key，不是邮箱就原样显示。
   */
  const modelSource = useDerived(() => {
    const cache = store.models
    if (!cache) return null
    const owner = cache.accountEmail
    return {
      count: cache.models.length,
      owner,
      isEmail: owner.includes('@'),
      ownerText: owner.includes('@') ? maskEmail(owner) : owner,
      at: formatCheckedAt(cache.fetchedAt, Date.now())
    }
  })

  /** 当前来源的叫法，界面文案统一用它 */
  const sourceNoun = useDerived(() =>
    config.value.accountSource === 'apiKey' ? t('proxy.nounApiKey') : t('proxy.nounAccount')
  )
  /** 复数形式，给区分单复数的语言用（中文与 sourceNoun 相同） */
  const sourceNouns = useDerived(() =>
    config.value.accountSource === 'apiKey' ? t('proxy.nounApiKeys') : t('proxy.nounAccounts')
  )

  /** Key 下拉的展示名：绑定邮箱 > 备注 > Key 本身，打码都跟随隐私开关 */
  function keyOptionLabel(entry: { key: string; note?: string; email?: string }): string {
    const key = displayKey(entry.key, maskKeyField('apiKey'))
    if (entry.email) return `${displayEmail(entry.email, maskKeyField('email'))} · ${key}`
    const note = displayNote(entry.note, maskKeyField('note'))
    return note ? `${note} · ${key}` : key
  }

  /** 指定账号 / 指定 Key 的候选 */
  const memberOptions = useDerived(() =>
    config.value.accountSource === 'apiKey'
      ? keysStore.liveKeys.map((entry) => ({
          value: entry.id,
          label: keyOptionLabel(entry)
        }))
      : accountOptions.value
  )

  /**
   * 指定分组的候选：账号与 Key 各有一套分组，名字后面带上成员数。
   * 分组数量与成员都直接取自两个 store，在账号管理 / API Key 页增删成员、改分组时这里跟着变；
   * 反代每个请求都现读主进程里的分组成员，所以选中的分组不用重新保存就会按新成员轮询。
   */
  const groupOptions = useDerived(() => {
    const apiKey = config.value.accountSource === 'apiKey'
    const groups = apiKey ? keysStore.groups : accountsStore.groups
    const counts = apiKey ? keysStore.groupCounts : accountsStore.groupCounts
    return groups.map((group) => ({
      value: group.id,
      label: t('proxy.groupOptionLabel', {
        name: group.name,
        count: counts[group.id] ?? 0
      })
    }))
  })

  /** 当前来源下还存在的分组 / 成员 id，用来滤掉已被删除的 */
  const liveGroupIds = useDerived(
    () =>
      new Set((config.value.accountSource === 'apiKey' ? keysStore.groups : accountsStore.groups).map((g) => g.id))
  )
  const liveMemberIds = useDerived(
    () =>
      new Set(
        (config.value.accountSource === 'apiKey' ? keysStore.data.keys : accountsStore.accounts).map((m) => m.id)
      )
  )

  /**
   * 两个来源的选择分开存，切换来源时互不覆盖。
   * 已被删除的分组 / 账号不显示：否则下拉框里会出现一串认不出的 id。
   */
  const selectedGroupIds = useDerived(() =>
    (config.value.accountSource === 'apiKey' ? config.value.keyGroupIds : config.value.groupIds).filter((id) =>
      liveGroupIds.value.has(id)
    )
  )
  const selectedMemberIds = useDerived(() =>
    (config.value.accountSource === 'apiKey' ? config.value.keyIds : config.value.accountIds).filter((id) =>
      liveMemberIds.value.has(id)
    )
  )

  /*
   * 分组或账号在别的页面被删了，就把它从反代配置里摘掉，配置与界面保持一致。
   * 只在当前来源已读明细且原表非空时做。另一张表可以一直停留在摘要。
   */
  useChanges(
    [selectedGroupIds.value, selectedMemberIds.value] as const,
    () => {
      const apiKey = config.value.accountSource === 'apiKey'
      const loaded = apiKey
        ? !keysStore.overview && keysStore.data.keys.length > 0
        : !accountsStore.overview && accountsStore.accounts.length > 0
      if (!loaded) return
      const rawGroups = apiKey ? config.value.keyGroupIds : config.value.groupIds
      const rawMembers = apiKey ? config.value.keyIds : config.value.accountIds
      const next: Partial<ProxyConfig> = {}
      if (rawGroups.length !== selectedGroupIds.value.length)
        Object.assign(next, groupPatch(selectedGroupIds.value))
      if (rawMembers.length !== selectedMemberIds.value.length)
        Object.assign(next, memberPatch(selectedMemberIds.value))
      if (Object.keys(next).length) void store.save(next)
    },
    true
  )
  function groupPatch(ids: string[]): Partial<ProxyConfig> {
    return config.value.accountSource === 'apiKey'
      ? {
          keyGroupIds: ids
        }
      : {
          groupIds: ids
        }
  }
  function memberPatch(ids: string[]): Partial<ProxyConfig> {
    return config.value.accountSource === 'apiKey'
      ? {
          keyIds: ids
        }
      : {
          accountIds: ids
        }
  }

  /**
   * 当前策略圈定的账号 / Key，与主进程 poolMembers 的范围口径一致
   * （状态过滤只在主进程做，这里只用来显示数量、判断模型列表是否要重拉）。
   */
  const scopeMembers = useDerived(() => {
    const apiKey = config.value.accountSource === 'apiKey'
    // 回收站里的账号 / Key 反代不会选用，这里同样排除，数字才和实际可用范围一致
    const items = (apiKey ? keysStore.liveKeys : accountsStore.liveAccounts) as ({
      id: string
    } & Groupable)[]
    if (config.value.accountMode === 'group') {
      const groups = new Set(selectedGroupIds.value)
      return items.filter((item) => groupIdsOf(item).some((id) => groups.has(id)))
    }
    if (config.value.accountMode === 'selected') {
      const ids = new Set(selectedMemberIds.value)
      return items.filter((item) => ids.has(item.id))
    }
    return items
  })
  const scopeCount = useDerived(() => scopeMembers.value.length)

  /**
   * 改了来源 / 策略 / 选择后，模型列表不是来自当前范围里的号就自动重拉：
   * 不同订阅档位能用的模型不一样，继续用旧列表会让下拉里出现当前号根本调不了的模型。
   */
  const switchingSource = useCell(false)
  async function changePool(next: Partial<ProxyConfig>): Promise<void> {
    if (switchingSource.value) return
    const source = next.accountSource
    if (source) switchingSource.value = true
    try {
      if (source) {
        await store.ensureSource(source)
        if (disposed.current) return
      }
      await store.save(next)
    } catch (error) {
      if (!disposed.current) message.error(errorMessage(error))
      return
    } finally {
      if (source) switchingSource.value = false
    }
    const cache = store.models
    if (disposed.current || !scopeMembers.value.length) return
    if (!cache || !scopeMembers.value.some((item) => item.id === cache.accountId)) await store.refreshModels(true)
  }

  // 监听地址与端口
  //
  // 监听地址只有两种有意义的取值：127.0.0.1（只有本机能连）和 0.0.0.0（局域网也能连），
  // 对应配置里的 allowLan。给个自由输入框反而容易填出一个本机根本没有的网卡地址，
  // 服务起不来还不好查，所以用单选。

  const listenOpen = useCell(false)
  const listenHost = useCell<'127.0.0.1' | '0.0.0.0'>('127.0.0.1')
  const listenPort = useCell<number | null>(null)
  const listenSaving = useCell(false)
  const inspectingAddress = useCell(false)
  async function openListen(): Promise<void> {
    if (inspectingAddress.value) return
    // The warning needs client state even when its panel is offscreen.
    inspectingAddress.value = true
    try {
      await store.ensureClients()
    } finally {
      inspectingAddress.value = false
    }
    if (disposed.current) return
    listenHost.value = config.value.allowLan ? '0.0.0.0' : '127.0.0.1'
    listenPort.value = config.value.port
    listenOpen.value = true
  }

  /** 改端口后已写入各客户端的地址会失效，界面要提醒重新写入 */
  const listenPortChanged = useDerived(() => listenPort.value !== null && listenPort.value !== config.value.port)
  async function saveListen(): Promise<void> {
    // 清空输入框时 InputNumber 给 null，不能照单全收变成 0
    const raw = listenPort.value
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return void message.warning(t('proxy.portRequired'))
    }
    const port = Math.min(65535, Math.max(1024, Math.round(raw)))
    const allowLan = listenHost.value === '0.0.0.0'
    if (port === config.value.port && allowLan === config.value.allowLan) {
      listenOpen.value = false
      return
    }
    listenSaving.value = true
    try {
      // 主进程的 applyProxyConfig 会判断端口 / 监听范围变了就重启服务
      const ok = await store.save({
        port,
        allowLan
      })
      if (!ok) return
      listenOpen.value = false
      message.success(store.running ? t('proxy.savedRestarted') : t('proxy.saved'))
    } finally {
      listenSaving.value = false
    }
  }

  // API Key

  const regenerating = useCell(false)
  /**
   * 默认打码（保留首尾几位，能认出是哪个 Key），点小眼睛才显示完整值；
   * 只影响页面显示，复制按钮始终复制完整 Key。不记忆，每次进页面都回到打码，免得截图时露出来。
   */
  const keyRevealed = useCell(false)
  const keysOpen = useCell(false)
  const endpointsOpen = useCell(false)
  async function doRegenerate(): Promise<void> {
    regenerating.value = true
    try {
      const res = await window.api.regenerateProxyDefaultKey()
      if (!res.success || !res.data) return void message.error(res.error || t('proxy.generateFailed'))
      store.config = res.data.config
      store.status = res.data.status
      message.success(t('proxy.keyRegenerated'))
      // 已写入的客户端里还是旧 Key，卡片状态会变成「未配置」，要刷一下
      await store.loadClients()
    } finally {
      regenerating.value = false
    }
  }

  /**
   * 重新生成默认 Key。
   * 已经一键写入过的客户端里存的是旧 Key，换掉之后它们全都会 401，
   * 所以有旧 Key 时要先确认；第一次生成（还没有 Key）直接做。
   */
  async function regenerateKey(): Promise<void> {
    if (regenerating.value) return
    if (!config.value.apiKey) return doRegenerate()
    regenerating.value = true
    try {
      await store.ensureClients()
    } finally {
      regenerating.value = false
    }
    if (disposed.current) return
    const applied = store.clients.filter((c) => c.applied).map((c) => CLIENT_META[c.target].name)
    confirmDanger({
      title: t('proxy.regenerateConfirmTitle'),
      content: applied.length
        ? t('proxy.regenerateConfirmApplied', {
            clients: applied.join(t('proxy.listSeparator'))
          })
        : t('proxy.regenerateConfirmContent'),
      okText: t('proxy.regenerate'),
      onOk: doRegenerate
    })
  }

  /*
   * 每次手动启动都要先确认一遍风险：页面顶部的风险提示可以收起，看过一次的人很容易忘，
   * 而一旦启动，账号额度和客户端发来的数据就都走这条链路了。
   * 应用启动时的「自动启动」在主进程里直接起，不经过这里，也就不弹这个框。
   */
  const startConfirmOpen = useCell(false)
  function requestStart(): void {
    startConfirmOpen.value = true
  }
  async function confirmStart(): Promise<void> {
    startConfirmOpen.value = false
    await store.start()
  }
  function stopProxy(): void {
    void store.stop()
  }

  /**
   * 首字耗时拆成三段：准备账号 → 上游接收（发出请求到返回响应头）→ 模型出字（响应头到第一个事件）。
   * 主进程记的 prepareMs / upstreamHeadersMs 是从请求开始的累计时间点，直接并列展示会让人误以为能相加。
   */
  function firstTokenSegments(entry: ProxyLogEntry): string {
    const { prepareMs, upstreamHeadersMs, firstTokenMs } = entry
    if (prepareMs == null || upstreamHeadersMs == null || firstTokenMs == null) return ''
    return [
      t('proxy.segmentPrepare', {
        ms: prepareMs
      }),
      t('proxy.segmentUpstream', {
        ms: Math.max(0, upstreamHeadersMs - prepareMs)
      }),
      t('proxy.segmentModel', {
        ms: Math.max(0, firstTokenMs - upstreamHeadersMs)
      })
    ].join(' · ')
  }

  /**
   * 成功率的颜色，和账号卡片用量条同一套绿 / 橙 / 红：
   *  - ≥ 95%：绿，偶发失败（客户端断开、个别限流）属正常
   *  - 80% ～ 95%：橙，有成批失败，值得看一眼日志
   *  - < 80%：红，账号池或上游有明显问题
   * 阈值与 API Key 管理、网关历史里的成功率一致。还没有请求时不上色。
   */
  const successRateColor = useDerived(() => {
    if (!store.status.requests) return 'inherit'
    const rate = store.successRate
    if (rate >= 95) return '#52c41a'
    if (rate >= 80) return '#faad14'
    return '#ff4d4f'
  })

  /**
   * auto 的请求里，上游回报的实际模型；其余请求（本来就点名了模型）不重复显示。
   * 回报值是 auto 本身时也不显示，免得出现 auto → auto。
   * 实测官方目前对 auto 不回具体模型，这里平时不会出现；留着是为了官方以后回报时直接可见。
   */
  function routedTo(entry: ProxyLogEntry): string {
    if (entry.kiroModel !== 'auto') return ''
    return entry.upstreamModel && entry.upstreamModel !== 'auto' ? entry.upstreamModel : ''
  }

  /** 流详情：上游各类事件块数 + 请求体大小；老日志没有这些字段时不显示这一行 */
  function streamDetail(entry: ProxyLogEntry): string {
    const ev = entry.streamEvents
    if (!ev && entry.requestBytes == null) return ''
    const parts: string[] = []
    if (ev) {
      parts.push(
        t('proxy.streamText', {
          count: ev.text
        }),
        t('proxy.streamThinking', {
          count: ev.thinking
        }),
        t('proxy.streamToolCalls', {
          count: ev.toolCalls
        }),
        t('proxy.streamSearchCalls', {
          count: ev.searchCalls
        })
      )
    }
    if (entry.requestBytes != null) {
      const kb = entry.requestBytes / 1024
      parts.push(
        t('proxy.streamRequestBody', {
          size: kb >= 1024 ? `${(kb / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(kb))}KB`
        })
      )
    }
    return parts.join(' · ')
  }

  function patchSeconds(key: keyof typeof SECONDS_RANGE, v: unknown): void {
    const [min, max] = SECONDS_RANGE[key]
    const value =
      typeof v === 'number' && Number.isFinite(v)
        ? Math.min(max, Math.max(min, Math.round(v)))
        : DEFAULT_PROXY_CONFIG[key]
    void store.save({
      [key]: value
    })
  }

  // 日志
  /*
   * 详情抽屉按 id 取当前这一条：流式期间每次推送都会换成新对象，
   * 按 id 从列表里取，抽屉开着时耗时、用量、输出类型也跟着刷新；这条被挤出列表（或日志清空）时抽屉自动关上。
   */
  const logDetailId = useCell<number | null>(null)
  const logDetail = useDerived(() =>
    logDetailId.value == null ? null : (store.logs.find((item) => item.id === logDetailId.value) ?? null)
  )
  const logDrawerWidth = useLogDrawerWidth()
  const logDrawerLabelStyle = useLogDrawerLabelStyle()
  function accountLabel(entry: ProxyLogEntry): string {
    if (!entry.accountEmail) return '-'
    return displayEmail(entry.accountEmail, maskAccount('email'))
  }

  /** 客户端显示名；只在 client 有值时调用 */
  function clientName(entry: ProxyLogEntry): string {
    return entry.client ? (CLIENT_META[entry.client]?.name ?? entry.client) : ''
  }
  function sessionSourceText(source: ProxyLogEntry['sessionSource']): string {
    if (source === 'client') return t('proxy.sessionSourceClient')
    if (source === 'header') return t('proxy.sessionSourceHeader')
    return t('proxy.sessionSourceFingerprint')
  }
  function stickyText(sticky: NonNullable<ProxyLogEntry['sticky']>): string {
    const keys = {
      hit: 'proxy.stickyHit',
      new: 'proxy.stickyNew',
      rebound: 'proxy.stickyRebound',
      off: 'proxy.stickyOff'
    } as const
    return t(keys[sticky])
  }

  /*
   * 卡片的真实底色（深色下是 ant 的 colorBgContainer，和 --kal-card-bg 不是一个色）。
   * 表头与失败行叠在它上面画成不透明，横向滚动时固定列才不会透出底下的字，见样式里的说明。
   */
  const { token: themeToken } = theme.useToken()
  const logTableVars = { '--log-base-bg': themeToken.colorBgContainer }
  function logRowProps(record: ProxyLogEntry): {
    onClick: () => void
  } {
    return {
      onClick: () => (logDetailId.value = record.id)
    }
  }
  function logRowClass(record: ProxyLogEntry): string {
    return `log-tr ${record.state}`
  }
  /**
   * 日志表列。
   * 输入 / 输出只写类型（文本、图片、工具调用……），不放内容预览：
   * 内容会把行撑得参差不齐，而且客户端发来的是源码、密钥这类东西，
   * 主进程那边也不采集输出内容。token 数放进详情里。
   */
  const logColumns = useDerived(() => [
    // 时间是 MM-DD HH:mm:ss.SSS 共 18 个等宽字符，约 130px 加单元格内边距，窄了会被截成省略号
    {
      title: t('proxy.time'),
      key: 'at',
      width: 160
    },
    {
      title: t('common.status'),
      key: 'state',
      width: 78
    },
    // 按 Key 后缀识别客户端，无法识别时显示横线和悬停说明。
    {
      title: t('proxy.colClient'),
      key: 'client',
      width: 150
    },
    {
      title: t('proxy.protocol'),
      key: 'kind',
      width: 132
    },
    {
      title: t('proxy.model'),
      key: 'model',
      width: 210,
      ellipsis: true
    },
    {
      title: t('proxy.account'),
      key: 'account',
      width: 168,
      ellipsis: true
    },
    {
      title: t('proxy.colInputTokens'),
      key: 'inputTokens',
      width: 110,
      align: 'right' as const
    },
    {
      title: t('proxy.colOutputTokens'),
      key: 'outputTokens',
      width: 110,
      align: 'right' as const
    },
    // 缓存两列的表头带一个问号，说明数是怎么来的（Kiro 不下发缓存用量，多数时候是估算）
    {
      title: t('proxy.colCacheRead'),
      key: 'cacheReadTokens',
      width: 110,
      align: 'right' as const
    },
    {
      title: t('proxy.colCacheWrite'),
      key: 'cacheCreationTokens',
      width: 110,
      align: 'right' as const
    },
    // 「7825ms（首字 5796ms）」约 20 个字符，按五位数毫秒留足，单元格禁止换行
    {
      title: t('proxy.duration'),
      key: 'duration',
      width: 200,
      className: 'log-duration'
    },
    // 固定在右侧：表格横向滚动时积分始终可见
    {
      title: t('proxy.credits'),
      key: 'credits',
      width: 84,
      fixed: 'right' as const
    }
  ])

  /**
   * 缓存命中率：缓存读取占输入的比例。本地反代的输入 token 已含缓存读写两部分（与 API反代日志的口径不同，
   * 那边的输入是未命中缓存的部分），所以直接除以输入。没有输入时没有意义，返回 null。
   */
  function cacheHitRate(read: number | undefined, input: number | undefined): number | null {
    return input && input > 0 ? Math.min(1, (read ?? 0) / input) : null
  }
  const statHitRate = useDerived(() => cacheHitRate(store.status.cacheReadTokens, store.status.inputTokens))

  /** 日志详情里的缓存命中率；没有缓存数据（老日志、进行中）时显示横线 */
  function hitRateText(entry: ProxyLogEntry): string {
    if (entry.cacheReadTokens == null && entry.cacheCreationTokens == null) return '-'
    const rate = cacheHitRate(entry.cacheReadTokens, entry.inputTokens)
    return rate == null ? '-' : `${(rate * 100).toFixed(1)}%`
  }

  /** 累计输入与输出用量，缺失字段按零处理。 */
  const totalTokens = useDerived(() => (store.status.inputTokens ?? 0) + (store.status.outputTokens ?? 0))

  /** 没有内容时给个短横，比空格子好认 */
  function inputLabel(entry: ProxyLogEntry): string {
    return entry.inputTypes?.length ? entry.inputTypes.map((t) => INPUT_LABEL[t]).join(' · ') : '-'
  }

  /** 还在排队 / 刚开始流式时输出类型为空，用省略号表示「还没出来」而不是「没有」 */
  function outputLabel(entry: ProxyLogEntry): string {
    if (entry.outputTypes?.length) return entry.outputTypes.map((t) => OUTPUT_LABEL[t]).join(' · ')
    return entry.state === 'pending' || entry.state === 'streaming' ? '…' : '-'
  }

  /** 协议 + 流式与否，就是这条请求的「输入输出类型」 */
  function kindLabel(entry: ProxyLogEntry): string {
    return `${PROTOCOL_LABEL[entry.protocol]} · ${entry.stream ? t('proxy.streaming') : t('proxy.nonStreaming')}`
  }
  const disposed = useRef(false)
  async function reload(): Promise<void> {
    try {
      await store.load()
    } catch (error) {
      if (!disposed.current) message.error(errorMessage(error))
    }
  }
  const prefetchModels = useEffectEvent(() => {
    const hasAccounts = accountsStore.overview
      ? accountsStore.overview.size !== 0
      : accountsStore.accounts.length > 0
    if (!store.models && hasAccounts) void store.refreshModels(true)
  })
  useEffect(() => {
    disposed.current = false
    document.addEventListener('keydown', revealUsage, true)
    return () => {
      document.removeEventListener('keydown', revealUsage, true)
      disposed.current = true
    }
  }, [])
  useTaskEffect(() => prefetchModels(), [])
  const selectedSource = modelSource.value
  const selectedLog = logDetail.value
  return (
    <div className="proxy-page">
      <Alert
        type="error"
        showIcon
        title={t('proxy.riskTitle')}
        action={
          <Button type="link" size="small" className="risk-toggle" onClick={() => toggleRisk()}>
            {riskOpen.value ? t('proxy.collapse') : t('proxy.expand')}{' '}
            {riskOpen.value ? <UpOutlined /> : <DownOutlined />}
          </Button>
        }
        description={
          riskOpen.value ? (
            <ol className="risk-list">
              <li>
                <I18nT keypath="proxy.riskAccount" components={{ title: <b>{t('proxy.riskAccountTitle')}</b> }} />
              </li>
              <li>
                <I18nT keypath="proxy.riskQuota" components={{ title: <b>{t('proxy.riskQuotaTitle')}</b> }} />
              </li>
              <li>
                <I18nT
                  keypath="proxy.riskExposure"
                  components={{ title: <b>{t('proxy.riskExposureTitle')}</b> }}
                />
              </li>
              <li>
                <I18nT keypath="proxy.riskData" components={{ title: <b>{t('proxy.riskDataTitle')}</b> }} />
              </li>
              <li>
                <I18nT keypath="proxy.riskConfig" components={{ title: <b>{t('proxy.riskConfigTitle')}</b> }} />
              </li>
            </ol>
          ) : null
        }
        className="risk-alert"
      />
      <Card variant="borderless" className="tool-card">
        <div className="tool-row">
          <div className="tool-main">
            <div className="tool-title">
              <CloudServerOutlined />
              <strong>{t('proxy.proxyTitle')}</strong>
              <Tag color={store.running ? 'success' : 'default'}>
                {store.running ? t('proxy.statusRunning') : t('proxy.statusStopped')}
              </Tag>
              {store.status.error ? <Tag color="error">{store.status.error}</Tag> : null}
            </div>
            <div className="tool-desc">{t('proxy.proxyDesc')}</div>
          </div>
          {store.running ? (
            <Button
              type="primary"
              danger
              loading={store.busy === 'stop'}
              icon={<PoweroffOutlined />}
              onClick={() => stopProxy()}
            >
              {t('proxy.stopProxy')}
            </Button>
          ) : (
            <Button
              type="primary"
              loading={store.busy === 'start'}
              icon={<PlayCircleOutlined />}
              onClick={() => requestStart()}
            >
              {t('proxy.startProxy')}
            </Button>
          )}
        </div>
        <div className="addr-grid">
          <div className="key-block">
            <div className="key-head">
              <span className="muted">{t('proxy.proxyUrl')}</span>
              {config.value.allowLan ? (
                <Tag variant="filled" color="warning" className="mini-tag">
                  {t('proxy.lanAccessible')}
                </Tag>
              ) : null}
              <span className="key-actions text-actions">
                <Button
                  type="link"
                  size="small"
                  onPointerDown={ProxyEndpointsModal.preloadOnPress}
                  onClick={() => {
                    endpointsOpen.value = true
                  }}
                >
                  {t('proxy.apiEndpoints')}
                </Button>
                <Button type="link" size="small" loading={inspectingAddress.value} onClick={() => openListen()}>
                  {t('proxy.editAddress')}
                </Button>
              </span>
            </div>
            <div className="addr-list">
              <div className="addr-row">
                <span className="muted">{t('proxy.anthropicUrl')}</span>
                <span className="addr-value mono">{store.baseUrl}</span>
                <Button
                  type="link"
                  size="small"
                  className="text-btn"
                  onClick={() => {
                    copyText(store.baseUrl, t('proxy.addressCopied'))
                  }}
                >
                  {t('common.copy')}
                </Button>
              </div>
              <div className="addr-row">
                <span className="muted">{t('proxy.openAiUrl')}</span>
                <span className="addr-value mono">{store.openAiBaseUrl}</span>
                <Button
                  type="link"
                  size="small"
                  className="text-btn"
                  onClick={() => {
                    copyText(store.openAiBaseUrl, t('proxy.addressCopied'))
                  }}
                >
                  {t('common.copy')}
                </Button>
              </div>
            </div>
          </div>
          <div className="key-block">
            <div className="key-head">
              <span className="muted">API Key</span>
              {store.extraKeyCount ? (
                <span className="muted key-count">
                  {t('proxy.extraKeys', {
                    count: store.extraKeyCount
                  })}
                </span>
              ) : null}
              <span className="key-actions text-actions">
                <Button
                  type="link"
                  size="small"
                  disabled={!config.value.apiKey}
                  onClick={() => {
                    keyRevealed.value = !keyRevealed.value
                  }}
                >
                  {keyRevealed.value ? t('common.hide') : t('common.show')}
                </Button>
                <Button type="link" size="small" loading={regenerating.value} onClick={() => regenerateKey()}>
                  {t('proxy.regenerate')}
                </Button>
                <Button
                  type="link"
                  size="small"
                  onPointerDown={ProxyKeysModal.preloadOnPress}
                  onClick={() => {
                    keysOpen.value = true
                  }}
                >
                  {t('proxy.manageKeys')}
                </Button>
              </span>
            </div>
            <div className="key-value mono">
              {config.value.apiKey ? (
                <Tooltip title={t('proxy.copyFullKeyTip')}>
                  <a
                    className="copy-owner"
                    onClick={() => {
                      copyText(config.value.apiKey, t('proxy.keyCopied'))
                    }}
                  >
                    {keyRevealed.value ? config.value.apiKey : maskKey(config.value.apiKey)}
                  </a>
                </Tooltip>
              ) : (
                t('proxy.keyNotSet')
              )}
            </div>
          </div>
        </div>
      </Card>
      <Card variant="borderless" title={t('proxy.paramsTitle')} className="tool-card">
        <div className="form-grid">
          <div className="field">
            <span className="field-label">{t('proxy.accountSource')}</span>
            <Radio.Group
              value={config.value.accountSource}
              disabled={switchingSource.value}
              buttonStyle="solid"
              onChange={(e) =>
                changePool({
                  accountSource: e.target.value
                })
              }
            >
              <Radio.Button value="account">{t('proxy.sourceAccount')}</Radio.Button>
              <Radio.Button value="apiKey">API Key</Radio.Button>
            </Radio.Group>
            <span className="field-hint muted">
              {config.value.accountSource === 'apiKey'
                ? t('proxy.sourceApiKeyHint')
                : t('proxy.sourceAccountHint')}
            </span>
          </div>
          <div className="field">
            <span className="field-label">{t('proxy.accountMode')}</span>
            <Radio.Group
              value={config.value.accountMode}
              disabled={switchingSource.value}
              buttonStyle="solid"
              onChange={(e) =>
                changePool({
                  accountMode: e.target.value
                })
              }
            >
              <Radio.Button value="roundRobin">{t('proxy.modeRoundRobin')}</Radio.Button>
              <Radio.Button value="group">{t('proxy.modeGroup')}</Radio.Button>
              <Radio.Button value="selected">
                {config.value.accountSource === 'apiKey'
                  ? t('proxy.modeSelectedKeys')
                  : t('proxy.modeSelectedAccounts')}
              </Radio.Button>
            </Radio.Group>
            {config.value.accountMode === 'group' ? (
              <Select
                disabled={switchingSource.value}
                value={selectedGroupIds.value}
                options={groupOptions.value}
                mode="multiple"
                showSearch={{ optionFilterProp: 'label' }}
                placeholder={t('proxy.selectGroupsPlaceholder', {
                  noun: sourceNoun.value,
                  nouns: sourceNouns.value
                })}
                notFoundContent={t('proxy.noGroups', {
                  noun: sourceNoun.value,
                  nouns: sourceNouns.value
                })}
                maxTagCount="responsive"
                style={{ width: '320px' }}
                onChange={(v) => changePool(groupPatch(v))}
              />
            ) : config.value.accountMode === 'selected' ? (
              <Select
                disabled={switchingSource.value}
                value={selectedMemberIds.value}
                options={memberOptions.value}
                mode="multiple"
                showSearch={{ optionFilterProp: 'label' }}
                placeholder={t('proxy.selectMembersPlaceholder', {
                  noun: sourceNoun.value,
                  nouns: sourceNouns.value
                })}
                maxTagCount="responsive"
                style={{ width: '420px' }}
                onChange={(v) => changePool(memberPatch(v))}
              />
            ) : null}
            <span className="field-hint muted">
              {config.value.accountSource === 'apiKey'
                ? t('proxy.scopeHintApiKey', {
                    count: scopeCount.value
                  })
                : t('proxy.scopeHintAccount', {
                    count: scopeCount.value
                  })}
            </span>
          </div>
          <div className="field">
            <span className="field-label">{t('proxy.sessionAffinity')}</span>
            <span className="switch-item">
              <Switch
                size="small"
                checked={config.value.sessionAffinity}
                onChange={(v) =>
                  store.save({
                    sessionAffinity: !!v
                  })
                }
              />
              <span>
                {t('proxy.sessionAffinityLabel', {
                  noun: sourceNoun.value
                })}
              </span>
            </span>
            <span className="field-hint muted">
              {t('proxy.sessionAffinityHint', {
                noun: sourceNoun.value
              })}
            </span>
          </div>
          <div className="field">
            <span className="field-label">{t('proxy.model')}</span>
            <div className="model-picker">
              <ModelCascader
                models={cascaderModels.value}
                value={modelSelection.value}
                disabled={store.modelsLoading}
                placeholder={t('proxy.modelPlaceholder')}
                onChange={onModelChange}
              />
            </div>
            <Tooltip title={t('proxy.refreshModelsTip')}>
              <Button
                loading={store.modelsLoading}
                icon={<ReloadOutlined />}
                onClick={() => {
                  store.refreshModels()
                }}
              >
                {t('proxy.refreshModels')}
              </Button>
            </Tooltip>
            <span className="field-hint muted">
              <I18nT
                keypath="proxy.modelListHint"
                components={{
                  source: selectedSource ? (
                    <I18nT
                      keypath="proxy.modelSourceFrom"
                      params={{
                        count: selectedSource.count,
                        at: selectedSource.at
                      }}
                      components={{
                        owner: (
                          <Tooltip
                            title={selectedSource.isEmail ? t('proxy.copyFullEmailTip') : t('proxy.copyTip')}
                          >
                            <a
                              className="copy-owner"
                              onClick={() => {
                                copyText(
                                  selectedSource.owner,
                                  selectedSource.isEmail ? t('proxy.emailCopied') : t('common.copied')
                                )
                              }}
                            >
                              {selectedSource.ownerText}
                            </a>
                          </Tooltip>
                        )
                      }}
                    />
                  ) : (
                    t('proxy.modelSourceNone')
                  )
                }}
              />
            </span>
            <span className="field-hint muted">
              {t('proxy.effortHint', {
                effort: selectedEffort.value?.options.length
                  ? t('proxy.effortOptions', {
                      options: selectedEffort.value.options.join(' / '),
                      default: selectedEffort.value.default ?? t('proxy.effortUnlabeled')
                    })
                  : t('proxy.effortNone')
              })}
            </span>
          </div>
          {!showNetwork ? (
            <div ref={networkAnchor} aria-hidden="true" style={{ height: '680px' }} />
          ) : (
            <>
              <div className="field">
                <span className="field-label">{t('proxy.upstreamEndpoint')}</span>
                <Radio.Group
                  value={config.value.endpoint}
                  className="boxed-radio"
                  onChange={(e) =>
                    store.save({
                      endpoint: e.target.value
                    })
                  }
                >
                  <Radio value="auto">{t('proxy.endpointAuto')}</Radio>
                  <Radio value="amazonq">Amazon Q</Radio>
                  <Radio value="codewhisperer">CodeWhisperer</Radio>
                </Radio.Group>
                <span className="field-hint muted">{t('proxy.endpointHint')}</span>
              </div>
              <div className="field">
                <span className="field-label">{t('proxy.autoRetry')}</span>
                <span className="switch-item">
                  <Switch
                    size="small"
                    checked={config.value.retryEnabled}
                    onChange={(v) =>
                      store.save({
                        retryEnabled: !!v
                      })
                    }
                  />
                  <Tooltip
                    title={t('proxy.retryTip', {
                      noun: sourceNoun.value,
                      nouns: sourceNouns.value
                    })}
                  >
                    <span className="switch-label">{t('proxy.retryLabel')}</span>
                  </Tooltip>
                </span>
                {config.value.retryEnabled ? (
                  <div className="field-sub">
                    <span className="muted">
                      {t('proxy.retryPerMember', {
                        noun: sourceNoun.value,
                        nouns: sourceNouns.value
                      })}
                    </span>
                    <InputNumber
                      value={config.value.maxRetries}
                      min={0}
                      max={10}
                      style={{ width: '110px' }}
                      onChange={(v) =>
                        typeof v === 'number' &&
                        store.save({
                          maxRetries: Math.round(v)
                        })
                      }
                    />
                    <span className="muted">{t('proxy.retryTimes')}</span>
                    <Divider orientation="vertical" style={{ margin: '0 4px' }} />
                    <span className="muted">{t('proxy.retryInterval')}</span>
                    <InputNumber
                      value={config.value.retryDelayMs}
                      min={0}
                      max={10000}
                      step={100}
                      style={{ width: '120px' }}
                      onChange={(v) =>
                        typeof v === 'number' &&
                        store.save({
                          retryDelayMs: Math.round(v)
                        })
                      }
                    />
                    <span className="muted">ms</span>
                  </div>
                ) : null}
                <span className="field-hint muted">
                  {t('proxy.retryHint', {
                    detail: config.value.retryEnabled
                      ? t('proxy.retryHintOn', {
                          noun: sourceNoun.value,
                          nouns: sourceNouns.value,
                          count: config.value.maxRetries
                        })
                      : t('proxy.retryHintOff', {
                          noun: sourceNoun.value,
                          nouns: sourceNouns.value
                        })
                  })}
                </span>
              </div>
              <div className="field">
                <span className="field-label">{t('proxy.keepAlive')}</span>
                <span className="muted">{t('proxy.keepAliveBefore')}</span>
                <InputNumber
                  value={config.value.upstreamKeepAliveSec}
                  min={KEEP_ALIVE_MIN_SEC}
                  max={KEEP_ALIVE_MAX_SEC}
                  placeholder={String(DEFAULT_PROXY_CONFIG.upstreamKeepAliveSec)}
                  style={{ width: '120px' }}
                  onChange={(v) => patchSeconds('upstreamKeepAliveSec', v)}
                />
                <span className="muted">{t('proxy.keepAliveAfter')}</span>
                <span className="field-hint muted">
                  {t('proxy.keepAliveHint', {
                    seconds: DEFAULT_PROXY_CONFIG.upstreamKeepAliveSec
                  })}
                </span>
              </div>
              <div className="field">
                <span className="field-label">{t('proxy.heartbeat')}</span>
                <span className="switch-item">
                  <Switch
                    size="small"
                    checked={config.value.heartbeatEnabled}
                    onChange={(v) =>
                      store.save({
                        heartbeatEnabled: !!v
                      })
                    }
                  />
                  <Tooltip title={t('proxy.heartbeatTip')}>
                    <span className="switch-label">{t('proxy.heartbeatLabel')}</span>
                  </Tooltip>
                </span>
                {config.value.heartbeatEnabled ? (
                  <div className="field-sub">
                    <span className="muted">{t('proxy.heartbeatBefore')}</span>
                    <InputNumber
                      value={config.value.heartbeatIntervalSec}
                      min={HEARTBEAT_MIN_SEC}
                      max={HEARTBEAT_MAX_SEC}
                      placeholder={String(DEFAULT_PROXY_CONFIG.heartbeatIntervalSec)}
                      style={{ width: '120px' }}
                      onChange={(v) => patchSeconds('heartbeatIntervalSec', v)}
                    />
                    <span className="muted">{t('proxy.heartbeatAfter')}</span>
                  </div>
                ) : null}
                <span className="field-hint muted">
                  {t('proxy.heartbeatHint', {
                    detail: config.value.heartbeatEnabled
                      ? t('proxy.heartbeatHintOn', {
                          seconds: config.value.heartbeatIntervalSec,
                          default: DEFAULT_PROXY_CONFIG.heartbeatIntervalSec
                        })
                      : t('proxy.heartbeatHintOff')
                  })}
                </span>
              </div>
              <div className="field">
                <span className="field-label">{t('proxy.tools')}</span>
                <span className="switch-item">
                  <Switch
                    size="small"
                    checked={config.value.managedToolExecution}
                    disabled={config.value.disableTools}
                    onChange={(v) =>
                      store.save({
                        managedToolExecution: !!v
                      })
                    }
                  />
                  <Tooltip
                    title={
                      <div className="switch-tip">
                        <div>
                          <I18nT keypath="proxy.toolExecOn" components={{ label: <b>{t('proxy.whenOn')}</b> }} />
                        </div>
                        <div>
                          <I18nT keypath="proxy.toolExecOff" components={{ label: <b>{t('proxy.whenOff')}</b> }} />
                        </div>
                      </div>
                    }
                  >
                    <span className="switch-label">{t('proxy.toolExecLabel')}</span>
                  </Tooltip>
                </span>
                <span className="switch-item">
                  <Switch
                    size="small"
                    checked={config.value.disableTools}
                    onChange={(v) =>
                      store.save({
                        disableTools: !!v
                      })
                    }
                  />
                  <Tooltip
                    title={
                      <div className="switch-tip">
                        <div>
                          <I18nT
                            keypath="proxy.disableToolsOn"
                            components={{ label: <b>{t('proxy.whenOn')}</b> }}
                          />
                        </div>
                        <div>
                          <I18nT
                            keypath="proxy.disableToolsOff"
                            components={{ label: <b>{t('proxy.whenOff')}</b> }}
                          />
                        </div>
                      </div>
                    }
                  >
                    <span className="switch-label">{t('proxy.disableToolsLabel')}</span>
                  </Tooltip>
                </span>
                {config.value.disableTools ? (
                  <span className="field-hint warn">{t('proxy.toolsDisabledWarn')}</span>
                ) : null}
              </div>
              <div className="field">
                <span className="field-label">{t('proxy.logs')}</span>
                <span className="switch-item">
                  <Switch
                    size="small"
                    checked={config.value.logRequests}
                    onChange={(v) =>
                      store.save({
                        logRequests: !!v
                      })
                    }
                  />
                  <Tooltip title={t('proxy.logRequestsTip')}>
                    <span className="switch-label">{t('proxy.logRequestsLabel')}</span>
                  </Tooltip>
                </span>
                <span className="switch-item">
                  <Switch
                    size="small"
                    checked={config.value.logStreamEvents}
                    onChange={(v) =>
                      store.save({
                        logStreamEvents: !!v
                      })
                    }
                  />
                  <Tooltip title={t('proxy.logStreamTip')}>
                    <span className="switch-label">{t('proxy.logStreamLabel')}</span>
                  </Tooltip>
                </span>
              </div>
              <div className="field">
                <span className="field-label">{t('proxy.payload')}</span>
                <InputNumber
                  value={config.value.payloadLimitKB}
                  min={PAYLOAD_LIMIT_MIN_KB}
                  max={PAYLOAD_LIMIT_MAX_KB}
                  step={128}
                  precision={0}
                  style={{ width: '140px' }}
                  onChange={(v) =>
                    typeof v === 'number' &&
                    store.save({
                      payloadLimitKB: Math.min(PAYLOAD_LIMIT_MAX_KB, Math.max(PAYLOAD_LIMIT_MIN_KB, Math.round(v)))
                    })
                  }
                />
                <span className="field-hint muted">{t('proxy.payloadHint')}</span>
              </div>
              <div className="field">
                <span className="field-label">{t('proxy.other')}</span>
                <Checkbox
                  checked={config.value.autoStart}
                  onChange={(e) =>
                    store.save({
                      autoStart: e.target.checked
                    })
                  }
                >
                  {t('proxy.autoStart')}
                </Checkbox>
                <Checkbox
                  checked={config.value.requireApiKey}
                  onChange={(e) =>
                    store.save({
                      requireApiKey: e.target.checked
                    })
                  }
                >
                  {t('proxy.requireApiKey')}
                </Checkbox>
                {!config.value.requireApiKey ? (
                  <span className="field-hint warn">{t('proxy.requireApiKeyWarn')}</span>
                ) : null}
              </div>
            </>
          )}
        </div>
      </Card>
      {showClients ? (
        <ClientSetupPanel gateway="local" />
      ) : (
        <div ref={clientAnchor} aria-hidden="true" className="client-placeholder" />
      )}
      <Card
        variant="borderless"
        title={
          <span className="card-title">
            {t('proxy.logTitle')}{' '}
            <span className="muted">
              {t('proxy.logCount', {
                count: store.logs.length
              })}
            </span>
          </span>
        }
        extra={
          <Space>
            <Button
              size={toolbarSize.value}
              loading={store.loading}
              icon={<ReloadOutlined />}
              onClick={() => reload()}
            >
              {t('common.refresh')}
            </Button>
            <Button
              size={toolbarSize.value}
              disabled={!store.logs.length}
              icon={<DeleteOutlined />}
              onClick={() => {
                store.clearLogs()
              }}
            >
              {t('proxy.clearLogs')}
            </Button>
            <Button
              size={toolbarSize.value}
              icon={<ClearOutlined />}
              onClick={() => {
                store.resetStats()
              }}
            >
              {t('proxy.resetStats')}
            </Button>
          </Space>
        }
        className="tool-card log-card"
      >
        <div className="stat-grid">
          <div className="stat-cell">
            <span className="stat-num">{store.status.requests}</span>
            <span className="muted">{t('proxy.statRequests')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num ok">{store.status.succeeded}</span>
            <span className="muted">{t('common.success')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num bad">{store.status.failed}</span>
            <span className="muted">{t('common.failed')}</span>
          </div>
          <div className="stat-cell">
            <span
              className="stat-num"
              style={{
                color: successRateColor.value
              }}
            >
              {store.successRate.toFixed(1)}
              <small>%</small>
            </span>
            <span className="muted">{t('proxy.successRate')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">{compactTokens(totalTokens.value)}</span>
            <span className="muted">{t('proxy.tokensUsed')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">{compactTokens(store.status.cacheReadTokens ?? 0)}</span>
            <span className="muted">{t('proxy.colCacheRead')}</span>
          </div>
          <div className="stat-cell">
            <Tooltip title={t('proxy.cacheEstimatedHint')}>
              <span className="stat-num">
                {statHitRate.value != null ? (
                  <>
                    {(statHitRate.value * 100).toFixed(1)}
                    <small>%</small>
                  </>
                ) : (
                  '-'
                )}
              </span>
            </Tooltip>
            <span className="muted">{t('proxy.cacheHitRate')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">{formatCredits(store.status.credits, true)}</span>
            <span className="muted">{t('proxy.creditsUsed')}</span>
          </div>
        </div>
        {!showLogTable ? (
          <div ref={logTableAnchor} aria-hidden="true" style={{ height: '160px' }} />
        ) : (
          <LogTable
            columns={logColumns.value}
            dataSource={store.logs}
            scroll={LOG_SCROLL}
            onRow={logRowProps}
            rowClassName={logRowClass}
            locale={{ emptyText: <div className="empty muted">{t('proxy.noRequests')}</div> }}
            renderHeader={(column) =>
              column.key === 'cacheReadTokens' || column.key === 'cacheCreationTokens' ? (
                <>
                  {column.title}{' '}
                  <Tooltip title={t('proxy.cacheEstimatedHint')}>
                    <QuestionCircleOutlined className="muted head-help" />
                  </Tooltip>
                </>
              ) : (
                column.title
              )
            }
            renderCell={(column, record) =>
              column.key === 'at' ? (
                <span className="mono muted">{formatLogTime(record.at)}</span>
              ) : column.key === 'state' ? (
                <LogStateTag state={record.state} />
              ) : column.key === 'client' ? (
                record.client ? (
                  <span className="client-cell">
                    <ClientIcon target={record.client} size={14} />
                    <span className="client-name">{clientName(record)}</span>
                  </span>
                ) : (
                  <Tooltip title={t('proxy.clientUnknownHint')}>
                    <span className="muted">-</span>
                  </Tooltip>
                )
              ) : column.key === 'kind' ? (
                <span className="muted">{kindLabel(record)}</span>
              ) : column.key === 'model' ? (
                <>
                  <span className="mono log-model">{record.kiroModel}</span>
                  {routedTo(record) ? <span className="log-effort mono"> → {routedTo(record)}</span> : null}
                  {record.effort ? <span className="log-effort mono"> · {record.effort}</span> : null}
                </>
              ) : column.key === 'account' ? (
                accountLabel(record)
              ) : column.key === 'inputTokens' ? (
                <span className="num">{tokenCell(record, 'inputTokens')}</span>
              ) : column.key === 'outputTokens' ? (
                <span className="num">{tokenCell(record, 'outputTokens')}</span>
              ) : column.key === 'cacheReadTokens' ? (
                <span className="num">{tokenCell(record, 'cacheReadTokens')}</span>
              ) : column.key === 'cacheCreationTokens' ? (
                <span className="num">{tokenCell(record, 'cacheCreationTokens')}</span>
              ) : column.key === 'duration' ? (
                <>
                  <span className="num">{record.durationMs != null ? `${record.durationMs}ms` : '…'}</span>
                  {record.firstTokenMs != null ? (
                    <span className="muted num">
                      {t('proxy.firstTokenInline', {
                        ms: record.firstTokenMs
                      })}
                    </span>
                  ) : null}
                </>
              ) : column.key === 'credits' ? (
                record.credits ? (
                  <span className="credit num">{formatCredits(record.credits, true)}</span>
                ) : (
                  <span className="muted">-</span>
                )
              ) : null
            }
            className="log-table"
            style={logTableVars}
          />
        )}
        <div ref={usageAnchor} aria-hidden="true" />
      </Card>
      {store.usage.length ? (
        <Card variant="borderless" title={t('proxy.usageByAccount')} className="tool-card">
          <AccountUsageList rows={store.usage} showAll={showAllUsage.value} />
        </Card>
      ) : null}
      {endpointsOpen.value ? (
        <ProxyEndpointsModal
          baseUrl={store.baseUrl}
          apiKey={config.value.apiKey}
          model={config.value.defaultModel}
          running={store.running}
          onClose={() => {
            endpointsOpen.value = false
          }}
        />
      ) : null}
      {keysOpen.value ? (
        <ProxyKeysModal
          onClose={() => {
            keysOpen.value = false
          }}
        />
      ) : null}
      {listenOpen.value ? (
        <Modal
          className="proxy-view-dialog"
          open={listenOpen.value}
          centered
          width="520px"
          title={t('proxy.proxyUrl')}
          okText={t('common.save')}
          cancelText={t('common.cancel')}
          confirmLoading={listenSaving.value}
          onOk={() => saveListen()}
          onCancel={() => {
            listenOpen.value = false
          }}
        >
          <Form layout="vertical" className="listen-form">
            <Form.Item label={t('proxy.listenAddress')}>
              <Radio.Group
                value={listenHost.value}
                className="listen-hosts"
                onChange={(event) => {
                  listenHost.value = event.target.value
                }}
              >
                <Radio value="127.0.0.1">
                  <span className="mono">127.0.0.1</span>
                  <span className="muted">　{t('proxy.listenLocalOnly')}</span>
                </Radio>
                <Radio value="0.0.0.0">
                  <span className="mono">0.0.0.0</span>
                  <span className="muted">　{t('proxy.listenLan')}</span>
                </Radio>
              </Radio.Group>
            </Form.Item>
            <Form.Item label={t('proxy.port')}>
              <InputNumber
                value={listenPort.value}
                min={1024}
                max={65535}
                step={1}
                precision={0}
                style={{ width: '160px' }}
                onChange={(event) => {
                  listenPort.value = event
                }}
              />
            </Form.Item>
          </Form>
          {listenHost.value === '0.0.0.0' && !config.value.requireApiKey ? (
            <Alert type="error" showIcon title={t('proxy.lanNoKeyWarn')} />
          ) : listenPortChanged.value && store.clients.some((c) => c.applied) ? (
            <Alert type="warning" showIcon title={t('proxy.portChangedWarn')} />
          ) : null}
        </Modal>
      ) : null}
      {startConfirmOpen.value ? (
        <Modal
          className="proxy-view-dialog"
          open={startConfirmOpen.value}
          centered
          width={480}
          title={
            <span className="modal-title start-risk-title">
              <ExclamationCircleFilled /> {t('proxy.riskTitle')}
            </span>
          }
          footer={
            <>
              <Button
                onClick={() => {
                  startConfirmOpen.value = false
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button type="primary" loading={store.busy === 'start'} onClick={() => confirmStart()}>
                {t('proxy.startConfirm')}
              </Button>
            </>
          }
          mask={{ closable: true }}
          onCancel={() => {
            startConfirmOpen.value = false
          }}
        >
          <ul className="start-risk-list">
            <li>{t('proxy.startRiskAccount')}</li>
            <li>{t('proxy.startRiskCredits')}</li>
            <li>{t('proxy.startRiskData')}</li>
          </ul>
        </Modal>
      ) : null}
      {selectedLog ? (
        <LogDrawer
          className="request-log-drawer proxy-request-drawer"
          open
          title={t('proxy.logDetailTitle')}
          size={logDrawerWidth.value}
          placement="right"
          onClose={() => {
            logDetailId.value = null
          }}
        >
          {selectedLog ? (
            <>
              {selectedLog.error ? (
                <Alert type="error" showIcon title={selectedLog.error} className="detail-alert" />
              ) : null}
              <div className="section-title">{t('proxy.logSectionOverview')}</div>
              <Descriptions
                column={2}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.time')}>
                  <span className="num">{formatLogTime(selectedLog.at)}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('common.status')}>
                  <LogStateTag state={selectedLog.state} />
                  {selectedLog.httpStatus ? (
                    <span className={clsx('num', selectedLog.httpStatus >= 400 ? 'bad' : '')}>
                      HTTP {selectedLog.httpStatus}
                    </span>
                  ) : null}
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.colClient')}>
                  {selectedLog.client ? (
                    <span className="client-cell">
                      <ClientIcon target={selectedLog.client} size={16} />
                      <span className="client-name">{clientName(selectedLog)}</span>
                    </span>
                  ) : (
                    <Tooltip title={t('proxy.clientUnknownHint')}>
                      <span className="muted">{t('proxy.clientUnknown')}</span>
                    </Tooltip>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.account')}>{accountLabel(selectedLog)}</Descriptions.Item>
              </Descriptions>
              <div className="section-title">{t('proxy.logSectionRequest')}</div>
              <Descriptions
                column={2}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.protocol')}>{kindLabel(selectedLog)}</Descriptions.Item>
                <Descriptions.Item label={t('proxy.path')}>
                  <span className="mono">{selectedLog.path}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.clientModel')}>
                  <span className="mono">{selectedLog.model}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.actualModel')}>
                  <span className="mono">{selectedLog.kiroModel}</span>
                  <span className="muted"> · {selectedLog.effort || t('proxy.upstreamDefaultEffort')}</span>
                </Descriptions.Item>
                {selectedLog.state === 'success' ? (
                  <Descriptions.Item label={t('proxy.upstreamModel')} span={2}>
                    {selectedLog.upstreamModel && selectedLog.upstreamModel !== 'auto' ? (
                      <>
                        <span className="mono">{selectedLog.upstreamModel}</span>
                        {selectedLog.kiroModel === 'auto' ? (
                          <span className="muted">{t('proxy.autoRoutedModel')}</span>
                        ) : null}
                      </>
                    ) : (
                      <span className="muted">
                        {selectedLog.upstreamModel ? t('proxy.upstreamOnlyAuto') : t('proxy.upstreamNoModel')}
                      </span>
                    )}
                  </Descriptions.Item>
                ) : null}
                <Descriptions.Item label={t('proxy.upstreamEndpoint')} span={2}>
                  {selectedLog.endpoint ? (
                    <>
                      {endpointName(selectedLog.endpoint)}{' '}
                      <span className="mono muted">
                        {t('proxy.inParens', {
                          text: selectedLog.endpoint
                        })}
                      </span>
                    </>
                  ) : (
                    <span className="muted">-</span>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.inputType')}>{inputLabel(selectedLog)}</Descriptions.Item>
                <Descriptions.Item label={t('proxy.outputType')}>{outputLabel(selectedLog)}</Descriptions.Item>
              </Descriptions>
              <div className="section-title">{t('proxy.logSectionTiming')}</div>
              <Descriptions
                column={2}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.duration')}>
                  <span className="num">
                    {selectedLog.durationMs != null ? `${selectedLog.durationMs}ms` : '…'}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.attempts')}>
                  <span className="num">{selectedLog.attempts}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.firstToken')} span={2}>
                  <span className="num">
                    {selectedLog.firstTokenMs != null ? `${selectedLog.firstTokenMs}ms` : '-'}
                  </span>
                  {firstTokenSegments(selectedLog) ? (
                    <span className="muted num">
                      {t('proxy.inParens', {
                        text: firstTokenSegments(selectedLog)
                      })}
                    </span>
                  ) : null}
                </Descriptions.Item>
                {streamDetail(selectedLog) ? (
                  <Descriptions.Item label={t('proxy.streamDetail')} span={2}>
                    <span className="num">{streamDetail(selectedLog)}</span>
                  </Descriptions.Item>
                ) : null}
              </Descriptions>
              <div className="section-title">{t('proxy.logSectionUsage')}</div>
              <Descriptions
                column={2}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.colInputTokens')}>
                  <span className="num">{tokenCell(selectedLog, 'inputTokens')}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.colOutputTokens')}>
                  <span className="num">{tokenCell(selectedLog, 'outputTokens')}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.colCacheRead')}>
                  <span className="num">{tokenCell(selectedLog, 'cacheReadTokens')}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.colCacheWrite')}>
                  <span className="num">{tokenCell(selectedLog, 'cacheCreationTokens')}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.cacheHitRate')}>
                  <span className="num">{hitRateText(selectedLog)}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.credits')}>
                  {selectedLog.credits != null ? (
                    <span className="credit num">{formatCredits(selectedLog.credits, true)}</span>
                  ) : (
                    <span className="muted">-</span>
                  )}
                </Descriptions.Item>
                {selectedLog.cacheReadTokens != null || selectedLog.cacheCreationTokens != null ? (
                  <Descriptions.Item label={t('proxy.cacheSourceLabel')} span={2}>
                    {selectedLog.cacheSource === 'upstream'
                      ? t('proxy.cacheSourceUpstream')
                      : t('proxy.cacheSourceEstimated')}
                  </Descriptions.Item>
                ) : null}
              </Descriptions>
              <div className="section-title">{t('proxy.logSectionSession')}</div>
              <Descriptions
                column={1}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.logSession')}>
                  {selectedLog.sessionId ? (
                    <>
                      <span className="mono">{selectedLog.sessionId}</span>
                      <span className="muted">
                        · {sessionSourceText(selectedLog.sessionSource)}{' '}
                        {selectedLog.sticky ? <> · {stickyText(selectedLog.sticky)}</> : null}
                      </span>
                    </>
                  ) : (
                    <span className="muted">-</span>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.usedKey')}>
                  {selectedLog.keyValue ? (
                    <>
                      <Tooltip title={t('proxy.copyTip')}>
                        <a
                          className="copy-owner mono"
                          onClick={() => {
                            if (selectedLog.keyValue) copyText(selectedLog.keyValue, t('proxy.keyCopied'))
                          }}
                        >
                          {selectedLog.keyValue}
                        </a>
                      </Tooltip>
                      {selectedLog.keyName ? <span className="muted"> · {selectedLog.keyName}</span> : null}
                    </>
                  ) : selectedLog.keyName ? (
                    <span>{selectedLog.keyName}</span>
                  ) : (
                    <span className="muted">{t('proxy.noKey')}</span>
                  )}
                </Descriptions.Item>
              </Descriptions>
              {selectedLog.retries.length ? (
                <>
                  <div className="section-title">{t('proxy.retryProcess')}</div>
                  <div className="retry-list">
                    {selectedLog.retries.map((line, index) => (
                      <div key={index} className="detail-line warn">
                        {line}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </>
          ) : null}
        </LogDrawer>
      ) : null}
    </div>
  )
})

import NumberField from '@/components/common/NumberField'
import { message, Card, Form, Select, Radio, Button, InputNumber, Space, Input } from 'antd'
import { useEffect, createElement, type ReactNode } from 'react'
import { useDerived, useCell, useChange, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import I18nT from '@/i18n/I18nT'
import './SettingsView.css'
import {
  CheckCircleFilled,
  CloudUploadOutlined,
  UploadOutlined,
  FolderOpenOutlined,
  ProfileOutlined,
  ReloadOutlined,
  DownloadOutlined
} from '@ant-design/icons'
import RefreshTaskLogModal from '@/components/accounts/RefreshTaskLogModal'
import {
  BACKUP_CYCLE_OPTIONS,
  BACKUP_KEEP_MAX,
  BACKUP_KEEP_MIN,
  BACKUP_MIN_INTERVAL_MINUTES,
  WEEKDAY_LABELS,
  describeBackupCycle,
  normalizeBackupCycle,
  normalizeBackupKeep,
  type BackupCycle
} from '@shared/backupSchedule'
import {
  DEFAULT_SETTINGS,
  FONT_MODES,
  RADIUS_MODES,
  type AppSettings,
  type BackupScheduleStatus,
  type DataBackupSummary,
  type LayoutMode,
  type ThemeMode
} from '@shared/types'
import CloudSettings from '@/components/common/CloudSettings'
import BrowserTimeZoneField from '@/components/common/BrowserTimeZoneField'
import ProxyAddressField from '@/components/common/ProxyAddressField'
import ThemeModeIcon from '@/components/common/ThemeModeIcon'
import LayoutModeIcon from '@/components/common/LayoutModeIcon'
import {
  PORTAL_LOCALE_CUSTOM,
  PORTAL_LOCALE_PRESETS,
  isPresetPortalLocale,
  normalizePortalLocale
} from '@shared/portalLocale'
import { LANGUAGES, SYSTEM_FALLBACK_LANGUAGE, languageMeta, type LanguageSetting } from '@shared/i18n'
import { locale, t } from '@/i18n'
import { getSettingsStore } from '@/stores/settings'
import SettingSwitch from '@/components/common/SettingSwitch'
import PathMenu from '@/components/common/PathMenu'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'
import { formatCheckedAt } from '@/utils/format'
import { now, useClock } from '@/utils/now'
import { bodyPopupContainer, confirmDanger } from '@/utils/ui'
import { radiusPixels, uiFonts } from '@/utils/appearance'

const FONT_LABELS = {
  auto: 'settings.themeAuto',
  sans: 'settings.fontSans',
  serif: 'settings.fontSerif'
} as const

function AppearanceChoices<T extends string>({ field, title, modes, selected, label, preview, onChange }: {
  field: 'fontMode' | 'radiusMode'
  title: string
  modes: readonly T[]
  selected: T
  label: (mode: T) => string
  preview: (mode: T) => ReactNode
  onChange: (mode: T) => void
}) {
  return (
    <Form.Item label={title}>
      <div role="radiogroup" aria-label={title} className="appearance-choices">
        {modes.map((mode) => (
          <label className="appearance-option" key={mode}>
            <input
              type="radio"
              name={field}
              value={mode}
              checked={selected === mode}
              onChange={() => onChange(mode)}
            />
            <span className="appearance-preview" aria-hidden="true">
              {preview(mode)}
              {selected === mode && <CheckCircleFilled className="appearance-check" />}
            </span>
            <span className="choice-label">{label(mode)}</span>
          </label>
        ))}
      </div>
    </Form.Item>
  )
}

/** 云端两种模式的介绍与私有部署入口，对应仓库里的 cloud-services/README.md */
const CLOUD_GUIDE_URL = 'https://github.com/lucks-cloud/kiro-manager-lite/blob/main/cloud-services/README.md'

/*
 * 整数类设置（刷新间隔、并发、频率限制、导入并发）统一走草稿：
 * 输入框绑定草稿而不是设置值，输入过程中只改草稿，失焦时才取整、夹到范围内并写入设置。
 * 若在 change 时直接回写默认值，删到最后一位就会被改回默认值，用户打不出 2 这样的个位数。
 * 失焦时若为空，补该项的最小值（等待秒数为 0，其余为 1）。
 */
type IntSettingKey =
  | 'keyRefreshInterval'
  | 'usageRefreshInterval'
  | 'concurrency'
  | 'refreshThrottleEvery'
  | 'refreshThrottleWaitSeconds'
  | 'apiKeyUsageRefreshInterval'
  | 'apiKeyRefreshConcurrency'
  | 'apiKeyThrottleEvery'
  | 'apiKeyThrottleWaitSeconds'
  | 'importConcurrency'

/** 各项的取值范围，与输入框上的 min / max 一致 */
const INT_RANGE: Record<
  IntSettingKey,
  {
    min: number
    max: number
  }
> = {
  keyRefreshInterval: {
    min: 1,
    max: 600
  },
  usageRefreshInterval: {
    min: 1,
    max: 600
  },
  concurrency: {
    min: 1,
    max: 20
  },
  refreshThrottleEvery: {
    min: 1,
    max: 10000
  },
  refreshThrottleWaitSeconds: {
    min: 0,
    max: 3600
  },
  apiKeyUsageRefreshInterval: {
    min: 1,
    max: 600
  },
  apiKeyRefreshConcurrency: {
    min: 1,
    max: 20
  },
  apiKeyThrottleEvery: {
    min: 1,
    max: 10000
  },
  apiKeyThrottleWaitSeconds: {
    min: 0,
    max: 3600
  },
  importConcurrency: {
    min: 1,
    max: 100
  }
}

const INT_KEYS = Object.keys(INT_RANGE) as IntSettingKey[]

/** Modal.confirm 渲染在 body 下，组件的 scoped 样式管不到，段落间距只能内联 */
const CONFIRM_LINE = 'margin: 0 0 6px'

export default observer(function SettingsView() {
  const settingsStore = getSettingsStore()
  const accountsStore = getAccountsStore()
  const keysStore = getKeysStore()
  useClock(() =>
    accountsStore.nextKeyRefreshAt || accountsStore.nextUsageRefreshAt || keysStore.nextUsageRefreshAt
      ? 'countdown'
      : 'calendar'
  )
  const settings = useDerived(() => settingsStore.settings)

  /**
   * 各设置卡片共用的表单栅格：左侧固定标签宽度，右侧自适应。
   * 中日文标签短，130px 够用；英文、韩文、越南文的标签长得多，放宽到 200px，再长的允许折行，
   * 不会盖到右侧的开关上。
   */
  const FORM_LAYOUT = useDerived(() => ({
    layout: 'horizontal' as const,
    labelWrap: true,
    labelCol: {
      flex: `0 0 ${['zh-CN', 'zh-TW', 'ja'].includes(locale.value) ? 130 : 200}px`
    },
    wrapperCol: {
      flex: '1 1 auto'
    }
  }))

  /** 下次刷新的时间与倒计时，跟着共享时钟每 5 秒重算 */
  function nextRefreshText(at: number | null): string {
    if (!at) return t('settings.nextRefreshOff')
    const remain = at - now.value
    // 到期后到期时间会被立刻往后推，这里还没推说明本轮正在执行或在等手动任务让路
    if (remain <= 0) return t('settings.nextRefreshRunning')
    const minutes = Math.floor(remain / 60_000)
    const seconds = Math.floor((remain % 60_000) / 1000)
    const countdown = minutes
      ? t('settings.countdownMinutes', {
          minutes,
          seconds
        })
      : t('settings.countdownSeconds', {
          seconds
        })
    return t('settings.nextRefreshAt', {
      time: formatCheckedAt(at, now.value),
      countdown
    })
  }
  const nextKeyRefreshText = useDerived(() => nextRefreshText(accountsStore.nextKeyRefreshAt))
  const nextUsageRefreshText = useDerived(() => nextRefreshText(accountsStore.nextUsageRefreshAt))
  const nextApiKeyUsageRefreshText = useDerived(() => nextRefreshText(keysStore.nextUsageRefreshAt))

  /**
   * 界面语言选项：语言名一律用该语言自己的写法（English、日本語……），切错了也认得出来；
   * 「跟随系统」后面带上系统语言实际对应的那一种。
   */
  const languageOptions = useDerived<
    {
      value: LanguageSetting
      label: string
    }[]
  >(() => {
    const system = languageMeta(settingsStore.appInfo?.systemLanguage ?? SYSTEM_FALLBACK_LANGUAGE)
    return [
      {
        value: 'system',
        label: t('settings.languageSystem', {
          name: system.nativeName
        })
      },
      ...LANGUAGES.map((item) => ({
        value: item.code,
        label: item.nativeName
      }))
    ]
  })
  const themeModeOptions = useDerived<
    {
      value: ThemeMode
      label: string
    }[]
  >(() => [
    {
      value: 'auto',
      label: t('settings.themeAuto')
    },
    {
      value: 'light',
      label: t('settings.themeLight')
    },
    {
      value: 'dark',
      label: t('settings.themeDark')
    }
  ])
  const layoutModeOptions = useDerived<
    {
      value: LayoutMode
      label: string
    }[]
  >(() => [
    {
      value: 'side',
      label: t('settings.layoutSide')
    },
    {
      value: 'top',
      label: t('settings.layoutTop')
    }
  ])

  /** 主题色预设 */
  const colorOptions = useDerived<
    {
      value: string
      label: string
    }[]
  >(() => [
    {
      value: '#7c3aed',
      label: t('settings.colorViolet')
    },
    {
      value: '#1677ff',
      label: t('settings.colorSkyBlue')
    },
    {
      value: '#13c2c2',
      label: t('settings.colorCyan')
    },
    {
      value: '#52c41a',
      label: t('settings.colorEmerald')
    },
    {
      value: '#fa8c16',
      label: t('settings.colorAmber')
    },
    {
      value: '#eb2f96',
      label: t('settings.colorSakura')
    },
    {
      value: '#f5222d',
      label: t('settings.colorVermilion')
    }
  ])
  const closeActionOptions = useDerived<
    {
      value: AppSettings['closeAction']
      label: string
    }[]
  >(() => [
    {
      value: 'ask',
      label: t('settings.closeAsk')
    },
    {
      value: 'minimize',
      label: t('settings.closeMinimize')
    },
    {
      value: 'quit',
      label: t('settings.closeQuit')
    }
  ])
  const portalLocale = useDerived(() => settings.value.portalLocale ?? DEFAULT_SETTINGS.portalLocale)

  /** 预设与主进程共用同一份，末尾追加「自定义」入口 */
  const localeSelectOptions = useDerived(() => [
    ...PORTAL_LOCALE_PRESETS.map((item) => ({
      value: item.value,
      label: item.label
    })),
    {
      value: PORTAL_LOCALE_CUSTOM,
      label: t('settings.browserLocaleCustom')
    }
  ])

  /**
   * 是否处于自定义模式。
   * 初值看当前取值是否落在预设里：手输过 zh-Hant-HK 这类值时，重新进设置页要保持自定义态。
   */
  const localeCustomMode = useCell(() => !isPresetPortalLocale(portalLocale.value))

  /** 自定义输入走本地草稿，回车或点保存才提交，避免每敲一个字母写一次设置 */
  const localeDraft = useCell(portalLocale.value)
  useChange(settingsStore.settings.portalLocale, (value) => {
    if (value !== localeDraft.value) localeDraft.value = value
    // 外部设置变化时同步预设与自定义模式。
    if (!isPresetPortalLocale(value)) localeCustomMode.value = true
  })

  /** 自定义模式下下拉固定停在「自定义」，否则跟随当前预设 */
  const localeSelectValue = useDerived(() => (localeCustomMode.value ? PORTAL_LOCALE_CUSTOM : portalLocale.value))

  /** 支持按地区名或语言标签搜索，输入 ru 或「俄」都能筛到 */
  function filterLocaleOption(
    input: string,
    option?: {
      value: string
      label: string
    }
  ): boolean {
    const keyword = input.trim().toLowerCase()
    if (!keyword) return true
    if (!option) return false
    return option.value.toLowerCase().includes(keyword) || option.label.toLowerCase().includes(keyword)
  }
  function onLocaleSelect(value: string): void {
    if (value === PORTAL_LOCALE_CUSTOM) {
      // 切换模式保留生效值，填写完整后再提交地区。
      localeCustomMode.value = true
      localeDraft.value = portalLocale.value
      return
    }
    localeCustomMode.value = false
    update({
      portalLocale: value
    })
  }

  /** 提交前规范化：与主进程同一套实现，避免界面显示的和实际生效的不一致 */
  function savePortalLocale(): void {
    const normalized = normalizePortalLocale(localeDraft.value)
    localeDraft.value = normalized
    // 填的正好是预设值时收起输入框，回到下拉直选的状态
    if (isPresetPortalLocale(normalized)) localeCustomMode.value = false
    if (normalized !== portalLocale.value)
      update({
        portalLocale: normalized
      })
  }

  /** 设置缺失时回落到默认的「最小化到托盘」，避免下拉显示空白 */
  const closeAction = useDerived(() => settings.value.closeAction ?? DEFAULT_SETTINGS.closeAction)
  function update(patch: Parameters<typeof settingsStore.update>[0]): void {
    void settingsStore.update(patch)
  }

  function readIntSetting(source: AppSettings, key: IntSettingKey): number {
    return Number.isFinite(source[key]) ? source[key] : DEFAULT_SETTINGS[key]
  }
  const intDraft = useCell(() => {
    const draft = {} as Record<IntSettingKey, number | null>
    for (const key of INT_KEYS) draft[key] = readIntSetting(settings.value, key)
    return draft
  })

  // 只同步设置快照中发生变化的字段，保留其他输入框正在编辑的草稿。
  useChange(settings.value, (current, previous) => {
    for (const key of INT_KEYS) {
      if (current[key] !== previous?.[key] && intDraft.value[key] !== null) {
        intDraft.value[key] = readIntSetting(current, key)
      }
    }
  })

  /** 输入过程中只记草稿，不写设置 */
  function onIntChange(key: IntSettingKey, value: number | null): void {
    intDraft.value[key] = Number.isFinite(value) ? value : null
  }

  function onIntBlur(key: IntSettingKey): void {
    // InputNumber 在失焦事件冒泡时校正越界值，等最终的 onChange 更新草稿再保存。
    queueMicrotask(() => {
      const { min, max } = INT_RANGE[key]
      const raw = intDraft.value[key]
      const next = raw === null ? min : Math.max(min, Math.min(max, Math.round(raw)))
      intDraft.value[key] = next
      if (settings.value[key] !== next) update({ [key]: next })
    })
  }
  const taskLogOpen = useCell(false)
  const keyTaskLogOpen = useCell(false)
  function openPath(target: 'store' | 'backup'): void {
    void window.api.showPath(target)
  }

  /** 备份范围说明，和主进程 dataBackup 里实际打包的内容一致 */
  const backupScope = useDerived(() => t('settings.backupScope'))

  // 备份计划

  const cycle = useDerived(() => normalizeBackupCycle(settings.value.backupCycle))
  const cycleOptions = useDerived(() =>
    BACKUP_CYCLE_OPTIONS.map((item) => ({
      value: item.value,
      label: item.label
    }))
  )
  const weekdayOptions = useDerived(() =>
    WEEKDAY_LABELS.map((label, value) => ({
      value,
      label
    }))
  )
  const monthDayOptions = useDerived(() =>
    Array.from(
      {
        length: 31
      },
      (_, i) => ({
        value: i + 1,
        label: t('settings.monthDay', {
          day: i + 1
        })
      })
    )
  )

  /** 每种周期需要填哪几项，和图示一致：选了类型后右侧只出现相关的输入框 */
  const cycleFields = useDerived(() => {
    const t = cycle.value.type
    return {
      n: t === 'nDays' || t === 'nHours' || t === 'nMinutes',
      weekday: t === 'week',
      day: t === 'month',
      hour: t === 'day' || t === 'nDays' || t === 'week' || t === 'month',
      minute: t !== 'nMinutes'
    }
  })
  const nUnit = useDerived(
    () =>
      ({
        nDays: t('common.days'),
        nHours: t('common.hours'),
        nMinutes: t('common.minutes')
      })[cycle.value.type as 'nDays'] ?? ''
  )
  const nMin = useDerived(() => (cycle.value.type === 'nMinutes' ? BACKUP_MIN_INTERVAL_MINUTES : 1))
  function updateCycle(patch: Partial<BackupCycle>): void {
    update({
      backupCycle: normalizeBackupCycle({
        ...cycle.value,
        ...patch
      })
    })
  }

  /** 换周期类型时把 N 夹进新类型的范围：从 N 小时的 2 换到 N 分钟，2 分钟低于下限 */
  function changeCycleType(type: BackupCycle['type']): void {
    updateCycle({
      type,
      n: type === 'nMinutes' ? Math.max(cycle.value.n, 30) : cycle.value.n
    })
  }
  const backupState = useCell<BackupScheduleStatus | null>(null)
  const backingUp = useCell(false)
  useEffect(
    () =>
      window.api.onBackupStatus((status) => {
        backupState.value = status
      }),
    [backupState]
  )

  // 更改备份计划时读取状态，忽略已失效的返回值。
  useTaskEffect(() => {
    let active = true
    void window.api.getBackupStatus().then((res) => {
      if (active && res.success && res.data) backupState.value = res.data
    })
    return () => { active = false }
  }, [backupState, settings.value.backupEnabled, JSON.stringify(settings.value.backupCycle)])
  const backupNextText = useDerived(() => {
    const next = backupState.value?.nextAt
    if (!settings.value.backupEnabled || !next) return t('common.disabled')
    return formatCheckedAt(next, now.value)
  })
  const backupLastText = useDerived(() => {
    const s = backupState.value
    if (!s?.lastAt) return t('settings.backupNever')
    const time = formatCheckedAt(s.lastAt, now.value)
    return s.lastError
      ? t('settings.backupLastFailed', {
          time
        })
      : time
  })
  async function backupNow(): Promise<void> {
    backingUp.value = true
    try {
      const res = await window.api.runBackupNow()
      if (!res.success) return void message.error(res.error || t('settings.backupFailed'))
      backupState.value = res.data ?? backupState.value
      if (res.data?.lastError)
        message.error(
          t('settings.backupFailedReason', {
            error: res.data.lastError
          })
        )
      else message.success(t('settings.backupDone'))
    } finally {
      backingUp.value = false
    }
  }
  const exporting = useCell(false)
  const importing = useCell(false)
  const resetting = useCell(false)

  /** 导出数据：保存后主进程会在文件管理器里选中该文件 */
  async function exportAll(): Promise<void> {
    exporting.value = true
    try {
      const res = await window.api.exportAllData()
      if (!res.success) return void message.error(res.error || t('settings.exportFailed'))
      if (res.data?.saved) message.success(t('settings.exported'))
    } finally {
      exporting.value = false
    }
  }

  function formatBackupTime(at: number): string {
    return new Date(at).toLocaleString('zh-CN', {
      hour12: false
    })
  }

  /** 先选文件、看摘要，确认后再整体替换；替换完成后应用会自行重启 */
  async function importAll(): Promise<void> {
    importing.value = true
    let summary: DataBackupSummary | null | undefined
    try {
      const res = await window.api.pickImportData()
      if (!res.success) return void message.error(res.error || t('settings.readBackupFailed'))
      summary = res.data
    } finally {
      importing.value = false
    }
    if (!summary) return
    const parts: string[] = []
    if (summary.accounts !== null)
      parts.push(
        t('settings.importAccounts', {
          count: summary.accounts
        })
      )
    if (summary.apiKeys !== null)
      parts.push(
        t('settings.importApiKeys', {
          count: summary.apiKeys
        })
      )
    if (summary.proxyKeys !== null)
      parts.push(
        t('settings.importProxyKeys', {
          count: summary.proxyKeys
        })
      )
    if (summary.usageHistory) parts.push(t('settings.importUsageHistory'))
    const exportedAt = summary.exportedAt ? formatBackupTime(summary.exportedAt) : t('common.unknown')
    const lines = [
      summary.appVersion
        ? t('settings.importExportedAtVersion', {
            time: exportedAt,
            version: summary.appVersion
          })
        : t('settings.importExportedAt', {
            time: exportedAt
          }),
      t('settings.importIncludes', {
        items: parts.join(t('settings.listSeparator')) || t('settings.importNothing')
      }),
      t('settings.importReplaceNote')
    ]
    if (summary.newerSchema) {
      lines.push(t('settings.importNewerSchema'))
    }
    confirmDanger({
      title: t('settings.importData'),
      content: createElement(
        'div',
        lines.map((line) =>
          createElement(
            'p',
            {
              style: CONFIRM_LINE
            },
            line
          )
        )
      ),
      okText: t('settings.importOk'),
      okButtonProps: {
        type: 'primary',
        danger: true
      },
      onOk: async () => {
        const res = await window.api.applyImportData()
        // 成功时应用已经重启，走不到这里；能拿到结果就是失败了
        if (!res.success) message.error(res.error || t('settings.importFailed'))
      }
    })
  }

  /*
   * 外部配置（机器码、Kiro IDE 端点、自动同意 AI 操作、桌面 agent）由主进程在初始化时自动还原，
   * 确认框里不逐条列出，只说清楚会删掉什么。
   */
  function resetAll(): void {
    confirmDanger({
      title: t('settings.resetData'),
      content: createElement('div', [
        createElement(
          'p',
          {
            style: CONFIRM_LINE
          },
          t('settings.resetContent')
        ),
        createElement(
          'p',
          {
            style: CONFIRM_LINE
          },
          t('settings.resetIrreversible')
        )
      ]),
      okText: t('settings.resetOk'),
      okButtonProps: {
        type: 'primary',
        danger: true
      },
      onOk: async () => {
        resetting.value = true
        const res = await window.api.resetAllData()
        resetting.value = false
        if (!res.success) message.error(res.error || t('settings.resetFailed'))
      }
    })
  }
  return (
    <div className="settings-view">
      <Card size="small" title={t('settings.appearanceTitle')} style={{ marginBottom: '16px' }}>
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.language')}>
            <Select
              value={settings.value.language}
              options={languageOptions.value}
              style={{ width: '240px' }}
              onChange={(value) =>
                update({
                  language: value as LanguageSetting
                })
              }
            />
            <div className="choice-hint">{t('settings.languageHint')}</div>
          </Form.Item>
          <Form.Item label={t('settings.themeMode')}>
            <div role="radiogroup" aria-label={t('settings.themeMode')} className="choice-group">
              {themeModeOptions.value.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={settings.value.themeMode === opt.value}
                  className={clsx('choice-card', {
                    selected: settings.value.themeMode === opt.value
                  })}
                  onClick={() => {
                    update({
                      themeMode: opt.value
                    })
                  }}
                >
                  <ThemeModeIcon mode={opt.value} />
                  <span className="choice-label">{opt.label}</span>
                </button>
              ))}
            </div>
            <div className="choice-hint">{t('settings.themeModeHint')}</div>
          </Form.Item>
          <Form.Item label={t('settings.primaryColor')}>
            <div role="radiogroup" aria-label={t('settings.primaryColor')} className="choice-group">
              {colorOptions.value.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={settings.value.primaryColor === opt.value}
                  className={clsx('choice-card', {
                    selected: settings.value.primaryColor === opt.value
                  })}
                  onClick={() => {
                    update({
                      primaryColor: opt.value
                    })
                  }}
                >
                  <span
                    className="swatch"
                    style={{
                      background: opt.value
                    }}
                  />
                  <span className="choice-label">{opt.label}</span>
                </button>
              ))}
            </div>
            <div className="choice-hint">{t('settings.primaryColorHint')}</div>
          </Form.Item>
          <Form.Item label={t('settings.layoutMode')}>
            <div role="radiogroup" aria-label={t('settings.layoutMode')} className="choice-group">
              {layoutModeOptions.value.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={settings.value.layoutMode === opt.value}
                  className={clsx('choice-card', {
                    selected: settings.value.layoutMode === opt.value
                  })}
                  onClick={() => {
                    update({
                      layoutMode: opt.value
                    })
                  }}
                >
                  <LayoutModeIcon mode={opt.value} />
                  <span className="choice-label">{opt.label}</span>
                </button>
              ))}
            </div>
            <div className="choice-hint">{t('settings.layoutModeHint')}</div>
          </Form.Item>
          <AppearanceChoices
            field="fontMode"
            title={t('settings.fontMode')}
            modes={FONT_MODES}
            selected={settings.value.fontMode}
            label={(mode) => t(FONT_LABELS[mode])}
            preview={(mode) => <span className="font-sample" style={{ fontFamily: uiFonts[mode] }}>Aa</span>}
            onChange={(fontMode) => update({ fontMode })}
          />
          <AppearanceChoices
            field="radiusMode"
            title={t('settings.radiusMode')}
            modes={RADIUS_MODES}
            selected={settings.value.radiusMode}
            label={(mode) => mode === 'auto' ? t('settings.themeAuto') : mode}
            preview={(mode) => <span className="radius-sample" style={{ borderTopLeftRadius: radiusPixels(mode) }} />}
            onChange={(radiusMode) => update({ radiusMode })}
          />
          <Form.Item label={t('settings.componentSize')}>
            <Radio.Group
              value={settings.value.componentSize}
              onChange={(e) =>
                update({
                  componentSize: e.target.value
                })
              }
            >
              <Radio value="default">{t('settings.sizeDefault')}</Radio>
              <Radio value="large">{t('settings.sizeLarge')}</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item label={t('settings.privacyMode')} className="field-inline">
            <SettingSwitch field="privacyMode" />
            <span className="muted">{t('settings.privacyModeHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.usagePrecision')}>
            <SettingSwitch field="usagePrecision" />
          </Form.Item>
        </Form>
      </Card>
      <Card
        size="small"
        title={t('settings.accountRefreshTitle')}
        extra={
          <Button
            type="link"
            size="small"
            icon={<ProfileOutlined />}
            onClick={() => {
              taskLogOpen.value = true
            }}
          >
            {t('settings.taskManager')}
          </Button>
        }
        style={{ marginBottom: '16px' }}
      >
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.autoRefreshKey')} className="field-inline">
            <SettingSwitch field="autoRefresh" />
            <span className="muted">{t('settings.autoRefreshKeyHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.proactiveRenewal')} className="field-inline">
            <SettingSwitch field="proactiveRenewalEnabled" />
            <span className="muted">{t('settings.proactiveRenewalHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.autoRefreshUsage')} className="field-inline">
            <SettingSwitch field="autoRefreshUsage" />
            <span className="muted">{t('settings.autoRefreshUsageHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.skipExhausted')} className="field-inline">
            <span className="switch-pair">
              <label className="switch-item">
                <SettingSwitch field="skipExhaustedAccountKey" /> {t('settings.refreshKeyLabel')}
              </label>
              <label className="switch-item">
                <SettingSwitch field="skipExhaustedAccountUsage" /> {t('settings.skipExhaustedCredits')}
              </label>
            </span>
            <span className="muted">{t('settings.skipExhaustedHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.autoRefreshTrashed')} className="field-inline">
            <span className="switch-pair">
              <label className="switch-item">
                <SettingSwitch field="autoRefreshTrashedAccountKey" /> {t('settings.refreshKeyLabel')}
              </label>
              <label className="switch-item">
                <SettingSwitch field="autoRefreshTrashedAccountUsage" /> {t('settings.creditUsageLabel')}
              </label>
            </span>
            <span className="muted">{t('settings.autoRefreshTrashedHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.usageApi')}>
            <Radio.Group
              value={settings.value.usageApiType}
              onChange={(e) =>
                update({
                  usageApiType: e.target.value
                })
              }
            >
              <Radio value="rest">{t('settings.usageApiRestRecommended')}</Radio>
              <Radio value="cbor">{t('settings.usageApiCbor')}</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item label={t('settings.keyRefreshInterval')} className="field-inline">
            <NumberField
              value={intDraft.value.keyRefreshInterval}
              min={1}
              max={600}
              step={5}
              after={t('common.minutes')}
              disabled={!settings.value.autoRefresh}
              precision={0}
              style={{ width: '180px' }}
              onChange={(v) => onIntChange('keyRefreshInterval', v)}
              onBlur={() => {
                onIntBlur('keyRefreshInterval')
              }}
            />
            <span className="muted">
              {t('settings.keyRefreshIntervalHint')}{' '}
              <span className="next-refresh">{nextKeyRefreshText.value}</span>
            </span>
          </Form.Item>
          <Form.Item label={t('settings.usageRefreshInterval')} className="field-inline">
            <NumberField
              value={intDraft.value.usageRefreshInterval}
              min={1}
              max={600}
              step={5}
              after={t('common.minutes')}
              disabled={!settings.value.autoRefreshUsage}
              precision={0}
              style={{ width: '180px' }}
              onChange={(v) => onIntChange('usageRefreshInterval', v)}
              onBlur={() => {
                onIntBlur('usageRefreshInterval')
              }}
            />
            <span className="muted">
              {t('settings.usageRefreshIntervalHint')}{' '}
              <span className="next-refresh">{nextUsageRefreshText.value}</span>
            </span>
          </Form.Item>
          <Form.Item label={t('settings.concurrency')} className="field-inline">
            <InputNumber
              value={intDraft.value.concurrency}
              min={1}
              max={20}
              precision={0}
              style={{ width: '180px' }}
              onChange={(v) => onIntChange('concurrency', v)}
              onBlur={() => {
                onIntBlur('concurrency')
              }}
            />
            <span className="muted">{t('settings.concurrencyHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.throttle')} className="field-inline">
            <I18nT
              keypath="settings.throttleRule"
              components={{
                count: (
                  <NumberField
                    value={intDraft.value.refreshThrottleEvery}
                    min={1}
                    max={10000}
                    precision={0}
                    after={t('settings.throttleCountUnit')}
                    style={{ width: '130px' }}
                    onChange={(v) => onIntChange('refreshThrottleEvery', v)}
                    onBlur={() => {
                      onIntBlur('refreshThrottleEvery')
                    }}
                  />
                ),
                wait: (
                  <NumberField
                    value={intDraft.value.refreshThrottleWaitSeconds}
                    min={0}
                    max={3600}
                    precision={0}
                    after={t('common.seconds')}
                    style={{ width: '130px' }}
                    onChange={(v) => onIntChange('refreshThrottleWaitSeconds', v)}
                    onBlur={() => {
                      onIntBlur('refreshThrottleWaitSeconds')
                    }}
                  />
                )
              }}
              className="throttle-fields"
            />
            <span className="muted">{t('settings.throttleHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.confirmBeforeDelete')}>
            <SettingSwitch field="confirmBeforeDelete" />
          </Form.Item>
        </Form>
        <ul className="tips">
          <li>{t('settings.accountTipScope')}</li>
          <li>{t('settings.accountTipSkipExhausted')}</li>
          <li>{t('settings.accountTipIdeAccount')}</li>
          <li>{t('settings.accountTipLanes')}</li>
          <li>{t('settings.accountTipManyAccounts')}</li>
          <li>{t('settings.accountTipStartup')}</li>
          <li>{t('settings.accountTipOverlap')}</li>
          <li>{t('settings.accountTipThrottle')}</li>
          <li>{t('settings.accountTipMissedRounds')}</li>
          <li>{t('settings.accountTipProactiveRenewal')}</li>
        </ul>
      </Card>
      <Card
        size="small"
        title={t('settings.apiKeyRefreshTitle')}
        extra={
          <Button
            type="link"
            size="small"
            icon={<ProfileOutlined />}
            onClick={() => {
              keyTaskLogOpen.value = true
            }}
          >
            {t('settings.taskManager')}
          </Button>
        }
        style={{ marginBottom: '16px' }}
      >
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.autoRefreshUsage')} className="field-inline">
            <SettingSwitch field="autoRefreshApiKeyUsage" />
            <span className="muted">{t('settings.apiKeyAutoRefreshUsageHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.skipExhausted')} className="field-inline">
            <SettingSwitch field="skipExhaustedKeyUsage" />
            <span className="muted">{t('settings.apiKeySkipExhaustedHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.autoRefreshTrashed')} className="field-inline">
            <label className="switch-item">
              <SettingSwitch field="autoRefreshTrashedKeyUsage" /> {t('settings.creditUsageLabel')}
            </label>
            <span className="muted">{t('settings.autoRefreshTrashedHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.usageApi')}>
            <Radio.Group
              value={settings.value.keyUsageApiType}
              onChange={(e) =>
                update({
                  keyUsageApiType: e.target.value
                })
              }
            >
              <Radio value="management">{t('settings.usageApiManagementRecommended')}</Radio>
              <Radio value="rest">{t('settings.usageApiRest')}</Radio>
              <Radio value="cbor">{t('settings.usageApiCbor')}</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item label={t('settings.usageRefreshInterval')} className="field-inline">
            <NumberField
              value={intDraft.value.apiKeyUsageRefreshInterval}
              min={1}
              max={600}
              step={5}
              after={t('common.minutes')}
              disabled={!settings.value.autoRefreshApiKeyUsage}
              precision={0}
              style={{ width: '180px' }}
              onChange={(v) => onIntChange('apiKeyUsageRefreshInterval', v)}
              onBlur={() => {
                onIntBlur('apiKeyUsageRefreshInterval')
              }}
            />
            <span className="muted">
              {t('settings.apiKeyUsageRefreshIntervalHint')}{' '}
              <span className="next-refresh">{nextApiKeyUsageRefreshText.value}</span>
            </span>
          </Form.Item>
          <Form.Item label={t('settings.concurrency')} className="field-inline">
            <InputNumber
              value={intDraft.value.apiKeyRefreshConcurrency}
              min={1}
              max={20}
              precision={0}
              style={{ width: '180px' }}
              onChange={(v) => onIntChange('apiKeyRefreshConcurrency', v)}
              onBlur={() => {
                onIntBlur('apiKeyRefreshConcurrency')
              }}
            />
            <span className="muted">{t('settings.apiKeyConcurrencyHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.throttle')} className="field-inline">
            <I18nT
              keypath="settings.throttleRule"
              components={{
                count: (
                  <NumberField
                    value={intDraft.value.apiKeyThrottleEvery}
                    min={1}
                    max={10000}
                    precision={0}
                    after={t('settings.throttleCountUnit')}
                    style={{ width: '130px' }}
                    onChange={(v) => onIntChange('apiKeyThrottleEvery', v)}
                    onBlur={() => {
                      onIntBlur('apiKeyThrottleEvery')
                    }}
                  />
                ),
                wait: (
                  <NumberField
                    value={intDraft.value.apiKeyThrottleWaitSeconds}
                    min={0}
                    max={3600}
                    precision={0}
                    after={t('common.seconds')}
                    style={{ width: '130px' }}
                    onChange={(v) => onIntChange('apiKeyThrottleWaitSeconds', v)}
                    onBlur={() => {
                      onIntBlur('apiKeyThrottleWaitSeconds')
                    }}
                  />
                )
              }}
              className="throttle-fields"
            />
            <span className="muted">{t('settings.throttleHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.confirmBeforeDelete')} className="field-inline">
            <SettingSwitch field="confirmBeforeDeleteApiKey" />
            <span className="muted">{t('settings.apiKeyConfirmBeforeDeleteHint')}</span>
          </Form.Item>
        </Form>
        <ul className="tips">
          <li>{t('settings.apiKeyTipStartup')}</li>
          <li>{t('settings.apiKeyTipOrder')}</li>
          <li>{t('settings.apiKeyTipUsageApi')}</li>
          <li>{t('settings.apiKeyTipSkipExhausted')}</li>
          <li>{t('settings.apiKeyTipThrottle')}</li>
          <li>{t('settings.apiKeyTipMissedRounds')}</li>
          <li>{t('settings.apiKeyTipFailure')}</li>
        </ul>
      </Card>
      <Card size="small" title={t('settings.proxyTitle')} style={{ marginBottom: '16px' }}>
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.proxyEnabled')}>
            <SettingSwitch field="proxyEnabled" />
          </Form.Item>
          <Form.Item label={t('settings.proxyUrl')}>
            <ProxyAddressField />
          </Form.Item>
        </Form>
        <ul className="tips">
          <li>{t('settings.proxyTipFormat')}</li>
          <li>{t('settings.proxyTipProxied')}</li>
          <li>{t('settings.proxyTipDirect')}</li>
          <li>{t('settings.proxyTipFallback')}</li>
          <li>{t('settings.proxyTipSocks')}</li>
          <li>{t('settings.proxyTipApply')}</li>
        </ul>
      </Card>
      <Card size="small" title={t('settings.cloudTitle')} style={{ marginBottom: '16px' }}>
        <Form {...FORM_LAYOUT.value}>
          <CloudSettings />
        </Form>
        <ul className="tips">
          <I18nT
            tag="li"
            keypath="settings.cloudPurpose"
            components={{
              guide: (
                <a
                  href={CLOUD_GUIDE_URL}
                  className="tips-link"
                  onClick={(event) => {
                    event.preventDefault()
                    void window.api.openExternal(CLOUD_GUIDE_URL)
                  }}
                >
                  {t('settings.cloudGuide')}
                </a>
              )
            }}
          />
          <li>{t('settings.cloudHint')}</li>
          <li>{t('settings.cloudReconfirm')}</li>
          <li>{t('settings.cloudPrivacy')}</li>
        </ul>
      </Card>
      <Card size="small" title={t('settings.browserTitle')} style={{ marginBottom: '16px' }}>
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.browserLocale')} className="field-inline">
            <Select
              value={localeSelectValue.value}
              options={localeSelectOptions.value}
              showSearch={{ filterOption: filterLocaleOption }}
              getPopupContainer={bodyPopupContainer}
              style={{ width: '260px' }}
              onChange={(v) => onLocaleSelect(String(v))}
            />
            <span className="muted">{t('settings.browserLocaleApplyHint')}</span>
          </Form.Item>
          {localeCustomMode.value ? (
            <Form.Item label={t('settings.customLocaleTag')} className="field-inline">
              <Space.Compact>
                <Input
                  value={localeDraft.value}
                  placeholder={t('settings.customLocalePlaceholder')}
                  style={{ width: '180px' }}
                  onPressEnter={savePortalLocale}
                  onChange={(event) => {
                    localeDraft.value = event.target.value
                  }}
                />
                <Button type="primary" onClick={() => savePortalLocale()}>
                  {t('common.save')}
                </Button>
              </Space.Compact>
              <span className="muted">
                {t('settings.customLocaleCurrent', {
                  locale: portalLocale.value
                })}
              </span>
            </Form.Item>
          ) : null}
          <BrowserTimeZoneField />
        </Form>
        <ul className="tips">
          <li>{t('settings.browserTipScope')}</li>
          <li>{t('settings.browserTipSearch')}</li>
          <li>{t('settings.browserTipApply')}</li>
          <li>{t('settings.browserZoneTip')}</li>
          <li>{t('settings.browserTipIndependent')}</li>
        </ul>
      </Card>
      <Card size="small" title={t('settings.importTitle')} style={{ marginBottom: '16px' }}>
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.importConcurrency')} className="field-inline">
            <InputNumber
              value={intDraft.value.importConcurrency}
              min={1}
              max={100}
              step={5}
              precision={0}
              style={{ width: '180px' }}
              onChange={(v) => onIntChange('importConcurrency', v)}
              onBlur={() => {
                onIntBlur('importConcurrency')
              }}
            />
            <span className="muted">{t('settings.importConcurrencyHint')}</span>
          </Form.Item>
        </Form>
        <ul className="tips">
          <li>{t('settings.importTipRange')}</li>
          <li>{t('settings.importTipBatches')}</li>
          <li>{t('settings.importTipIndependent')}</li>
        </ul>
      </Card>
      <Card size="small" title={t('settings.trayTitle')} style={{ marginBottom: '16px' }}>
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.trayEnabled')} className="field-inline">
            <SettingSwitch field="trayEnabled" />
            <span className="muted">{t('settings.trayEnabledHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.closeAction')} className="field-inline">
            <Select
              value={closeAction.value}
              options={closeActionOptions.value}
              disabled={settings.value.trayEnabled === false}
              getPopupContainer={bodyPopupContainer}
              style={{ width: '180px' }}
              onChange={(v) =>
                update({
                  closeAction: v as AppSettings['closeAction']
                })
              }
            />
            <span className="muted">{t('settings.closeActionHint')}</span>
          </Form.Item>
        </Form>
        <ul className="tips">
          <li>{t('settings.trayTipClick')}</li>
          <li>{t('settings.trayTipRightClick')}</li>
          <li>{t('settings.trayTipMenu')}</li>
        </ul>
      </Card>
      <Card size="small" title={t('settings.dataTitle')} style={{ marginBottom: '16px' }}>
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.dataDir')}>
            {settingsStore.appInfo?.dataDir ? (
              <PathMenu
                path={settingsStore.appInfo.dataDir}
                onReveal={() => {
                  openPath('store')
                }}
              />
            ) : (
              <span className="muted">-</span>
            )}
          </Form.Item>
          <Form.Item label={t('settings.importExport')}>
            <Space wrap>
              <Button loading={exporting.value} icon={<UploadOutlined />} onClick={() => exportAll()}>
                {t('settings.exportData')}
              </Button>
              <Button loading={importing.value} icon={<DownloadOutlined />} onClick={() => importAll()}>
                {t('settings.importData')}
              </Button>
              <Button danger loading={resetting.value} icon={<ReloadOutlined />} onClick={() => resetAll()}>
                {t('settings.resetData')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
        <ul className="tips">
          <li>
            {t('settings.dataTipExportScope', {
              scope: backupScope.value
            })}
          </li>
          <li>{t('settings.dataTipPlaintext')}</li>
          <li>{t('settings.dataTipImport')}</li>
          <li>{t('settings.dataTipReset')}</li>
        </ul>
      </Card>
      <Card size="small" title={t('settings.backupTitle')}>
        <Form {...FORM_LAYOUT.value}>
          <Form.Item label={t('settings.backupTitle')} className="field-inline">
            <SettingSwitch field="backupEnabled" />
            <span className="muted">{t('settings.backupEnabledHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.backupCycle')}>
            <div className="cycle-row">
              <Select
                value={cycle.value.type}
                options={cycleOptions.value}
                disabled={!settings.value.backupEnabled}
                getPopupContainer={bodyPopupContainer}
                style={{ width: '120px' }}
                onChange={(v) => changeCycleType(v as BackupCycle['type'])}
              />
              {cycleFields.value.n ? (
                <NumberField
                  value={cycle.value.n}
                  min={nMin.value}
                  precision={0}
                  after={nUnit.value}
                  disabled={!settings.value.backupEnabled}
                  style={{ width: '150px' }}
                  onChange={(v) =>
                    updateCycle({
                      n: Number(v) || nMin.value
                    })
                  }
                />
              ) : null}
              {cycleFields.value.weekday ? (
                <Select
                  value={cycle.value.weekday}
                  options={weekdayOptions.value}
                  disabled={!settings.value.backupEnabled}
                  getPopupContainer={bodyPopupContainer}
                  style={{ width: '100px' }}
                  onChange={(v) =>
                    updateCycle({
                      weekday: Number(v)
                    })
                  }
                />
              ) : null}
              {cycleFields.value.day ? (
                <Select
                  value={cycle.value.day}
                  options={monthDayOptions.value}
                  disabled={!settings.value.backupEnabled}
                  getPopupContainer={bodyPopupContainer}
                  style={{ width: '100px' }}
                  onChange={(v) =>
                    updateCycle({
                      day: Number(v)
                    })
                  }
                />
              ) : null}
              {cycleFields.value.hour ? (
                <NumberField
                  value={cycle.value.hour}
                  min={0}
                  max={23}
                  precision={0}
                  after={t('settings.backupHourUnit')}
                  disabled={!settings.value.backupEnabled}
                  style={{ width: '130px' }}
                  onChange={(v) =>
                    updateCycle({
                      hour: Number(v) || 0
                    })
                  }
                />
              ) : null}
              {cycleFields.value.minute ? (
                <NumberField
                  value={cycle.value.minute}
                  min={0}
                  max={59}
                  precision={0}
                  after={t('settings.backupMinuteUnit')}
                  disabled={!settings.value.backupEnabled}
                  style={{ width: '130px' }}
                  onChange={(v) =>
                    updateCycle({
                      minute: Number(v) || 0
                    })
                  }
                />
              ) : null}
            </div>
            <div className="choice-hint">
              {describeBackupCycle(cycle.value)}{' '}
              {settings.value.backupEnabled
                ? t('settings.backupNextRun', {
                    time: backupNextText.value
                  })
                : null}
            </div>
          </Form.Item>
          <Form.Item label={t('settings.backupKeep')} className="field-inline">
            <NumberField
              value={settings.value.backupKeep}
              min={BACKUP_KEEP_MIN}
              max={BACKUP_KEEP_MAX}
              precision={0}
              before={t('settings.backupKeepPrefix')}
              after={t('settings.backupKeepSuffix')}
              disabled={!settings.value.backupEnabled}
              style={{ width: '180px' }}
              onChange={(v) =>
                update({
                  backupKeep: normalizeBackupKeep(v)
                })
              }
            />
            <span className="muted">{t('settings.backupKeepHint')}</span>
          </Form.Item>
          <Form.Item label={t('settings.backupDir')}>
            {settingsStore.appInfo?.backupDir ? (
              <PathMenu
                path={settingsStore.appInfo.backupDir}
                onReveal={() => {
                  openPath('backup')
                }}
              />
            ) : null}
            <div className="choice-hint">
              {t('settings.backupStatus', {
                last: backupLastText.value,
                count: backupState.value?.count ?? 0
              })}{' '}
              {backupState.value?.lastError ? (
                <span className="restart-hint">
                  {t('settings.backupLastError', {
                    error: backupState.value.lastError
                  })}
                </span>
              ) : null}
            </div>
          </Form.Item>
          <Form.Item label=" " colon={false}>
            <Space wrap>
              <Button loading={backingUp.value} icon={<CloudUploadOutlined />} onClick={() => backupNow()}>
                {t('settings.backupNow')}
              </Button>
              <Button
                icon={<FolderOpenOutlined />}
                onClick={() => {
                  openPath('backup')
                }}
              >
                {t('settings.openBackupDir')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
        <ul className="tips">
          <li>{t('settings.backupTipContent')}</li>
          <li>{t('settings.backupTipMissed')}</li>
        </ul>
      </Card>
      <RefreshTaskLogModal
        open={taskLogOpen.value}
        scope="account"
        onOpenChange={(event) => {
          taskLogOpen.value = event
        }}
      />
      <RefreshTaskLogModal
        open={keyTaskLogOpen.value}
        scope="apikey"
        onOpenChange={(event) => {
          keyTaskLogOpen.value = event
        }}
      />
    </div>
  )
})

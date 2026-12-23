import { cell, derive, snapshot, singleton } from '@/state/cell'
import { reaction } from 'mobx'
import { theme } from 'antd'
import type { CloudConfirmation, CustomCloudChange } from '@shared/cloud'
import {
  DEFAULT_SETTINGS,
  type AppInfo,
  type AppSettings
} from '@shared/types'
import { resolveLanguageSetting, type LanguageCode } from '@shared/i18n'
import { locale, setLocale } from '@/i18n'
import { radiusPixels, uiFonts } from '@/utils/appearance'

// 仅关闭边框外的光晕，保留主题的悬停、聚焦和校验边框色。
const noFocusShadow = {
  activeShadow: 'none',
  errorActiveShadow: 'none',
  warningActiveShadow: 'none'
}

export const getSettingsStore = singleton(() => {
  const settings = snapshot<AppSettings>({ ...DEFAULT_SETTINGS })
  const appInfo = snapshot<AppInfo | null>(null)

  /*
   * 系统当前是不是深色。主进程把 themeSource 设成 system 时，这个媒体查询跟着系统走；
   * 只在「自动」下用得到（浅色 / 深色时主进程强制了 themeSource，查询结果也会跟着变，但不看它）。
   */
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const systemDark = cell(darkQuery.matches)
  darkQuery.addEventListener('change', (e) => (systemDark.value = e.matches))

  /** 实际生效的明暗：自动时看系统 */
  const isDark = derive(() =>
    settings.value.themeMode === 'auto' ? systemDark.value : settings.value.themeMode === 'dark'
  )

  const primaryColor = derive(() => settings.value.primaryColor)
  const fontMode = derive(() => settings.value.fontMode)
  const radiusMode = derive(() => settings.value.radiusMode)

  const themeConfig = derive(() => ({
    algorithm: isDark.value ? theme.darkAlgorithm : theme.defaultAlgorithm,
    components: {
      Input: noFocusShadow,
      InputNumber: noFocusShadow,
      DatePicker: noFocusShadow,
      Select: { controlOutlineWidth: 0 },
      Dropdown: { marginXS: 4, fontSizeSM: 14 }
    },
    token: {
      colorPrimary: primaryColor.value,
      borderRadius: radiusPixels(radiusMode.value),
      ...(fontMode.value === 'auto' ? {} : { fontFamily: uiFonts[fontMode.value] })
    }
  }))

  /**
   * 列表页工具栏（筛选 / 分组 / 排序 / 刷新 / 批量操作那一排）的控件尺寸。
   *
   * 默认尺寸下用 small；大尺寸时用标准尺寸（middle），
   * 否则它和上方的添加 / 导入 / 导出按钮差两档，看着像另一个页面的东西。
   */
  const toolbarSize = derive<'small' | 'middle'>(() =>
    settings.value.componentSize === 'large' ? 'middle' : 'small'
  )

  /**
   * Space.Compact 的尺寸。
   *
   * 它自带 size 默认 middle，并会覆盖组内控件的尺寸，不显式给的话按钮组在
   * 「大尺寸」设置下会比旁边的普通按钮矮一截 —— 这里把全局尺寸换算成它认的取值。
   */
  const compactSize = derive<'middle' | 'large'>(() =>
    settings.value.componentSize === 'large' ? 'large' : 'middle'
  )
  /**
   * 确认类弹窗（一段说明 + 取消 / 确定）的宽度。
   *
   * 默认尺寸沿用 antd 确认框的 416；大尺寸下按钮高 40、字号 16，416 宽的框里文案折成好几行，
   * 放宽到普通弹窗的 520。给页面里的 Modal 用：Modal.confirm 渲染在 App 的 ConfigProvider 之外，
   * 按钮尺寸不跟这项设置走。
   */
  const confirmWidth = derive(() => (settings.value.componentSize === 'large' ? 520 : 416))

  /** 自绘控件与 Ant Design 共用主题，自动圆角保留各控件的默认值。 */
  function applyTheme(): void {
    const root = document.documentElement
    root.classList.toggle('dark', isDark.value)
    root.style.setProperty('--kal-primary', primaryColor.value)
    root.style.setProperty('--kal-font', uiFonts[fontMode.value])
    const tokens = radiusMode.value === 'auto' ? null : theme.getDesignToken(themeConfig.value)
    root.style.setProperty('--kal-radius', tokens ? tokens.borderRadius + 'px' : '')
    root.style.setProperty('--kal-radius-sm', tokens ? tokens.borderRadiusSM + 'px' : '')
    root.style.setProperty('--kal-radius-lg', tokens ? tokens.borderRadiusLG + 'px' : '')
  }

  reaction(() => [isDark.value, primaryColor.value, fontMode.value, radiusMode.value], applyTheme)

  /** 实际生效的界面语言：跟随系统时看主进程读到的系统语言（见 AppInfo.systemLanguage） */
  const language = derive<LanguageCode>(() =>
    resolveLanguageSetting(settings.value.language, [appInfo.value?.systemLanguage])
  )

  /* 首屏按已保存的语言渲染，设置加载完成后再启用系统语言跟随。 */
  const loaded = cell(false)
  reaction(() => language.value, (lang) => {
    if (loaded.value && lang !== locale.value) void setLocale(lang)
  })

  async function load(): Promise<void> {
    const [settingsRes, infoRes] = await Promise.all([
      window.api.getSettings(),
      window.api.getAppInfo()
    ])
    // 以默认设置补齐缺失字段。
    if (settingsRes.success && settingsRes.data) {
      settings.value = { ...DEFAULT_SETTINGS, ...settingsRes.data }
    }
    if (infoRes.success && infoRes.data) appInfo.value = infoRes.data
    // 首屏在 React 挂载前应用主题，避免主题闪一下
    applyTheme()
    await setLocale(language.value)
    loaded.value = true
  }

  async function update(patch: Partial<AppSettings>): Promise<boolean> {
    const previous = settings.value
    settings.value = { ...settings.value, ...patch }
    const pending = settings.value
    try {
      const res = await window.api.saveSettings(patch)
      if (!res.success || !res.data) return false
      if (settings.value === pending) settings.value = { ...DEFAULT_SETTINGS, ...res.data }
      return true
    } finally {
      if (settings.value === pending) settings.value = previous
    }
  }

  // 开关和地址必须同时反映主进程的授权结果，确认前不乐观更新。
  function applyCloud(data: AppSettings): void {
    const { cloudUrl, cloudCustomUrls, cloudCustomModes, cloudEnabled } = data
    settings.value = { ...settings.value, cloudUrl, cloudCustomUrls, cloudCustomModes, cloudEnabled }
  }

  async function setCloudEnabled(confirmation: CloudConfirmation | null): Promise<void> {
    const res = confirmation === null
      ? await window.api.saveSettings({ cloudEnabled: false })
      : await window.api.confirmCloud(confirmation)
    if (!res.success || !res.data) throw new Error(res.error)
    applyCloud(res.data)
  }

  /** 自定义地址通过连通性校验后才替换当前地址。 */
  async function saveCloudUrl(change: CustomCloudChange): Promise<void> {
    const res = await window.api.changeCustomCloud(change)
    if (!res.success || !res.data) throw new Error(res.error)
    applyCloud(res.data)
  }

  return {
    get settings() { return settings.value },
    get appInfo() { return appInfo.value },
    get themeConfig() { return themeConfig.value },
    get isDark() { return isDark.value },
    get primaryColor() { return primaryColor.value },
    get language() { return language.value },
    get toolbarSize() { return toolbarSize.value },
    get compactSize() { return compactSize.value },
    get confirmWidth() { return confirmWidth.value },
    load,
    update,
    setCloudEnabled,
    saveCloudUrl
  }
})

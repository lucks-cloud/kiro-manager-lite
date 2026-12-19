import { acceptHMRUpdate, defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { theme } from 'ant-design-vue'
import type { CloudConfirmation, CustomCloudChange } from '@shared/cloud'
import {
  DEFAULT_SETTINGS,
  type AppInfo,
  type AppSettings
} from '@shared/types'
import { resolveLanguageSetting, type LanguageCode } from '@shared/i18n'
import { locale, setLocale } from '@/i18n'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<AppSettings>({ ...DEFAULT_SETTINGS })
  const appInfo = ref<AppInfo | null>(null)

  /*
   * 系统当前是不是深色。主进程把 themeSource 设成 system 时，这个媒体查询跟着系统走；
   * 只在「自动」下用得到（浅色 / 深色时主进程强制了 themeSource，查询结果也会跟着变，但不看它）。
   */
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const systemDark = ref(darkQuery.matches)
  darkQuery.addEventListener('change', (e) => (systemDark.value = e.matches))

  /** 实际生效的明暗：自动时看系统 */
  const isDark = computed(() =>
    settings.value.themeMode === 'auto' ? systemDark.value : settings.value.themeMode === 'dark'
  )

  const primaryColor = computed(() => settings.value.primaryColor)

  const themeConfig = computed(() => ({
    algorithm: isDark.value ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: primaryColor.value,
      borderRadius: 8
    }
  }))

  /**
   * 列表页工具栏（筛选 / 分组 / 排序 / 刷新 / 批量操作那一排）的控件尺寸。
   *
   * 默认尺寸下用 small；大尺寸时用标准尺寸（middle），
   * 否则它和上方的添加 / 导入 / 导出按钮差两档，看着像另一个页面的东西。
   */
  const toolbarSize = computed<'small' | 'middle'>(() =>
    settings.value.componentSize === 'large' ? 'middle' : 'small'
  )

  /**
   * a-space-compact 的尺寸。
   *
   * 它自带 size 默认 middle，并会覆盖组内控件的尺寸，不显式给的话按钮组在
   * 「大尺寸」设置下会比旁边的普通按钮矮一截 —— 这里把全局尺寸换算成它认的取值。
   */
  const compactSize = computed<'middle' | 'large'>(() =>
    settings.value.componentSize === 'large' ? 'large' : 'middle'
  )
  /**
   * 确认类弹窗（一段说明 + 取消 / 确定）的宽度。
   *
   * 默认尺寸沿用 antd 确认框的 416；大尺寸下按钮高 40、字号 16，416 宽的框里文案折成好几行，
   * 放宽到普通弹窗的 520。给写在模板里的 a-modal 用：Modal.confirm 渲染在 App 的 a-config-provider 之外，
   * 按钮尺寸不跟这项设置走。
   */
  const confirmWidth = computed(() => (settings.value.componentSize === 'large' ? 520 : 416))

  /** 主题色同时写入 CSS 变量，供 antd 之外的自定义样式使用 */
  function applyTheme(): void {
    const root = document.documentElement
    root.classList.toggle('dark', isDark.value)
    root.style.setProperty('--kal-primary', primaryColor.value)
  }

  watch(() => [isDark.value, primaryColor.value], applyTheme)

  /** 实际生效的界面语言：跟随系统时看主进程读到的系统语言（见 AppInfo.systemLanguage） */
  const language = computed<LanguageCode>(() =>
    resolveLanguageSetting(settings.value.language, [appInfo.value?.systemLanguage])
  )

  /*
   * 设置读回来之前 settings 是默认值（跟随系统），这时跟着切会误切一次，所以等 load 之后才跟随。
   * 首屏在挂载前调用 load，这里只负责之后的切换。
   */
  const loaded = ref(false)
  watch(language, (lang) => {
    if (loaded.value && lang !== locale.value) void setLocale(lang)
  })

  async function load(): Promise<void> {
    const [settingsRes, infoRes] = await Promise.all([
      window.api.getSettings(),
      window.api.getAppInfo()
    ])
    // 用默认值打底：主进程返回的设置可能来自旧版本，缺少新增字段
    if (settingsRes.success && settingsRes.data) {
      settings.value = { ...DEFAULT_SETTINGS, ...settingsRes.data }
    }
    if (infoRes.success && infoRes.data) appInfo.value = infoRes.data
    // watch 是异步刷新的，首屏这里同步应用一次，避免主题闪一下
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

  /** 自定义地址需等主进程完成连通性测试，成功之前保持原地址。 */
  async function saveCloudUrl(change: CustomCloudChange): Promise<void> {
    const res = await window.api.changeCustomCloud(change)
    if (!res.success || !res.data) throw new Error(res.error)
    applyCloud(res.data)
  }

  return {
    settings,
    appInfo,
    themeConfig,
    isDark,
    primaryColor,
    language,
    toolbarSize,
    compactSize,
    confirmWidth,
    load,
    update,
    setCloudEnabled,
    saveCloudUrl
  }
})

// setup 风格的 store 默认不参与 HMR，改完 store 后运行中的实例会缺少新增方法
if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useSettingsStore, import.meta.hot))
}

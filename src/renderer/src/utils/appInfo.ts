import { computed } from 'vue'
import { t } from '@/i18n'

/**
 * 应用一句话介绍：首页欢迎横幅与关于页「关于本应用」共用，改一处两边一致。
 * 用 computed 跟着界面语言变；模板里直接 {{ APP_TAGLINE }}，会自动解包。
 */
export const APP_TAGLINE = computed(() => t('app.appTagline'))

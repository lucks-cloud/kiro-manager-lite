import { derive } from '@/state/cell'
import { t } from '@/i18n'

/** 首页欢迎横幅的简短介绍，随界面语言更新。 */
export const APP_TAGLINE = derive(() => t('app.appTagline'))

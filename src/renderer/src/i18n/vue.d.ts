// 模板里的 $t 的类型：与 @/i18n 的 t 同一个函数，key 同样受类型检查
import type { t } from './index'

declare module 'vue' {
  interface ComponentCustomProperties {
    $t: typeof t
  }
}

export {}

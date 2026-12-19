// 主进程文案的类型：以 zh-CN 为源推导，其他语言照着它写，缺 key / 多 key 都会报类型错误
import type zhCN from './zh-CN'
import type { MessageKeyOf, NamespaceOf, TranslationOf } from '../../shared/i18n/core'

type MainSchema = typeof zhCN
/** 主进程 t() 接受的全部 key：'命名空间.key' */
export type MainMessageKey = MessageKeyOf<MainSchema>
/** 其他语言的单个命名空间文件用：export default { ... } satisfies MainNamespace<'app'> */
export type MainNamespace<N extends keyof MainSchema> = NamespaceOf<MainSchema, N>
/** 其他语言的 index.ts 用 */
export type MainTranslation = TranslationOf<MainSchema>

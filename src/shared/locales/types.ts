// shared 文案的类型：以 zh-CN 为源推导，其他语言照着它写，缺 key / 多 key 都会报类型错误
import type zhCN from './zh-CN'
import type { MessageKeyOf, NamespaceOf, TranslationOf } from '../i18n/core'

type SharedSchema = typeof zhCN
export type SharedMessageKey = MessageKeyOf<SharedSchema>
/** 其他语言的单个命名空间文件用：export default { ... } satisfies SharedNamespace<'shared'> */
export type SharedNamespace<N extends keyof SharedSchema> = NamespaceOf<SharedSchema, N>
export type SharedTranslation = TranslationOf<SharedSchema>

// 隐私打码的内容范围
//
// 总开关仍是 settings.privacyMode；这里决定开启后具体遮住哪些字段。
// 账号与 API Key 各自一份，用户可在列表工具栏「隐私打码」旁的设置图标里自由组合。
import { t } from './i18n'

export type AccountPrivacyField = 'email' | 'nickname' | 'note' | 'group'
export type KeyPrivacyField = 'apiKey' | 'email' | 'note' | 'group'

// label 写成 getter：每次读取都取当前语言的文案，切换语言后不用重新导入
export const ACCOUNT_PRIVACY_OPTIONS: { value: AccountPrivacyField; label: string }[] = [
  { value: 'email', get label() { return t('shared.privacyEmail') } },
  { value: 'nickname', get label() { return t('shared.privacyNickname') } },
  { value: 'note', get label() { return t('shared.privacyNote') } },
  { value: 'group', get label() { return t('shared.privacyGroup') } }
]

export const KEY_PRIVACY_OPTIONS: { value: KeyPrivacyField; label: string }[] = [
  { value: 'apiKey', label: 'API Key' },
  { value: 'email', get label() { return t('shared.privacyEmail') } },
  { value: 'note', get label() { return t('shared.privacyNote') } },
  { value: 'group', get label() { return t('shared.privacyGroup') } }
]

/** 默认范围：分组标签默认不遮；所有字段（含邮箱、API Key）都可以自由取消 */
export const DEFAULT_ACCOUNT_PRIVACY_FIELDS: AccountPrivacyField[] = ['email', 'nickname', 'note']
export const DEFAULT_KEY_PRIVACY_FIELDS: KeyPrivacyField[] = ['apiKey', 'email', 'note']

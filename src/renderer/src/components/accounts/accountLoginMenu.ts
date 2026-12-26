import {
  CodeOutlined, LoginOutlined, LogoutOutlined, TeamOutlined, ThunderboltOutlined, type CardIcon
} from '@/components/common/cardIcons'
import { t } from '@/i18n'
import type { AccountLoginAction } from '@/stores/accounts'

interface LoginEntry {
  key: AccountLoginAction
  label: string
  title?: string
  icon: CardIcon
  hidden: boolean
  danger?: boolean
}

/** 每端的登录和退出共用一个位置，隐藏项的动作键用于跟踪切换进度。 */
export function accountLoginMenu(ide: boolean, cli: boolean, crew: boolean, shared: boolean): LoginEntry[] {
  const sharedHint = shared ? t('accounts.crewLegacy') : undefined
  return [
    { key: 'switch', label: t('accounts.cardLoginIde'), icon: LoginOutlined, hidden: ide },
    { key: 'logout', label: t('accounts.cardLogoutIde'), icon: LogoutOutlined, hidden: !ide, danger: true },
    { key: 'cli-login', label: t('accounts.cardLoginCli'), icon: CodeOutlined, hidden: cli, title: sharedHint },
    { key: 'logout-cli', label: t('accounts.cardLogoutCli'), icon: CodeOutlined, hidden: !cli, danger: true, title: sharedHint },
    { key: 'crew-login', label: t('accounts.cardLoginCrew'), icon: TeamOutlined, hidden: crew || shared },
    { key: 'logout-crew', label: t('accounts.cardLogoutCrew'), icon: TeamOutlined, hidden: !crew || shared, danger: true },
    { key: 'login-all', label: t('accounts.cardLoginAll'), icon: ThunderboltOutlined, hidden: ide && cli && (crew || shared) }
  ]
}

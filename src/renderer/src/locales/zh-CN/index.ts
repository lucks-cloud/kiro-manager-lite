// 简体中文是源语言：其他语言的 key 与命名空间都由这里推导（见 ../types.ts）
import shared from '@shared/locales/zh-CN'
import common from './common'
import app from './app'
import settings from './settings'
import logs from './logs'
import proxy from './proxy'
import proxyUi from './proxyUi'
import relay from './relay'
import keys from './keys'
import keysUi from './keysUi'
import accounts from './accounts'
import accountForms from './accountForms'
import accountIo from './accountIo'
import accountTasks from './accountTasks'
import components from './components'
import tools from './tools'

export default {
  ...shared,
  common,
  app,
  settings,
  logs,
  proxy,
  proxyUi,
  relay,
  keys,
  keysUi,
  accounts,
  accountForms,
  accountIo,
  accountTasks,
  components,
  tools
}

// 简体中文是源语言：其他语言的 key 与命名空间都由这里推导（见 ../types.ts）
import shared from '../../../shared/locales/zh-CN'
import app from './app'
import proxy from './proxy'
import service from './service'
import kiro from './kiro'
import relay from './relay'

export default {
  ...shared,
  app,
  proxy,
  service,
  kiro,
  relay
}

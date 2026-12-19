// 繁體中文
import type { MainTranslation } from '../types'
import shared from '../../../shared/locales/zh-TW'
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
} satisfies MainTranslation

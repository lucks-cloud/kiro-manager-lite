// 容器日志（stdout / stderr），宝塔等面板的「编排日志」和 docker compose logs 读取的就是这里的输出。
// 只记录启动、退出、服务启停、出站切换、清空记录和错误；不记录逐条连接、来源 IP、凭据、令牌或对话。
// 连接明细和管理操作仍保存在数据卷的 SQLite 里，在 /admin 查看。
import { readFileSync } from 'node:fs'

let meta = {}
try {
  meta = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
} catch { /* 读不到 package.json 时只缺版本号 */ }

/** 服务类型和版本，与后台「关于」页一致：web/ 两边相同，按 package.json 的 name 区分 */
export const build = {
  mode: meta.name === 'kiro-cloud-direct' ? 'direct' : 'relay',
  version: meta.version || 'unknown'
}

// node --test 运行时不输出，免得混进测试结果。
const quiet = !!process.env.NODE_TEST_CONTEXT

function write(stream, level, message) {
  if (quiet) return
  stream.write(`${new Date().toISOString()} ${level} [${build.mode}] ${message}\n`)
}

export const log = {
  info: message => write(process.stdout, 'INFO ', message),
  warn: message => write(process.stderr, 'WARN ', message),
  error: message => write(process.stderr, 'ERROR', message)
}

/** 代理地址的描述。只含协议、主机和端口，不含代理账号密码 */
export function proxyLabel(proxy) {
  return `${proxy.type} ${proxy.host}:${proxy.port}`
}

/** 出站方式的描述 */
export function outbound(proxy) {
  return proxy ? `住宅代理（${proxyLabel(proxy)}）` : '服务器直连'
}

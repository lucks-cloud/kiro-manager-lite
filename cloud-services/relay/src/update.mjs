// 检查更新：读取 GitHub 仓库 main 分支上本服务目录的 package.json 和 CHANGELOG.md，与当前版本比较。
// 地址固定，不接受客户端输入；只发起两个匿名 GET 请求，不附带本地版本、域名或任何配置。
const base = 'https://raw.githubusercontent.com/lucks-cloud/kiro-manager-lite/main/cloud-services/'
const limit = 512 * 1024

/** 只认 x.y.z，返回三个数字；其他写法视为无法比较 */
export function parseVersion(value) {
  const m = typeof value === 'string' && /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(value)
  return m ? m.slice(1).map(Number) : null
}

/** a 比 b 新时返回 true，任一方无法比较时返回 false */
export function isNewer(a, b) {
  const x = parseVersion(a), y = parseVersion(b)
  if (!x || !y) return false
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}

async function read(fetcher, url, signal) {
  const res = await fetcher(url, { signal, redirect: 'error', headers: { Accept: 'text/plain' } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error('GitHub 返回 HTTP ' + res.status)
  if (Number(res.headers.get('content-length')) > limit) throw new Error('GitHub 返回的文件过大')
  const text = await res.text()
  if (text.length > limit) throw new Error('GitHub 返回的文件过大')
  return text
}

/**
 * 读取 GitHub 上的最新版本。mode 为 relay 或 direct。
 * 网络失败、超时或找不到 package.json 时抛错；版本号不是 x.y.z 时 version 为 null；CHANGELOG.md 缺失时 changelog 为 null。
 */
export async function fetchLatest(mode, { fetcher = fetch, timeout = 10000 } = {}) {
  if (mode !== 'relay' && mode !== 'direct') throw new Error('未知的服务类型')
  const signal = AbortSignal.timeout(timeout)
  const changelog = read(fetcher, base + mode + '/CHANGELOG.md', signal).catch(() => null)
  const pkg = await read(fetcher, base + mode + '/package.json', signal)
  if (pkg === null) throw new Error('GitHub 上没有找到 package.json')
  let version
  try { version = JSON.parse(pkg).version } catch { throw new Error('GitHub 上的 package.json 无法解析') }
  return { version: parseVersion(version) ? version : null, changelog: await changelog }
}

/** 写进容器日志的失败原因，不含响应内容 */
export function describeFailure(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return '连接 GitHub 超时'
  const code = error?.cause?.code
  return code ? '无法连接 GitHub（' + code + '）' : String(error?.message || error)
}

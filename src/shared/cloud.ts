// 两种云端传输形态：
// - relay（中继）：双层 TLS，后端只盲转加密字节，无法解密令牌 / API Key / 对话。
// - direct（直连）：后端是明文端点，可解密并按账户 / API Key 精准排查；线路经 HTTPS
//   与端到端加密，不是明文传输。两者对用户的使用方式一致，差别仅在传输形态。
const CLOUD_OFFICIAL = [
  { origin: 'https://kiro.life', mode: 'relay' },
  { origin: 'https://kiro.mom', mode: 'direct' },
  { origin: 'https://kiro.bar', mode: 'direct' }
] as const
export const CLOUD_PRESETS: string[] = CLOUD_OFFICIAL.map(entry => entry.origin)

export type CloudMode = 'relay' | 'direct'

/** 官方预设的已知模式；自定义地址在加入时向 /v1/mode 探测，未知时返回 custom。 */
export function cloudMode(origin: string): CloudMode | 'custom' {
  return CLOUD_OFFICIAL.find(entry => entry.origin === origin)?.mode ?? 'custom'
}

/** 某地址当前生效的传输模式：预设用已知模式，自定义用加入时探测并持久化的模式，缺失按中继。 */
export function activeCloudMode(url: string, customModes?: Record<string, CloudMode>): CloudMode {
  const preset = cloudMode(url)
  if (preset !== 'custom') return preset
  return customModes?.[url] === 'direct' ? 'direct' : 'relay'
}

export const CLOUD_PROTOCOL = 'kiro-tls-v1'
export const DIRECT_PROTOCOL = 'kiro-direct-v1'
export const DIRECT_MODE = 'direct-v1'
export const CLOUD_TEST_FAILED = 'CLOUD_TEST_FAILED'

/** 弹窗里展示的目标及打开弹窗时的状态，防止迟到的确认覆盖另一窗口的选择。 */
export type CloudConfirmation = { origin: string; previous: string; wasEnabled: boolean }

export type CustomCloudChange =
  | { action: 'add'; url: string }
  | { action: 'edit'; url: string; replacement: string }
  | { action: 'delete'; url: string }

/** 只保存 HTTPS 源，避免把密码、路径、查询参数混入配置或出站日志。 */
export function cloudOrigin(input: unknown): string | undefined {
  if (typeof input !== 'string') return
  const value = input.trim()
  if (value.length > 512 || !/^https:\/\/[^/?#@\\\s]+\/?$/i.test(value)) return
  try {
    const url = new URL(value)
    if (url.hostname && url.port !== '0') return url.origin
  } catch {
    return
  }
}

export function cloudHistory(input: unknown, active: string): string[] {
  const urls = new Set<string>()
  for (const item of [active, ...(Array.isArray(input) ? input : [])]) {
    const url = cloudOrigin(item)
    if (url && !CLOUD_PRESETS.includes(url)) urls.add(url)
    if (urls.size === 20) break
  }
  return [...urls]
}

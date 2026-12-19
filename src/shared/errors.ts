/** 错误信息归一：Error 取 message，其余转字符串，空值用兜底文案 */
export function errorMessage(error: unknown, fallback = ''): string {
  if (error instanceof Error) return error.message || fallback
  if (error === undefined || error === null) return fallback
  return String(error) || fallback
}

/** 识别令牌轮换后可能出现的凭据拒绝响应。 */
export function isCredentialRejected(message: string): boolean {
  const m = String(message || '').toLowerCase()
  if (m.includes('invalid_grant') || m.includes('bad credentials')) return true
  // 其余 4xx 需要同时带上凭证语义，避免把用量接口的普通 400 也算进来
  if (!m.includes('401') && !m.includes('400')) return false
  return m.includes('credential') || m.includes('unauthorized') || m.includes('token')
}

/** 批量刷新跳过凭据拒绝、权限不足和账号封禁，限流与服务端故障仍可重试。 */
export function isPermanentFailure(message: string): boolean {
  const m = String(message || '').toLowerCase()
  if (!m) return false
  // 限流与服务端故障优先判定为临时，避免被下面的关键词误伤
  if (m.includes('429') || m.includes('too many requests')) return false
  if (/\b5\d\d\b/.test(m) || m.includes('timeout') || m.includes('fetch failed')) return false
  if (isCredentialRejected(m)) return true
  if (m.includes('accountsuspended') || m.includes('suspended') || m.includes('banned')) return true
  // 403 一律视为权限被拒（bearer token invalid / forbidden），重试无意义
  return m.includes('403') || m.includes('forbidden')
}

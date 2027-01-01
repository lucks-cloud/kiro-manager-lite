/** 只接受当前运行环境能识别的命名时区，不把固定偏移量当作城市时区。 */
export function parsePortalTimeZone(value: unknown): string | undefined {
  if (typeof value !== 'string') return
  const name = value.trim()
  if (name.length > 80 || !/^(?:UTC|GMT|[A-Za-z_]+(?:\/[A-Za-z0-9_+.-]+)+)$/i.test(name)) return
  try {
    return new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone
  } catch {
    return
  }
}

/** 旧版自动模式、缺失或无效的时区都跟随系统，保留有效的自定义时区。 */
export function normalizePortalTimeZone(value: unknown): string {
  return parsePortalTimeZone(value) ?? 'system'
}

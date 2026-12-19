// Bound memory and IPC size before queuing text. In Unicode mode the regex
// matches only lone UTF-16 surrogates.
export function logText(raw: string): string {
  let text = raw
  if (text.length > 4000) {
    let end = 4000
    const last = text.charCodeAt(end - 1)
    if (last >= 0xd800 && last <= 0xdbff) end--
    text = text.slice(0, end) + '…（已截断）' // i18n-ignore：日志截断标记
  }
  return text.replace(/[\uD800-\uDFFF]/gu, '\uFFFD')
}

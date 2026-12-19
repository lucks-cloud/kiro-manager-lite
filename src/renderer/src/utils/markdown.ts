// 版本更新说明和本地更新日志共用渲染器，按需动态加载。

type Renderer = (source: string, breaks: boolean) => string

let rendererPromise: Promise<Renderer> | null = null

function loadRenderer(): Promise<Renderer> {
  rendererPromise ??= Promise.all([import('marked'), import('dompurify')]).then(
    ([{ marked }, { default: DOMPurify }]) => (text, breaks) =>
      DOMPurify.sanitize(marked.parse(text, { async: false, gfm: true, breaks }), { USE_PROFILES: { html: true } })
  )
  return rendererPromise
}

/**
 * 将 Markdown 渲染并清理为可嵌入正文的 HTML。
 * 内容来自 GitHub 接口，属于外部输入，必须过一遍 DOMPurify，
 * 否则 Release 正文里的 <script>、onerror、javascript: 都会在渲染进程里生效。
 */
export async function renderMarkdown(source: string, { breaks = true } = {}): Promise<string> {
  const text = (source || '').trim()
  if (!text) return ''
  return (await loadRenderer())(text, breaks)
}

/**
 * 正文里渲染出来的链接如果直接点会把整个应用窗口导航走，
 * 容器上挂这个处理器，拦下 http(s) 链接改用系统浏览器打开。
 */
export function handleMarkdownClick(event: Pick<MouseEvent, "target" | "preventDefault">, baseUrl?: string): void {
  const anchor = (event.target as HTMLElement | null)?.closest('a')
  if (!anchor) return
  event.preventDefault()
  const href = anchor.getAttribute('href') || ''
  if (/^https?:\/\//i.test(href)) {
    void window.api.openExternal(href)
  } else if (baseUrl && href && !href.startsWith('#')) {
    // 本地日志里的相对链接指向仓库文档，不能在 Electron 窗口里打开 file:// 路径。
    const url = URL.parse(href, baseUrl)
    if (url?.href.startsWith(baseUrl)) void window.api.openExternal(url.href)
  }
}

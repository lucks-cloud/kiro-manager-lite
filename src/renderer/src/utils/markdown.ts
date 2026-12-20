type MarkdownOptions = { breaks?: boolean; reply?: boolean }
type Renderer = (source: string, options: MarkdownOptions) => string

let rendererPromise: Promise<Renderer> | null = null

// 模型回复只允许文本排版和网页链接。HTML 作为示例代码显示，图片只保留替代文字。
const replyProfile = {
  ALLOWED_TAGS: [
    'p', 'br', 'strong', 'em', 'del', 'a', 'code', 'pre', 'blockquote', 'hr',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
    'table', 'thead', 'tbody', 'tr', 'th', 'td'
  ],
  ALLOWED_ATTR: ['href', 'title', 'start', 'align'],
  ALLOWED_URI_REGEXP: /^https?:\/\//i,
  ADD_URI_SAFE_ATTR: ['start', 'align'],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false
}

function literal({ text }: { text: string }): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function loadRenderer(): Promise<Renderer> {
  rendererPromise ??= Promise.all([import('marked'), import('dompurify')]).then(
    ([{ Marked }, { default: DOMPurify }]) => {
      const documentParser = new Marked()
      const replyParser = new Marked({
        renderer: { html: literal, image: literal, checkbox: ({ checked }) => (checked ? '☑ ' : '☐ ') }
      })
      return (text, { breaks = true, reply = false }) => {
        const html = (reply ? replyParser : documentParser).parse(text, { async: false, gfm: true, breaks })
        return DOMPurify.sanitize(html, reply ? replyProfile : { USE_PROFILES: { html: true } })
      }
    }
  )
  return rendererPromise
}

/** 更新说明、日志与测活回复按需加载解析器，清理后再嵌入正文。 */
export async function renderMarkdown(source: string, options: MarkdownOptions = {}): Promise<string> {
  const text = options.reply ? source : (source || '').trim()
  if (!text) return ''
  return (await loadRenderer())(text, options)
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

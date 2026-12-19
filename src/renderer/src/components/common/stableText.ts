import { toDisplayString, type ObjectDirective } from 'vue'

// 仅用于纯文本叶子。虚拟列表换行时沿用原 Text，避免 textContent 替换子节点。
type TextValue = string | number | boolean | null | undefined

function write(el: HTMLElement, value: TextValue): void {
  const text = toDisplayString(value)
  const node = el.firstChild
  if (node) node.nodeValue = text
  else el.appendChild(el.ownerDocument.createTextNode(text))
}

export const vStableText: ObjectDirective<HTMLElement, TextValue> = {
  created(el, { value }) {
    write(el, value)
  },
  beforeUpdate(el, { value, oldValue }) {
    if (value !== oldValue) write(el, value)
  }
}

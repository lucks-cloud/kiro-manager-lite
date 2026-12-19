// The grids use the same monochrome SVG definitions as the Ant icons.
// Clone one validated template per glyph. Loading indicators stay animated
// Vue components and button handlers stay on the card, not on SVG nodes.
import type { ObjectDirective } from 'vue'
import type { AbstractNode, IconDefinition } from '@ant-design/icons-svg/es/types'

export type CardIcon = IconDefinition
export { default as ApiOutlined } from '@ant-design/icons-svg/es/asn/ApiOutlined'
export { default as CalendarOutlined } from '@ant-design/icons-svg/es/asn/CalendarOutlined'
export { default as CheckCircleFilled } from '@ant-design/icons-svg/es/asn/CheckCircleFilled'
export { default as ClockCircleOutlined } from '@ant-design/icons-svg/es/asn/ClockCircleOutlined'
export { default as CodeOutlined } from '@ant-design/icons-svg/es/asn/CodeOutlined'
export { default as CopyOutlined } from '@ant-design/icons-svg/es/asn/CopyOutlined'
export { default as DeleteOutlined } from '@ant-design/icons-svg/es/asn/DeleteOutlined'
export { default as EditOutlined } from '@ant-design/icons-svg/es/asn/EditOutlined'
export { default as GlobalOutlined } from '@ant-design/icons-svg/es/asn/GlobalOutlined'
export { default as InfoCircleOutlined } from '@ant-design/icons-svg/es/asn/InfoCircleOutlined'
export { default as KeyOutlined } from '@ant-design/icons-svg/es/asn/KeyOutlined'
export { default as LoginOutlined } from '@ant-design/icons-svg/es/asn/LoginOutlined'
export { default as LogoutOutlined } from '@ant-design/icons-svg/es/asn/LogoutOutlined'
export { default as SwapOutlined } from '@ant-design/icons-svg/es/asn/SwapOutlined'
export { default as SyncOutlined } from '@ant-design/icons-svg/es/asn/SyncOutlined'
export { default as ThunderboltOutlined } from '@ant-design/icons-svg/es/asn/ThunderboltOutlined'

const templates = new WeakMap<CardIcon, SVGElement>()

function draw(node: AbstractNode): SVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', node.tag)
  for (const [name, value] of Object.entries(node.attrs)) el.setAttribute(name, value)
  for (const child of node.children ?? []) el.appendChild(draw(child))
  return el
}

function render(el: HTMLElement, definition: CardIcon): void {
  let template = templates.get(definition)
  if (!template) {
    if (typeof definition.icon === 'function') throw Error('Card icons must be monochrome')
    template = draw(definition.icon)
    template.setAttribute('width', '1em')
    template.setAttribute('height', '1em')
    template.setAttribute('fill', 'currentColor')
    template.setAttribute('aria-hidden', 'true')
    templates.set(definition, template)
  }
  el.classList.add('anticon', 'anticon-' + definition.name)
  el.setAttribute('role', 'img')
  el.setAttribute('aria-label', definition.name)
  el.replaceChildren(template.cloneNode(true))
}

export const vCardIcon: ObjectDirective<HTMLElement, CardIcon> = {
  beforeMount(el, { value }) { render(el, value) },
  beforeUpdate(el, { value, oldValue }) {
    if (value === oldValue) return
    if (oldValue) el.classList.remove('anticon-' + oldValue.name)
    render(el, value)
  }
}

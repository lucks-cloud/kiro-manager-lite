import { createElement, memo, type ReactElement } from 'react'
import { clsx } from 'clsx'
import type { AbstractNode, IconDefinition } from '@ant-design/icons-svg/es/types'

export type CardIcon = IconDefinition
export { default as ApiOutlined } from '@ant-design/icons-svg/es/asn/ApiOutlined'
export { default as AppstoreOutlined } from '@ant-design/icons-svg/es/asn/AppstoreOutlined'
export { default as BorderlessTableOutlined } from '@ant-design/icons-svg/es/asn/BorderlessTableOutlined'
export { default as CalendarOutlined } from '@ant-design/icons-svg/es/asn/CalendarOutlined'
export { default as CheckCircleFilled } from '@ant-design/icons-svg/es/asn/CheckCircleFilled'
export { default as ClockCircleOutlined } from '@ant-design/icons-svg/es/asn/ClockCircleOutlined'
export { default as CodeOutlined } from '@ant-design/icons-svg/es/asn/CodeOutlined'
export { default as CopyOutlined } from '@ant-design/icons-svg/es/asn/CopyOutlined'
export { default as DeleteOutlined } from '@ant-design/icons-svg/es/asn/DeleteOutlined'
export { default as DownOutlined } from '@ant-design/icons-svg/es/asn/DownOutlined'
export { default as EditOutlined } from '@ant-design/icons-svg/es/asn/EditOutlined'
export { default as FileSearchOutlined } from '@ant-design/icons-svg/es/asn/FileSearchOutlined'
export { default as GlobalOutlined } from '@ant-design/icons-svg/es/asn/GlobalOutlined'
export { default as InfoCircleOutlined } from '@ant-design/icons-svg/es/asn/InfoCircleOutlined'
export { default as KeyOutlined } from '@ant-design/icons-svg/es/asn/KeyOutlined'
export { default as LoginOutlined } from '@ant-design/icons-svg/es/asn/LoginOutlined'
export { default as LogoutOutlined } from '@ant-design/icons-svg/es/asn/LogoutOutlined'
export { default as RestOutlined } from '@ant-design/icons-svg/es/asn/RestOutlined'
export { default as SortAscendingOutlined } from '@ant-design/icons-svg/es/asn/SortAscendingOutlined'
export { default as SortDescendingOutlined } from '@ant-design/icons-svg/es/asn/SortDescendingOutlined'
export { default as SwapOutlined } from '@ant-design/icons-svg/es/asn/SwapOutlined'
export { default as SyncOutlined } from '@ant-design/icons-svg/es/asn/SyncOutlined'
export { default as ThunderboltOutlined } from '@ant-design/icons-svg/es/asn/ThunderboltOutlined'
export { default as UnorderedListOutlined } from '@ant-design/icons-svg/es/asn/UnorderedListOutlined'

// Reuse immutable SVG elements across virtualized rows. Only static, single-color
// icons belong here. Animated indicators use the full Ant Design component.
const glyphs = new WeakMap<CardIcon, ReactElement>()

function draw(node: AbstractNode, key: number): ReactElement {
  return createElement(node.tag, { ...node.attrs, key }, node.children?.map(draw))
}

function glyph(icon: CardIcon) {
  let svg = glyphs.get(icon)
  if (!svg) {
    if (typeof icon.icon === 'function') throw new Error('Card icons must be monochrome')
    svg = (
      <svg
        {...icon.icon.attrs}
        data-icon={icon.name}
        width="1em"
        height="1em"
        fill="currentColor"
        aria-hidden="true"
      >
        {icon.icon.children?.map(draw)}
      </svg>
    )
    glyphs.set(icon, svg)
  }
  return svg
}

export const CardIconView = memo(function CardIconView({
  icon,
  className
}: {
  icon: CardIcon
  className?: string
}) {
  return (
    <span role="img" aria-label={icon.name} className={clsx('anticon', 'anticon-' + icon.name, className)}>
      {glyph(icon)}
    </span>
  )
})

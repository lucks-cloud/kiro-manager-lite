import type { ReactNode } from 'react'
import { InputNumber, Space, type InputNumberProps } from 'antd'

type Props = InputNumberProps<number> & {
  before?: ReactNode
  after?: ReactNode
}

/** 宽度包含首尾的单位文本，输入区域占用剩余空间。 */
export default function NumberField({ before, after, className, style, ...input }: Props) {
  return (
    <Space.Compact className={className} style={{ minWidth: 'min-content', ...style }}>
      {before != null && <Space.Addon disabled={input.disabled}>{before}</Space.Addon>}
      <InputNumber {...input} style={{ minWidth: '5em', flex: 1 }} />
      {after != null && <Space.Addon disabled={input.disabled}>{after}</Space.Addon>}
    </Space.Compact>
  )
}

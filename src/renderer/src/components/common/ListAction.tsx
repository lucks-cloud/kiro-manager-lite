import { Button, type ButtonProps } from 'antd'
import type { ReactNode } from 'react'

/** 保留原生按钮引用和事件，供 Dropdown / Tooltip 定位并恢复焦点。 */
export default function ListAction({ suffix, children, ...props }: ButtonProps & { suffix?: ReactNode }) {
  if (!suffix) return <Button {...props}>{children}</Button>
  return (
    <Button {...props}>
      {children}
      {suffix}
    </Button>
  )
}

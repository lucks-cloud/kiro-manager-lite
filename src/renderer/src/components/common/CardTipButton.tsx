import { Tooltip } from 'antd'
import { useEffectEvent, useLayoutEffect, useState, type ComponentProps } from 'react'

type Props = Pick<ComponentProps<'button'>, 'className' | 'disabled' | 'onClick' | 'children' | 'aria-label'> & {
  itemId: string
  title: string
}

// 只在指针停留或键盘聚焦时挂载气泡，保持按钮、图标和焦点稳定。
export default function CardTipButton({ itemId, title, children, disabled, ...props }: Props) {
  const [target, setTarget] = useState<HTMLButtonElement | null>(null)
  const close = () => setTarget(null)
  // 虚拟列表会复用同一个按钮，切换条目时取消悬停和等待中的计时器。
  useLayoutEffect(close, [itemId, disabled])

  return (
    <button
      {...props}
      type="button"
      disabled={disabled}
      title={target ? undefined : title}
      aria-description={props['aria-label'] ? undefined : title}
      onMouseEnter={(event) => setTarget(event.currentTarget)}
      onMouseLeave={close}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) setTarget(event.currentTarget)
      }}
      onBlur={close}
    >
      {children}
      {target && <CardTip target={target} title={title} close={close} />}
    </button>
  )
}

function CardTip({ target, title, close }: { target: HTMLButtonElement; title: string; close: () => void }) {
  const [open, setOpen] = useState(false)
  const dismiss = useEffectEvent(close)
  useLayoutEffect(() => {
    const controller = new window.AbortController()
    const options = { capture: true, signal: controller.signal }
    const leave = (event: Event) => {
      if (event.target instanceof Node && !target.contains(event.target)) dismiss()
    }
    window.addEventListener('mouseover', leave, options)
    window.addEventListener('focusin', leave, options)
    window.addEventListener('pointerdown', dismiss, options)
    window.addEventListener('scroll', dismiss, options)
    window.addEventListener('blur', dismiss, { signal: controller.signal })
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') dismiss()
    }, options)
    const timer = setTimeout(() => setOpen(true), 100)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [target])
  return open ? (
    <Tooltip
      open
      trigger={[]}
      title={title}
      styles={{ root: { pointerEvents: 'none', maxWidth: 'min(360px, calc(100vw - 16px))', textWrap: 'balance' } }}
    >
      <span className="card-tip-anchor" aria-hidden="true" />
    </Tooltip>
  ) : null
}

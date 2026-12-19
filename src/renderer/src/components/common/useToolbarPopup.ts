import { defineComponent, onBeforeUnmount, onMounted, onUpdated, ref } from 'vue'

/** 按钮始终留在原位，第一次触发时再挂载 Ant 弹层，避免替换焦点所在的 DOM。 */
export function useToolbarPopup(kind: 'dropdown' | 'tooltip' | 'popover') {
  const ready = ref(false)
  const triggerClass = ref(kind === 'dropdown' ? 'ant-dropdown-trigger' : '')
  const trigger = kind === 'popover' ? 'onClick' : 'onMouseenter'
  let button: HTMLElement
  let pending: MouseEvent | undefined
  let listeners: Record<string, unknown> | undefined

  function dispatch(name: 'onClick' | 'onMouseenter' | 'onMouseleave', event: MouseEvent): void {
    const handler = listeners?.[name]
    if (typeof handler === 'function') handler(event)
  }

  function activate(event: MouseEvent): void {
    if (listeners) return dispatch(trigger, event)
    // 与 Ant 的 click 触发器一样，必须在原事件返回前阻止默认行为。
    if (trigger === 'onClick') event.preventDefault()
    button = event.currentTarget as HTMLElement
    pending = event
    ready.value = true
  }

  function leave(event: MouseEvent): void {
    pending = undefined
    dispatch('onMouseleave', event)
  }

  const triggerEvents = trigger === 'onClick'
    ? { onClick: activate }
    : { onMouseenter: activate, onMouseleave: leave }

  // Ant 将触发器事件和打开状态的类名注入默认插槽，并用其 $el 定位和判断外部点击。
  // 插槽本身不产生元素，延时、弹层内外移入移出以及卸载清理仍交给 Ant。
  const PopupAnchor = defineComponent({
    name: 'ToolbarPopupAnchor',
    inheritAttrs: false,
    setup(_, { attrs, expose }) {
      expose({ $el: button })
      function syncClass(): void {
        triggerClass.value = typeof attrs.class === 'string' ? attrs.class : ''
      }
      onMounted(() => {
        listeners = attrs
        syncClass()
        if (pending) dispatch(trigger, pending)
        pending = undefined
      })
      onUpdated(syncClass)
      onBeforeUnmount(() => { listeners = undefined })
      return () => null
    }
  })

  return { ready, triggerClass, triggerEvents, PopupAnchor }
}

import type { TableProps } from 'ant-design-vue/es/table'
import { defineAsyncComponent, onMounted, onBeforeUnmount, ref, useTemplateRef, watch, type Ref, type VNode } from 'vue'

// The log component is heavy and usually starts below the configuration
// controls. Keep its subscriptions active, but mount its rows only once the
// table approaches the viewport. Once mounted, retain pagination and scroll.
// Ant types its cell record as Record<string, any>. Specialize it to the
// row type of the supplied data source, shared by local and relay logs.
const Table = defineAsyncComponent(() => import('ant-design-vue/es/table'))
export function typedLogTable<Row extends object>() {
  return Table as unknown as new () => {
    $props: TableProps<Row> & { dataSource: Row[] }
    $slots: {
      bodyCell(props: { record: Row; column: { key?: string | number } }): VNode[]
      headerCell(props: { column: { key?: string | number; title?: string } }): VNode[]
      emptyText(): VNode[]
    }
  }
}
export const LogDrawer = defineAsyncComponent(() => import('ant-design-vue/es/drawer'))

export function useLogTable(loading: () => boolean): Readonly<Ref<boolean>> {
  return useNearby('logTableAnchor', loading)
}

/** Mount once. Retaining mounted controls preserves focus, menus and drafts. */
export function useNearby(name: string, loading: () => boolean): Readonly<Ref<boolean>> {
  const anchor = useTemplateRef<HTMLElement>(name)
  const visible = ref(false)
  const nearby = ref(false)
  let observer: IntersectionObserver | undefined
  let frame = 0
  const margin = 260
  // The settings above a panel can still move it offscreen as data arrives.
  // Keyboard traversal and Find must also reach controls below the fold.
  function reveal(event: KeyboardEvent): void {
    if (event.key !== 'Tab' && !((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f')) return
    mount()
  }
  function detach(): void {
    cancelAnimationFrame(frame)
    observer?.disconnect()
    document.removeEventListener('keydown', reveal, true)
  }
  function mount(): void {
    detach()
    visible.value = true
  }
  watch([nearby, loading], ([near, busy]) => {
    cancelAnimationFrame(frame)
    if (visible.value || !near || busy) return
    frame = requestAnimationFrame(() => {
      const target = anchor.value
      if (!target?.isConnected || !nearby.value || loading()) return
      // An observer entry can describe the placeholder before an async list
      // above it filled in. Check the committed layout before starting I/O.
      const rect = target.getBoundingClientRect()
      if (rect.top > window.innerHeight + margin || rect.bottom < -margin) return
      mount()
    })
  }, { flush: 'post' })
  onMounted(() => {
    if (!anchor.value || typeof IntersectionObserver === 'undefined') {
      visible.value = true
      return
    }
    observer = new IntersectionObserver(entries => {
      const last = entries.at(-1)
      if (last) nearby.value = last.isIntersecting
    }, { rootMargin: margin + 'px 0px' })
    document.addEventListener('keydown', reveal, true)
    observer.observe(anchor.value)
  })
  onBeforeUnmount(detach)
  return visible
}

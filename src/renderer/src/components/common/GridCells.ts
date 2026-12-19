// Own the row element and its measurement in the same render effect as the
// cells. Overlapping rows then skip style patches and measurement hooks too.
import { defineComponent, h, withDirectives, type CSSProperties, type ObjectDirective, type PropType, type Slot } from 'vue'
import type { VisibleRow } from '@/utils/rowOffsets'

export default defineComponent({
  name: 'GridCells',
  props: {
    row: { type: Object as PropType<VisibleRow<unknown>>, required: true },
    rowStyle: { type: Object as PropType<CSSProperties>, required: true },
    measure: { type: Object as PropType<ObjectDirective<HTMLElement, string>>, required: true },
    cell: { type: Function as PropType<Slot>, required: true }
  },
  setup(props) {
    // Only these immutable wrapper attributes belong to the slot. Render the
    // current item and its handlers on every update, without retaining old rows.
    const wrappers: { class: string; key: number }[] = []
    return () => {
      const { row, cell } = props
      const cells = row.items.map((item, i) =>
        h('div', wrappers[i] ??= { class: 'vg-cell', key: i }, cell({ item, index: row.start + i }))
      )
      // A normal props diff compares the style by identity. A compiled
      // :style binding would write both grid properties on every recycle.
      const element = h('div', {
        class: 'vg-row', 'data-row': row.id, 'data-index': row.index, style: props.rowStyle
      }, cells)
      return withDirectives(element, [[props.measure, row.id]])
    }
  }
})

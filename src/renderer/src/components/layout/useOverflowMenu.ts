// Only the collapsed sidebar and top navigation need Ant's popup and
// overflow measurements. Keep the original menu types and slot hierarchy.
import { shallowRef, watch, type Ref } from 'vue'

type OverflowMenu = (typeof import('ant-design-vue/es/menu'))['default']
const Menu = shallowRef<OverflowMenu>()
const failed = shallowRef(false)
let pending = false

function loadMenu(): void {
  if (Menu.value || pending) return
  pending = true
  failed.value = false
  void import('ant-design-vue/es/menu').then(
    module => { Menu.value = module.default },
    () => { failed.value = true }
  ).finally(() => { pending = false })
}

export function useOverflowMenu(collapsed?: Ref<boolean>) {
  if (collapsed) watch(collapsed, active => { if (active) loadMenu() }, { immediate: true })
  else loadMenu()
  return { Menu, failed, loadMenu }
}

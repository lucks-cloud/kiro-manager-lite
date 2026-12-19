<script setup lang="ts">
/**
 * 常驻的展开侧栏只有两级。复用 Ant 的主题、缩进和折叠动效，省去溢出测量、
 * 隐藏的第二份菜单与各项停用的 Tooltip。折叠侧栏和横排导航仍用完整菜单。
 */
import { computed, nextTick, ref } from 'vue'
import useMenuStyle from 'ant-design-vue/es/menu/style'
import collapseMotion from 'ant-design-vue/es/_util/collapseMotion'
import { useConfigContextInject } from 'ant-design-vue/es/config-provider/context'
import type { NavItem } from './useAppNav'

const props = defineProps<{ items: NavItem[]; selected?: string; group?: string }>()
const emit = defineEmits<{ prepare: [key: string]; navigate: [item: { key: string }] }>()
const openKeys = defineModel<string[]>('openKeys', { required: true })
const { direction } = useConfigContextInject()
const [, theme] = useMenuStyle(ref('ant-menu'))
const motion = collapseMotion('ant-motion-collapse', false)
const focused = ref<string>()
const tabKey = computed(() => focused.value || (
  props.group && !openKeys.value.includes(props.group) ? props.group : props.selected || props.items[0]?.key
))

function toggle(key: string): void {
  openKeys.value = openKeys.value.includes(key)
    ? openKeys.value.filter(k => k !== key)
    : [...openKeys.value, key]
}

function onKey(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
  const current = event.target as HTMLElement
  const nav = event.currentTarget as HTMLElement
  const key = current.dataset.menuId
  if (!key) return
  const open = current.getAttribute('aria-expanded')
  const parent = current.closest('ul[id]')?.previousElementSibling as HTMLElement | undefined
  const expand = direction?.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const collapse = direction?.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  if (event.key === 'Enter' || event.key === ' ') {
    current.click()
  } else if (event.key === expand && open !== null) {
    if (open === 'false') toggle(key)
    void nextTick(() => {
      if (openKeys.value.includes(key)) current.nextElementSibling?.querySelector<HTMLElement>('[data-menu-id]')?.focus()
    })
  } else if ((event.key === collapse || event.key === 'Escape') && (parent || open === 'true')) {
    const title = parent || current
    title.focus()
    toggle(title.dataset.menuId!)
  } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    const items = Array.from(nav.querySelectorAll<HTMLElement>('[data-menu-id]')).filter(el => !el.closest('[inert]'))
    const i = items.indexOf(current)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : (i + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus()
  } else return
  event.preventDefault()
}
</script>

<template>
  <ul
    role="menu" data-menu-list="true" class="ant-menu ant-menu-root ant-menu-inline ant-menu-light"
    :class="[theme, { 'ant-menu-rtl': direction === 'rtl' }]"
    style="border-inline-end: none; flex: 1 1 auto"
    @keydown="onKey"
    @focusin="focused = ($event.target as HTMLElement).dataset.menuId"
    @focusout="focused = undefined"
  >
    <template v-for="item in items" :key="item.key">
      <li
        v-if="item.children" role="none" class="ant-menu-submenu ant-menu-submenu-inline"
        :data-submenu-id="item.key"
        :class="{ 'ant-menu-submenu-selected': group === item.key, 'ant-menu-submenu-open': openKeys.includes(item.key) }"
      >
        <div
          role="menuitem" class="ant-menu-submenu-title" style="padding-inline-start: 24px"
          :tabindex="tabKey === item.key ? 0 : -1" :data-menu-id="item.key"
          :aria-expanded="openKeys.includes(item.key)" aria-haspopup="true"
          :aria-controls="'sidebar-' + item.key" @click="toggle(item.key)"
        >
          <component :is="item.icon" class="ant-menu-item-icon" />
          <span class="ant-menu-title-content">{{ item.label }}</span>
          <i class="ant-menu-submenu-arrow" />
        </div>
        <Transition v-bind="motion">
          <ul
            v-show="openKeys.includes(item.key)" :inert="!openKeys.includes(item.key)"
            :id="'sidebar-' + item.key" role="menu" data-menu-list="true"
            class="ant-menu ant-menu-sub ant-menu-inline" :aria-label="item.label"
          >
            <li
              v-for="child in item.children" :key="child.key" role="menuitem"
              class="ant-menu-item ant-menu-item-only-child" style="padding-inline-start: 48px"
              :class="{ 'ant-menu-item-selected': selected === child.key }"
              :title="child.label" :tabindex="tabKey === child.key ? 0 : -1"
              :data-menu-id="child.key" :aria-current="selected === child.key ? 'page' : undefined"
              @pointerdown.left="emit('prepare', child.key)" @click="emit('navigate', child)"
            >
              <span class="ant-menu-title-content">{{ child.label }}</span>
            </li>
          </ul>
        </Transition>
      </li>
      <li
        v-else role="menuitem" class="ant-menu-item" style="padding-inline-start: 24px"
        :class="{ 'ant-menu-item-selected': selected === item.key }"
        :title="item.label" :tabindex="tabKey === item.key ? 0 : -1"
        :data-menu-id="item.key" :aria-current="selected === item.key ? 'page' : undefined"
        @pointerdown.left="emit('prepare', item.key)" @click="emit('navigate', item)"
      >
        <component :is="item.icon" class="ant-menu-item-icon" />
        <span class="ant-menu-title-content"><span>{{ item.label }}</span></span>
      </li>
    </template>
  </ul>
</template>

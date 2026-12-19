<script setup lang="ts">
import ListAction from './ListAction.vue'
/**
 * 展示形态下拉：卡片 / 卡片紧凑 / 列表。
 * 账号列表与 API Key 列表共用，两边各自持久化一份取值。
 */
import { computed } from 'vue'
import { vCardIcon, type CardIcon } from './cardIcons'
import DownOutlined from '@ant-design/icons-svg/es/asn/DownOutlined'
import AppstoreOutlined from '@ant-design/icons-svg/es/asn/AppstoreOutlined'
import BorderlessTableOutlined from '@ant-design/icons-svg/es/asn/BorderlessTableOutlined'
import UnorderedListOutlined from '@ant-design/icons-svg/es/asn/UnorderedListOutlined'
import { t } from '@/i18n'
import type { AccountDisplayMode } from '@shared/types'
import { useToolbarPopup } from './useToolbarPopup'

const props = withDefaults(
  defineProps<{ value: AccountDisplayMode; size?: 'small' | 'middle' }>(),
  { size: 'small' }
)
const emit = defineEmits<{ change: [mode: AccountDisplayMode] }>()
const { ready, triggerClass, triggerEvents, PopupAnchor } = useToolbarPopup('dropdown')

const options = computed<{ value: AccountDisplayMode; label: string; icon: CardIcon }[]>(() => [
  { value: 'card', label: t('components.displayCard'), icon: AppstoreOutlined },
  { value: 'compact', label: t('components.displayCompact'), icon: BorderlessTableOutlined },
  { value: 'list', label: t('components.displayList'), icon: UnorderedListOutlined }
])

const current = computed(
  () => options.value.find((item) => item.value === props.value) ?? options.value[0]
)

function pick(mode: AccountDisplayMode): void {
  if (mode !== props.value) emit('change', mode)
}
</script>

<template>
  <ListAction :size="props.size" :class="triggerClass" v-bind="triggerEvents">
    <template #icon><span v-card-icon="current.icon" /></template>
    {{ current.label }}
    <template #suffix><span v-card-icon="DownOutlined" /></template>
  </ListAction>
  <a-dropdown v-if="ready">
    <PopupAnchor />
    <template #overlay>
      <a-menu :selected-keys="[props.value]">
        <a-menu-item v-for="item in options" :key="item.value" @click="pick(item.value)">
          <span v-card-icon="item.icon" />
          {{ item.label }}
        </a-menu-item>
      </a-menu>
    </template>
  </a-dropdown>
</template>

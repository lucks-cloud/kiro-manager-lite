<script setup lang="ts">
import ListAction from './ListAction.vue'
/**
 * 列表排序的下拉按钮：一级是排序字段，点字段直接按降序排；
 * 悬停展开二级可改选降序 / 升序。按钮上显示当前的「字段 + 方向」。
 */
import { computed } from 'vue'
import { vCardIcon } from './cardIcons'
import DownOutlined from '@ant-design/icons-svg/es/asn/DownOutlined'
import SortAscendingOutlined from '@ant-design/icons-svg/es/asn/SortAscendingOutlined'
import SortDescendingOutlined from '@ant-design/icons-svg/es/asn/SortDescendingOutlined'
import {
  DIR_LABELS,
  parseSortKey,
  sortLabelOf,
  type SortDir,
  type SortField,
  type SortFieldOption,
  type SortKey
} from '@/utils/listSort'
import { useToolbarPopup } from './useToolbarPopup'

const props = defineProps<{
  fields: SortFieldOption[]
  size?: 'small' | 'middle' | 'large'
}>()
const model = defineModel<SortKey>({ required: true })
const { ready, triggerClass, triggerEvents, PopupAnchor } = useToolbarPopup('dropdown')

const current = computed(() => parseSortKey(model.value))
const label = computed(() => sortLabelOf(props.fields, model.value))
/** 一级高亮当前字段，二级高亮当前方向 */
const selectedKeys = computed(() => [current.value[0], model.value])

const DIRS: SortDir[] = ['desc', 'asc']

function pick(field: SortField, dir: SortDir = 'desc'): void {
  model.value = `${field}:${dir}`
}
</script>

<template>
  <ListAction :size="props.size" :class="triggerClass" v-bind="triggerEvents">
    <template #icon>
      <span v-card-icon="current[1] === 'asc' ? SortAscendingOutlined : SortDescendingOutlined" />
    </template>
    {{ label }}
    <template #suffix><span v-card-icon="DownOutlined" /></template>
  </ListAction>
  <a-dropdown v-if="ready">
    <PopupAnchor />
    <template #overlay>
      <a-menu :selected-keys="selectedKeys">
        <a-sub-menu
          v-for="item in props.fields"
          :key="item.field"
          :title="item.label"
          @title-click="pick(item.field)"
        >
          <a-menu-item v-for="dir in DIRS" :key="`${item.field}:${dir}`" @click="pick(item.field, dir)">
            <template #icon>
              <span v-card-icon="dir === 'asc' ? SortAscendingOutlined : SortDescendingOutlined" />
            </template>
            {{ DIR_LABELS[dir] }}
          </a-menu-item>
        </a-sub-menu>
      </a-menu>
    </template>
  </a-dropdown>
</template>

<script setup lang="ts">
import ListAction from './ListAction.vue'
/**
 * 回收站开关：放在视图模式切换的右边。
 * 打开后列表只显示回收站里的条目，再点一次回到正常列表；图标右边的数字是回收站里的数量。
 */
import { vCardIcon } from './cardIcons'
import RestOutlined from '@ant-design/icons-svg/es/asn/RestOutlined'
import { useToolbarPopup } from './useToolbarPopup'

const props = defineProps<{
  active: boolean
  count: number
  size?: 'small' | 'middle' | 'large'
}>()
const emit = defineEmits<{ toggle: [] }>()
const { ready, triggerClass, triggerEvents, PopupAnchor } = useToolbarPopup('tooltip')
</script>

<template>
  <!-- 数量直接跟在图标右边，不用角标：角标会压住相邻按钮，数字大了也挤 -->
  <ListAction
    :size="props.size"
    :type="props.active ? 'primary' : 'default'"
    :aria-label="$t('components.trashAria', { count: props.count })"
    :class="triggerClass"
    v-bind="triggerEvents"
    @click="emit('toggle')"
  >
    <template #icon><span v-card-icon="RestOutlined" /></template>
    {{ props.active ? $t('components.trashCount', { count: props.count }) : props.count }}
  </ListAction>
  <a-tooltip v-if="ready" :title="props.active ? $t('components.trashBack') : $t('components.trash')">
    <PopupAnchor />
  </a-tooltip>
</template>

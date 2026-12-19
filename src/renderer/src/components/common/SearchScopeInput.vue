<script setup lang="ts">
/**
 * 带范围选择的搜索框：左边选搜什么字段，右边输关键字。
 *
 * 默认是「智能搜索」—— 几个字段一起找，和改造前的搜索框行为一致；
 * 选了具体字段就只在那个字段里找，便于精确定位（比如只按备注筛）。
 * 账户管理与 API Key 管理共用这一份，字段选项由调用方给。
 */
import { computed } from 'vue'
import { theme } from 'ant-design-vue'
import { DownOutlined, SearchOutlined } from '@ant-design/icons-vue'
import { useSettingsStore } from '@/stores/settings'
import { t } from '@/i18n'

export interface SearchScopeOption {
  value: string
  label: string
  /** 选中该范围时输入框的占位文案 */
  placeholder: string
}

const props = defineProps<{
  value: string
  scope: string
  /** 可选范围，第一项作为默认（智能搜索） */
  options: SearchScopeOption[]
}>()

const emit = defineEmits<{ 'update:value': [string]; 'update:scope': [string] }>()

const settingsStore = useSettingsStore()
const { token } = theme.useToken()
const scopeStyle = computed(() => {
  const large = settingsStore.compactSize === 'large'
  const colors = token.value
  const radius = large ? colors.borderRadiusLG : colors.borderRadius
  return {
    '--scope-border': colors.colorBorder,
    '--scope-hover': colors.colorPrimaryHover,
    '--scope-focus': colors.controlOutline,
    '--scope-arrow': colors.colorTextQuaternary,
    '--scope-bg': colors.colorBgContainer,
    color: colors.colorText,
    fontSize: (large ? colors.fontSizeLG : colors.fontSize) + 'px',
    borderRadius: radius + 'px 0 0 ' + radius + 'px'
  }
})
const scope = computed({
  get: () => props.scope,
  set: (value: string) => emit('update:scope', value)
})

const placeholder = computed(
  () => props.options.find((item) => item.value === props.scope)?.placeholder ?? t('common.search')
)
</script>

<template>
  <div class="search-group">
    <!-- 四个固定选项，不需要加载可搜索的虚拟选项列表。 -->
    <span class="scope-control" :style="scopeStyle">
      <select v-model="scope" class="scope-select" :aria-label="placeholder">
        <option v-for="item in props.options" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select>
      <DownOutlined class="scope-arrow" aria-hidden="true" />
    </span>
    <a-input
      :size="settingsStore.compactSize"
      :value="props.value"
      allow-clear
      :placeholder="placeholder"
      class="search-input"
      @update:value="(v: string) => emit('update:value', v ?? '')"
    >
      <template #prefix><SearchOutlined /></template>
    </a-input>
  </div>
</template>

<style scoped>
/* 整组占据原先搜索框的位置：范围选择定宽，剩下的宽度全给输入框 */
.search-group {
  display: flex;
  flex: 0 1 auto;
  width: 100%;
  max-width: 580px;
  min-width: 0;
}

.scope-control {
  flex: 0 0 112px;
  min-width: 0;
  position: relative;
}

.scope-select {
  appearance: none;
  width: 100%;
  height: 100%;
  padding: 0 29px 0 11px;
  border: 1px solid var(--scope-border);
  border-radius: inherit;
  background: var(--scope-bg);
  color: inherit;
  font: inherit;
  text-overflow: ellipsis;
  cursor: pointer;
}
.scope-select:hover,
.scope-select:focus {
  border-color: var(--scope-hover);
}
.scope-select:focus {
  outline: 2px solid transparent;
  box-shadow: 0 0 0 2px var(--scope-focus);
}
.scope-control:focus-within,
.scope-control:hover { z-index: 1; }
.scope-arrow {
  position: absolute;
  right: 11px;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
  font-size: 12px;
  color: var(--scope-arrow);
}

.search-group .search-input {
  flex: 1 1 auto;
  min-width: 0;
  margin-left: -1px;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}
</style>

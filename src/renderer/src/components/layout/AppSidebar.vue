<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons-vue'
import kiroLogo from '@/assets/kiro-logo.png'
import ThemeModeIcon from '@/components/common/ThemeModeIcon.vue'
import { useSettingsStore } from '@/stores/settings'
import { useUpdateStore } from '@/stores/update'
import { useAppNav } from './useAppNav'
import { useOverflowMenu } from './useOverflowMenu'
import InlineNav from './InlineNav.vue'

const settingsStore = useSettingsStore()
const updateStore = useUpdateStore()
const { items, selectedKeys, selectedGroup, navigate, preparePage, goHome, darkModeLabel, toggleDark } = useAppNav()

const collapsed = computed(() => settingsStore.settings.sidebarCollapsed)

/*
 * 展开着的分组。进入分组里的页面时自动展开它（从别处跳进来也看得到当前在哪一项）；
 * 用户手动收起后不再强行打开，直到下一次跳进这个分组。
 */
const openKeys = ref<string[]>(selectedGroup.value ? [selectedGroup.value] : [])
// 折叠时悬停弹出的菜单独立记录，恢复展开时沿用原分组，不把悬停当成展开操作。
const popupKeys = ref(collapsed.value ? [...openKeys.value] : [])
watch(collapsed, () => { popupKeys.value = [] })
watch(selectedGroup, (group) => {
  const keys = collapsed.value ? popupKeys : openKeys
  if (group && !keys.value.includes(group)) keys.value = [...keys.value, group]
})

const { Menu, failed, loadMenu } = useOverflowMenu(collapsed)
</script>

<template>
  <aside
    class="app-sidebar"
    :class="{ collapsed }"
    :style="{ width: collapsed ? '80px' : '228px' }"
  >
    <div class="sidebar-brand">
      <!-- 点 logo 回主页；点「新版本」角标打开更新弹窗 -->
      <div class="brand-logo-wrap" role="link" :aria-label="$t('app.backHome')" @click="goHome">
        <img class="brand-logo" :src="kiroLogo" alt="Kiro Manager Lite" />
        <span v-if="updateStore.hasUpdate" class="brand-update-badge" @click.stop="updateStore.showModal">
          {{ $t('app.newVersionBadge') }}
        </span>
      </div>
    </div>

    <InlineNav
      v-if="!collapsed"
      v-model:open-keys="openKeys"
      :items="items"
      :selected="selectedKeys[0]"
      :group="selectedGroup"
      @prepare="preparePage"
      @navigate="navigate"
    />
    <Menu
      v-else-if="Menu"
      v-model:open-keys="popupKeys"
      :selected-keys="selectedKeys"
      :inline-collapsed="collapsed"
      mode="inline"
      style="border-inline-end: none; flex: 1 1 auto"
      @click="navigate"
    >
      <template v-for="item in items" :key="item.key">
        <!-- 分组（大模型网关）：自己不跳转，点开是二级菜单；折叠侧栏时二级菜单以浮层弹出 -->
        <Menu.SubMenu v-if="item.children" :key="item.key" :title="item.label">
          <template #icon><component :is="item.icon" /></template>
          <Menu.Item v-for="child in item.children" :key="child.key" @pointerdown.left="preparePage(child.key)" :title="child.label">
            {{ child.label }}
          </Menu.Item>
        </Menu.SubMenu>
        <Menu.Item v-else :key="item.key" @pointerdown.left="preparePage(item.key)" :title="item.label">
          <template #icon><component :is="item.icon" /></template>
          <span>{{ item.label }}</span>
        </Menu.Item>
      </template>
    </Menu>
    <div v-else style="flex: 1 1 auto" :aria-busy="!failed">
      <button v-if="failed" type="button" @click="loadMenu">{{ $t('common.retry') }}</button>
    </div>

    <!-- 自己用 flex 排版，折叠态的居中不依赖 antd 组件的内部结构 -->
    <div class="sidebar-footer">
      <a-tooltip :title="collapsed ? darkModeLabel : ''" placement="right">
        <a-button
          type="text"
          class="footer-btn"
          @click="toggleDark"
        >
          <!-- 显示要切换到的那一边：深色时是太阳，浅色时是月亮，与设置里的主题风格图标同一套 -->
          <template #icon>
            <ThemeModeIcon :mode="settingsStore.isDark ? 'light' : 'dark'" :size="16" class="theme-icon" />
          </template>
          <span v-if="!collapsed">{{ darkModeLabel }}</span>
        </a-button>
      </a-tooltip>
      <a-tooltip :title="collapsed ? $t('app.sidebarExpand') : ''" placement="right">
        <a-button
          type="text"
          class="footer-btn"
          @click="settingsStore.update({ sidebarCollapsed: !collapsed })"
        >
          <template #icon>
            <MenuUnfoldOutlined v-if="collapsed" />
            <MenuFoldOutlined v-else />
          </template>
          <span v-if="!collapsed">{{ $t('app.sidebarCollapse') }}</span>
        </a-button>
      </a-tooltip>
    </div>
  </aside>
</template>


<style scoped>
.brand-logo-wrap {
  position: relative;
  width: 34px;
  height: 34px;
  cursor: pointer;
}

.brand-update-badge {
  position: absolute;
  top: -7px;
  right: -20px;
  z-index: 1;
  padding: 0 5px;
  border: 2px solid var(--kal-sidebar-bg);
  border-radius: 9px;
  color: #fff;
  background: #ff4d4f;
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(255, 77, 79, 0.3);
}
</style>
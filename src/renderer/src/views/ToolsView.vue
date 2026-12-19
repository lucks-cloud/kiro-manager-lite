<script setup lang="ts">
/**
 * 常用工具首页：每个工具一张卡片（图标、标题、简介上下排列、居中），点击进入该工具的二级页面。
 * 工具清单与二级页面路由都在 components/tools/registry。
 */
import { useRouter } from 'vue-router'
import { TOOLS, toolRouteName } from '@/components/tools/registry'

const router = useRouter()

function open(id: string): void {
  void router.push({ name: toolRouteName(id) })
}
</script>

<template>
  <div class="tool-grid">
    <button
      v-for="tool in TOOLS"
      :key="tool.id"
      type="button"
      class="tool-tile"
      @click="open(tool.id)"
    >
      <span class="tile-icon" :style="{ background: tool.color }">
        <component :is="tool.icon" />
      </span>
      <span class="tile-title">{{ tool.title }}</span>
      <span class="tile-desc">{{ tool.desc }}</span>
    </button>
  </div>
</template>

<style scoped>
/*
 * 主体内容定宽 1490px 居中，内容区不够宽时随窗口自然缩窄（与工具二级页面同宽，切换时不跳动）。
 * 卡片定宽自动排列：满宽时一排五张，窄窗口自动减列；卡片少时也不会被拉伸铺满。
 * align-items: stretch 让同一排卡片撑到这一排最高那张的高度，简介长短不一也整齐。
 */
.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  align-items: stretch;
  gap: 16px;
  width: 100%;
  max-width: 1490px;
  margin: 0 auto;
}

/*
 * 用 button 而不是 div：键盘 Tab 可聚焦、回车可进入。
 * 图标、标题、简介上下排列并居中；内容从顶部排起，同一排的图标与标题始终在同一高度，
 * 简介短的卡片多出的高度留在底部。
 */
.tool-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
  min-width: 0;
  height: 100%;
  padding: 22px 18px 20px;
  border: 1px solid var(--kal-border);
  border-radius: 12px;
  background: var(--kal-card-bg);
  color: inherit;
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.16s ease;
}
.tool-tile:is(:hover, :focus-visible) {
  outline: none;
  border-color: var(--kal-primary);
}
.tool-tile:is(:hover, :focus-visible) .tile-title {
  color: var(--kal-primary);
}

.tile-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-bottom: 2px;
  border-radius: 50%;
  color: #fff;
  font-size: 24px;
}

/* 标题与简介都完整显示，放不下就换行，不做省略 */
.tile-title {
  transition: color 0.16s ease;
  max-width: 100%;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.tile-desc {
  max-width: 100%;
  color: var(--kal-muted);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
</style>

<script setup lang="ts">
/**
 * 常用工具的二级页面：顶部「← 常用工具 / 当前工具」返回条，下面是该工具的卡片本体。
 *
 * 各工具共用这一个视图，靠路由 meta.toolId 决定显示哪个（路由由 components/tools/registry 生成）。
 * 工具正文按需加载，离开页面即卸载，工具内部的轮询、测速随之停止。
 */
import { computed, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import { findTool } from '@/components/tools/registry'

const route = useRoute()
const router = useRouter()

const tool = computed(() => findTool(route.meta.toolId))
/** 换了工具就换一份异步组件；模板里再按 id 加 key，保证旧工具完整卸载 */
const body = computed(() => (tool.value ? defineAsyncComponent(tool.value.load) : null))

/** 固定回到工具首页，而不是浏览器后退：从协议链接直接打开时没有上一页可退 */
function back(): void {
  void router.push({ name: 'tools' })
}
</script>

<template>
  <div class="tool-detail">
    <div class="detail-head">
      <a-button type="text" size="small" class="back-btn" @click="back">
        <template #icon><ArrowLeftOutlined /></template>
        {{ $t('tools.toolsHome') }}
      </a-button>
      <template v-if="tool">
        <span class="crumb-sep">/</span>
        <span class="crumb-current">{{ tool.title }}</span>
      </template>
    </div>

    <component :is="body" v-if="tool && body" :key="tool.id" />
    <a-result
      v-else
      status="404"
      :title="$t('tools.notFoundTitle')"
      :sub-title="$t('tools.notFoundDesc')"
    >
      <template #extra>
        <a-button type="primary" @click="back">{{ $t('tools.backToTools') }}</a-button>
      </template>
    </a-result>
  </div>
</template>

<style scoped>
/* 主体内容定宽 1490px 居中，内容区不够宽时随窗口自然缩窄（与工具首页同宽） */
.tool-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 1490px;
  margin: 0 auto;
}
.detail-head { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 13px; }
/* 返回按钮贴左对齐卡片边缘：抵消文字按钮自带的左内边距 */
.back-btn { margin-left: -7px; color: var(--kal-muted); }
.back-btn:hover { color: var(--kal-primary); }
.crumb-sep { color: var(--kal-muted); }
.crumb-current { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
</style>

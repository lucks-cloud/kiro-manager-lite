<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { HistoryOutlined } from '@ant-design/icons-vue'
import { handleMarkdownClick, renderMarkdown } from '@/utils/markdown'
import { bodyPopupContainer } from '@/utils/ui'

defineProps<{ repoUrl: string }>()
const open = defineModel<boolean>('open', { required: true })
const article = ref<HTMLElement>()
const html = ref('')
const loading = ref(false)
const failed = ref(false)

async function loadChangelog(): Promise<void> {
  if (html.value || loading.value) return
  loading.value = true
  failed.value = false
  try {
    // 与客户端一起打包，首次打开才加载。弹窗标题已经显示了文档的一级标题。
    const { default: source } = await import('../../../../../CHANGELOG.md?raw')
    html.value = await renderMarkdown(source.replace(/^# .*\r?\n/, ''), { breaks: false })
    failed.value = !html.value
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

watch(open, visible => {
  if (visible) void loadChangelog()
})

// 使用渲染后的标题，兼容旧版本中带链接的版本号。
const headings = computed(() => Array.from(article.value?.querySelectorAll('h2') ?? []))
const versions = computed(() => headings.value.map((heading, value) => ({
  value,
  label: heading.textContent.trim().replace(/^\[([^\]]+)\]/, '$1')
})))

function jumpToVersion(index: number): void {
  const heading = headings.value[index]
  if (article.value && heading) article.value.scrollTop = heading.offsetTop
}
</script>

<template>
  <a-modal v-model:open="open" :width="820" centered destroy-on-close :footer="null">
    <template #title>
      <div class="changelog-title">
        <HistoryOutlined />
        {{ $t('app.aboutChangelog') }}
        <a-select
          v-if="versions.length"
          class="version-jump"
          size="middle"
          :value="null"
          :options="versions"
          :placeholder="$t('app.aboutJumpVersion')"
          :aria-label="$t('app.aboutJumpVersion')"
          :get-popup-container="bodyPopupContainer"
          show-search
          option-filter-prop="label"
          @select="jumpToVersion"
        />
      </div>
    </template>
    <div v-if="failed" class="stage" role="alert">
      {{ $t('app.aboutChangelogFailed') }}
      <a-button @click="loadChangelog">{{ $t('common.retry') }}</a-button>
    </div>
    <div v-else-if="loading" class="stage" role="status">
      <a-spin />{{ $t('common.loading') }}
    </div>
    <article
      v-else-if="html"
      ref="article"
      class="changelog"
      tabindex="0"
      :aria-label="$t('app.aboutChangelog')"
      @click="handleMarkdownClick($event, repoUrl + '/blob/main/')"
      v-html="html"
    />
  </a-modal>
</template>

<style scoped>
.changelog-title {
  display: flex;
  align-items: center;
  gap: 8px;
  /* 和弹窗右上角的关闭按钮保持同一中心线。 */
  margin: -8px 36px 0 0;
  min-height: 32px;
}
.version-jump { width: 224px; max-width: 55%; margin-left: auto; font-weight: 400; }
.version-jump :deep(.ant-select-selection-placeholder) { color: var(--kal-muted); }
.stage, .changelog { height: min(680px, 70vh); margin-top: 16px; }
.stage { display: flex; align-items: center; justify-content: center; gap: 12px; }
.changelog {
  position: relative;
  overflow: auto;
  overscroll-behavior: contain;
  padding-right: 14px;
  line-height: 1.8;
  overflow-wrap: anywhere;
  user-select: text;
}
.changelog:focus-visible { outline: 2px solid var(--kal-primary); outline-offset: 3px; }
.changelog :deep(h2) {
  margin: 24px 0 12px;
  padding-top: 16px;
  border-top: 1px solid var(--kal-border);
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}
.changelog :deep(h2:first-of-type) { margin-top: 14px; }
.changelog :deep(h3) { margin: 20px 0 8px; font-size: 16px; }
.changelog :deep(h4) { margin: 14px 0 6px; font-size: 14px; }
.changelog :deep(p) { margin: 0 0 8px; }
.changelog :deep(> p:first-child) { color: var(--kal-muted); font-size: 13px; }
.changelog :deep(ul), .changelog :deep(ol) { margin: 0 0 8px; padding-left: 22px; }
.changelog :deep(li) { margin: 5px 0; }
.changelog :deep(li::marker), .changelog :deep(a) { color: var(--kal-primary); }
.changelog :deep(a:hover) { text-decoration: underline; }
.changelog :deep(code) { padding: 2px 5px; border-radius: 4px; background: var(--kal-code-bg); }
.changelog :deep(pre) { overflow: auto; }
.changelog :deep(blockquote) { margin: 12px 0; padding-left: 12px; border-left: 3px solid var(--kal-border); }
</style>

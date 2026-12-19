<script setup lang="ts">
/**
 * 测活的「响应结果」面板：标题 + 流式回复，测完（成功、失败、中止都算）右上角出现「查看完整响应」，
 * 点开能看到每一次向 Kiro 官方发出的请求拿到的原样返回（状态、响应头、响应体或逐帧事件）。
 * 账号测活与 API Key 测活共用。
 */
import { computed, createTextVNode, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { CopyOutlined, FileSearchOutlined } from '@ant-design/icons-vue'
import ChatAttemptHeader from './ChatAttemptHeader.vue'
import ChatFrameList, { type FrameView } from './ChatFrameList.vue'
import ChatAttemptList from './ChatAttemptList.vue'
import { t } from '@/i18n'
import type { ChatRawAttempt, ChatRawTrace } from '@shared/types'

const props = defineProps<{
  /** 已收到的回复文本 */
  output: { readonly value: string }
  running: boolean
  /** 还没有回复文本时显示的灰色提示 */
  hint: string
  /** 全部尝试的原始返回；没有（还没测、或在发请求前就失败了）时不显示按钮 */
  raw?: ChatRawTrace | null
}>()

const open = ref(false)
/** 事件帧的查看方式：精简（折叠文本帧）/ 逐帧列表 / 整段 JSON */
const view = ref<FrameView>('brief')

const attempts = computed<ChatRawAttempt[]>(() => props.raw?.attempts ?? [])
// 只更新这一个文本节点，保留滚动容器、面板头和原始响应弹窗。
const hasOutput = computed(() => !!props.output.value)
const OutputText = () => createTextVNode(props.output.value)
/** 没出字就结束了（失败、中止）：正文位置直接列每一次请求的结果，它本身就是这次测活的响应 */
const showAttempts = computed(
  () => !props.running && !hasOutput.value && attempts.value.length > 0
)
/** 打开时展开的那一次：默认是最后一次（它决定了这次测活的结论），点失败列表时是被点的那次 */
const activeKeys = ref<number[]>([])
let pendingKey: number | null = null
watch(open, (value) => {
  if (!value) return
  const index = pendingKey ?? attempts.value.length - 1
  pendingKey = null
  activeKeys.value = index >= 0 ? [index] : []
})

/** 打开弹窗并展开第 index 次请求 */
function showAttempt(index: number): void {
  pendingKey = index
  open.value = true
}

/** 凭证头默认打码：只留末 4 位，保留 Bearer 前缀 */
function maskAuth(value: string): string {
  return value.replace(/^(Bearer\s+)?(.*)$/i, (_m, scheme: string | undefined, token: string) =>
    `${scheme ?? ''}${token.length > 8 ? `****${token.slice(-4)}` : '****'}`
  )
}

const isAuthHeader = (name: string): boolean => /^authorization$/i.test(name)

/** 已点击、明文显示凭证的请求序号；弹窗每次打开都重新全部隐藏 */
const revealed = ref(new Set<number>())
watch(open, (value) => {
  if (value) revealed.value = new Set()
})
function toggleReveal(index: number): void {
  const next = new Set(revealed.value)
  next.has(index) ? next.delete(index) : next.add(index)
  revealed.value = next
}

/** 请求头逐行；凭证那一行单独标出来，模板里让它可点击切换明文 / 打码 */
function requestHeaderRows(
  attempt: ChatRawAttempt,
  index: number
): { name: string; value: string; auth: boolean }[] {
  const show = revealed.value.has(index)
  return Object.entries(attempt.requestHeaders ?? {}).map(([name, value]) => {
    const auth = isAuthHeader(name)
    return { name, value: auth && !show ? maskAuth(value) : value, auth }
  })
}

function headerLines(headers: Record<string, string>): string {
  return Object.entries(headers)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n')
}

/** 非 2xx 的响应体：是 JSON 就排版一下，否则原样 */
function prettyBody(body: string): string {
  try {
    return JSON.stringify(JSON.parse(body), null, 2)
  } catch {
    return body
  }
}

/** 弹窗顶部一句话结论 */
const summary = computed(() => {
  const list = attempts.value
  if (!list.length) return ''
  const last = list[list.length - 1]
  const result =
    last.outcome === 'success'
      ? t('components.testSummarySuccess')
      : last.outcome === 'cancelled'
        ? t('components.testSummaryCancelled')
        : t('components.testSummaryError', { error: last.error ?? t('components.testUnknownReason') })
  return list.length > 1 ? t('components.testSummaryMulti', { count: list.length, result }) : result
})

function copyAll(): void {
  if (!props.raw) return
  // 没点开眼睛的那几次，复制出去的凭证同样打码
  const safe: ChatRawTrace = {
    attempts: attempts.value.map((attempt, index) => {
      if (revealed.value.has(index)) return attempt
      const headers: Record<string, string> = {}
      for (const [name, value] of Object.entries(attempt.requestHeaders ?? {})) {
        headers[name] = isAuthHeader(name) ? maskAuth(value) : value
      }
      return { ...attempt, requestHeaders: headers }
    })
  }
  window.api.writeClipboard(JSON.stringify(safe, null, 2))
  message.success(t('components.testCopied'))
}
</script>

<template>
  <div class="panel">
    <div class="panel-head">
      <span class="panel-title">{{ $t('components.testPanelTitle') }}</span>
      <a-button
        v-if="attempts.length && !running"
        type="link"
        size="small"
        class="panel-action"
        @click="open = true"
      >
        <template #icon><FileSearchOutlined /></template>
        {{ $t('components.testViewRaw') }}
      </a-button>
    </div>
    <div class="panel-body">
      <div v-if="hasOutput" class="output-text"><OutputText /></div>
      <ChatAttemptList v-else-if="showAttempts" :attempts="attempts" @select="showAttempt" />
      <div v-else class="muted">{{ hint }}</div>
      <span v-if="running" class="cursor" />
    </div>
  </div>

  <a-modal v-model:open="open" :title="$t('components.testRawTitle')" centered :width="900" :footer="null">
    <div class="raw">
      <div class="raw-top muted">{{ summary }}</div>

      <a-collapse v-model:active-key="activeKeys">
        <a-collapse-panel v-for="(attempt, i) in attempts" :key="i">
          <template #header>
            <ChatAttemptHeader :attempt="attempt" :index="i" />
          </template>

          <div class="raw-meta mono">POST {{ attempt.url }}</div>
          <a-alert
            v-if="attempt.error && attempt.outcome !== 'success'"
            :type="attempt.outcome === 'cancelled' ? 'info' : 'error'"
            :message="attempt.error"
            show-icon
            class="raw-error"
          />
          <div class="raw-section">{{ $t('components.testRequestHeaders') }}</div>
          <div class="raw-pre mono">
            <template v-if="requestHeaderRows(attempt, i).length">
              <div v-for="row in requestHeaderRows(attempt, i)" :key="row.name" class="hdr-row">
                <template v-if="row.auth">
                  {{ row.name }}:
                  <a-tooltip :title="revealed.has(i) ? $t('components.testHideAuth') : $t('components.testShowAuth')">
                    <span class="auth-value" role="button" @click="toggleReveal(i)">{{ row.value }}</span>
                  </a-tooltip>
                </template>
                <template v-else>{{ row.name }}: {{ row.value }}</template>
              </div>
            </template>
            <template v-else>{{ $t('components.parenNone') }}</template>
          </div>

          <!-- 连接都没建立（网络错误、超时、发出前就中止）：没有任何官方返回可看 -->
          <div v-if="!attempt.status" class="muted raw-note">
            {{ $t('components.testNoResponseNote') }}
          </div>

          <template v-else>
            <div class="raw-section">{{ $t('components.testResponseHeaders') }}</div>
            <pre class="raw-pre mono">{{ headerLines(attempt.headers) || $t('components.parenNone') }}</pre>

            <template v-if="attempt.body !== undefined">
              <div class="raw-section">{{ $t('components.testResponseBody') }}</div>
              <pre class="raw-pre mono">{{ attempt.body ? prettyBody(attempt.body) : $t('components.parenEmpty') }}</pre>
            </template>

            <ChatFrameList v-else v-model="view" :frames="attempt.frames" :truncated="attempt.truncated" />
          </template>
        </a-collapse-panel>
      </a-collapse>
    </div>

    <a-space style="width: 100%; justify-content: flex-end; margin-top: 16px">
      <a-button @click="copyAll">
        <template #icon><CopyOutlined /></template>
        {{ $t('components.testCopyJson') }}
      </a-button>
      <a-button type="primary" @click="open = false">{{ $t('common.close') }}</a-button>
    </a-space>
  </a-modal>
</template>

<style scoped>
/* 灰底整块是一个面板：顶部一行标题 + 右侧按钮，下面才是滚动的回复正文 */
.panel {
  border-radius: 10px;
  background: var(--kal-block-bg);
  font-size: 13px;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  padding: 4px 8px 0 12px;
}
.panel-title { font-weight: 600; }
.panel-action { padding: 0 4px; }
.panel-body {
  min-height: 92px;
  max-height: 230px;
  overflow: auto;
  padding: 4px 12px 10px;
  line-height: 1.8;
}
.output-text { white-space: pre-wrap; word-break: break-word; }
.muted { color: var(--kal-muted); }

/* 流式进行中的光标 */
.cursor {
  display: inline-block;
  width: 7px;
  height: 14px;
  vertical-align: text-bottom;
  background: var(--kal-primary);
  animation: blink 1s steps(2, start) infinite;
}
@keyframes blink { to { visibility: hidden; } }

.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.raw { max-height: 64vh; overflow: auto; padding-right: 4px; }
.raw-top { margin-bottom: 10px; font-size: 13px; }
.raw-meta { font-size: 12px; word-break: break-all; color: var(--kal-muted); }
.raw-error { margin-top: 8px; }
.raw-section { margin: 12px 0 6px; font-weight: 600; }
.raw-pre {
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--kal-block-bg);
  font-size: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-all;
}
/* 请求头逐行；凭证值可点击切换明文 / 打码，悬停高亮 */
.hdr-row { white-space: pre-wrap; word-break: break-all; }
.auth-value {
  cursor: pointer;
  border-radius: 4px;
  padding: 0 2px;
  transition: background-color 0.2s, color 0.2s;
}
.auth-value:hover {
  color: var(--kal-primary);
  background: color-mix(in srgb, var(--kal-primary) 12%, transparent);
}
.raw-note { margin-top: 8px; font-size: 12px; }
</style>

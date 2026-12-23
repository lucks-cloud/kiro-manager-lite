import { useLayoutEffect, useState } from 'react'
import { reaction } from 'mobx'
import { cell, snapshot, derive } from '@/state/cell'
import { message } from 'antd'
import { formatCredits } from '@/utils/format'
import { withDefaultEffort, type CascaderModel } from '@/utils/models'
import { uiVisible, visibleSubscription } from '@/utils/visibleInterval'
import { buildModelRequestFields } from '@shared/modelSchema'
import type { ChatRawTrace, ChatTestChunk, ChatTestResult } from '@shared/types'
import { t } from '@/i18n'

/** 默认提示词：按当前界面语言取，打开弹窗、换测试对象时填进输入框 */
const defaultMessage = (): string => t('app.chatTestDefaultPrompt')

/** 完成通知先于最后一批增量到达时，只从本次响应的可读文本帧补齐思考内容。 */
function thinkingFromTrace(raw?: ChatRawTrace): string {
  let text = ''
  for (const { type, payload } of raw?.attempts.at(-1)?.frames ?? []) {
    if (type !== 'reasoningContentEvent' || !payload || typeof payload !== 'object') continue
    const data = 'reasoningContentEvent' in payload ? payload.reasoningContentEvent : payload
    if (data && typeof data === 'object' && 'text' in data && typeof data.text === 'string') text += data.text
  }
  return text
}

interface ChatTestOptions {
  /** 订阅主进程按 requestId 推来的流式片段，返回退订函数 */
  onChunk: (handler: (chunk: ChatTestChunk) => void) => () => void
  /** 取消一次进行中的请求 */
  cancelRequest: (requestId: string) => void
  /** 结果摘要的开头，如「账号可用」 */
  okLabel: string
}

export function useChatTest(options: ChatTestOptions) {
  const [chat] = useState(() => createChatSession(options))
  useLayoutEffect(() => chat.attach(), [chat])
  return chat
}

// 对话流在同一挂载周期内共用请求编号、待合并的文本和取消状态。
function createChatSession(options: ChatTestOptions) {
  const models = snapshot<CascaderModel[]>([])
  const modelsLoading = cell(true)
  const modelsError = cell('')
  const input = cell(defaultMessage())

  const running = cell(false)
  // 传给面板的是稳定对象。只有正文读取 value，父弹窗不用跟着每次出字重绘。
  const output = cell('')
  const thinking = cell('')
  const thinkingDone = cell(false)
  const result = snapshot<ChatTestResult | null>(null)
  /** 官方原始返回：成功、失败、中止都有，和 result 分开存 */
  const rawTrace = snapshot<ChatRawTrace | null>(null)
  const error = cell('')
  const requestId = cell('')

  /** [模型 id] 或 [模型 id, 档位]；只选模型表示用上游默认档位 */
  const selection = snapshot<string[]>([])
  const modelId = derive(() => selection.value[0] ?? '')
  const selectedModel = derive(() => models.value.find((m) => m.id === modelId.value))
  const effortLevel = derive(() => selection.value[1])

  /**
   * 按所选模型的 schema 拼出请求字段。
   * 没选档位就不带这个字段 —— 上游对「本无该选项的模型」带上它会直接 400。
   */
  const requestFields = derive(() => buildModelRequestFields(selectedModel.value?.effort, effortLevel.value))

  /** 模型列表就绪后再开放表单。 */
  const ready = derive(() => !modelsLoading.value && !modelsError.value && models.value.length > 0)

  /** 记录被取消的 requestId。准备阶段可能正在续期，真正发起请求前需再检查取消状态。 */
  const cancelledId = cell('')

  function isCancelled(id: string): boolean {
    return !!id && id === cancelledId.value
  }

  // 每帧只发布一次。窗口隐藏时仍按原顺序收字，恢复、结束或中止无需等下一帧。
  let outputId = ''
  let pending = ''
  let pendingThinking = ''
  let frame: number | undefined
  function stopFrame(): void {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
  }
  function publish(): void {
    stopFrame()
    if (pendingThinking) {
      thinking.value += pendingThinking
      pendingThinking = ''
    }
    if (pending) {
      output.value += pending
      pending = ''
    }
  }
  function resetThinking(): void {
    pendingThinking = ''
    thinking.value = ''
    thinkingDone.value = false
  }
  function resetOutput(id = ''): void {
    stopFrame()
    resetThinking()
    pending = ''
    outputId = id
    output.value = ''
  }
  function attach() {
    const offVisibility = visibleSubscription(() => stopFrame, publish)
    const stop = reaction(
      () => running.value,
      (active) => {
        if (!active) {
          publish()
          const final = result.value
          if (outputId && final) {
            output.value = final.text
            // 重试的重置通知也可能晚到，字数相同的两轮思考仍要以最终响应为准。
            const retried = (final.raw?.attempts.length ?? 0) > 1
            if (retried || thinking.value.length < (final.thinkingChars ?? 0)) {
              const restored = thinkingFromTrace(final.raw)
              if (restored.length === (final.thinkingChars ?? 0) || restored.length > thinking.value.length) {
                thinking.value = restored
              }
            }
          }
          outputId = ''
        }
      }
    )

    const offChunk = options.onChunk((chunk) => {
      if (!outputId || chunk.requestId !== outputId) return
      if (!('delta' in chunk)) {
        if (chunk.kind === 'thinkingReset') {
          resetThinking()
        } else {
          publish()
          thinkingDone.value = true
        }
        return
      }
      if (!chunk.delta) return
      if (chunk.kind === 'thinking') {
        thinkingDone.value = false
        pendingThinking += chunk.delta
      } else {
        pending += chunk.delta
      }
      if (frame !== undefined || !uiVisible()) return
      const scheduled = requestAnimationFrame(() => {
        if (frame !== scheduled) return
        frame = undefined
        publish()
      })
      frame = scheduled
    })
    // 弹窗被卸载（关闭、离开页面）时还在跑，就把请求一并取消，不让它在后台继续跑完
    return () => {
      stop()
      // 点关闭时 close() 已经取消过一次，这里不重复发
      if (running.value && !isCancelled(requestId.value)) cancel()
      requestId.value = ''
      offChunk()
      offVisibility()
      resetForTarget()
      models.value = []
    }
  }

  /** 写入拉回来的模型列表，并校正当前选择 */
  function applyModels(list: CascaderModel[]): void {
    models.value = list
    // 保持已选模型，否则落到第一个候选（官方列表首项是 auto）
    const kept = selectedModel.value
    if (!kept) {
      const first = models.value[0]
      // 首个候选同样要补上默认档位，保证「显示的」就是「发出去的」
      selection.value = first ? withDefaultEffort(models.value, [first.id]) : []
    } else if (effortLevel.value && !kept.effort?.options.includes(effortLevel.value)) {
      // 档位失效时回退到新 schema 的默认档位。
      selection.value = withDefaultEffort(models.value, [kept.id])
    }
  }

  /** 换了测试对象：清掉上一轮的输出、结果与选择，输入框回到默认提示词 */
  function resetForTarget(): void {
    resetOutput()
    result.value = null
    rawTrace.value = null
    error.value = ''
    input.value = defaultMessage()
    selection.value = []
  }

  /**
   * 发送前的校验与重置：没填内容或没选模型就提示并返回 null；
   * 否则进入运行态、清空上一轮结果，生成本次的 requestId（前缀-时间戳），返回要发送的文本。
   */
  function beginRun(requestPrefix: string): string | null {
    if (running.value) return null
    const text = input.value
    if (!text.trim()) {
      message.warning(t('app.chatTestInputRequired'))
      return null
    }
    if (!modelId.value) {
      message.warning(t('app.chatTestModelRequired'))
      return null
    }

    running.value = true
    result.value = null
    rawTrace.value = null
    error.value = ''
    requestId.value = `${requestPrefix}-${Date.now()}`
    resetOutput(requestId.value)
    return text
  }

  const resultSummary = derive(() => {
    const r = result.value
    if (!r) return ''
    const credits = r.credits != null && r.credits > 0 && r.credits < 0.01 ? '<0.01' : formatCredits(r.credits, true)
    const parts = [
      t('app.labelValue', { label: options.okLabel, value: `${t('keysUi.creditsConsumed')} ${credits}` }),
      t('app.chatTestFirstByte', { ms: r.firstByteMs }),
      t('app.chatTestTotalTime', { ms: r.totalMs }),
      t('app.chatTestChars', { count: r.text.length })
    ]
    if (r.thinkingChars) parts.push(t('app.chatTestThinkingChars', { count: r.thinkingChars }))
    return parts.join(' · ')
  })

  function cancel(): void {
    if (!requestId.value || isCancelled(requestId.value)) return
    publish()
    outputId = ''
    cancelledId.value = requestId.value
    options.cancelRequest(requestId.value)
  }

  return {
    attach,
    models,
    modelsLoading,
    modelsError,
    input,
    running,
    output,
    thinking,
    thinkingDone,
    result,
    rawTrace,
    error,
    requestId,
    selection,
    modelId,
    selectedModel,
    requestFields,
    ready,
    resultSummary,
    applyModels,
    resetForTarget,
    beginRun,
    cancel,
    isCancelled
  }
}

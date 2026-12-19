import { FALLBACK_MODEL_IDS } from '../shared/proxyModels'
import type { KiroModelInfo, ProxyConfig } from '../shared/types'
import { getProxyCodexTemplate, viewProxyModels } from './store'

type HealthCounts = readonly [accounts: number, availableAccounts: number]

export function publicCounts(local: () => HealthCounts): HealthCounts {
  return local()
}

type PublicFormat = 'openai' | 'gemini' | 'codex'
type CatalogConfig = Pick<ProxyConfig, 'defaultModel' | 'defaultEffort'>

/**
 * Codex 请求 /v1/models?client_version=… 时要的是它自己的「模型目录」格式
 * （{ models: [{ slug, base_instructions, ... }] }），不是 OpenAI 的模型列表。
 *
 * 目录每次按「当前缓存的模型列表」现拼：刷新模型后 Codex 重启即可看到新模型，
 * 不用重新点「一键写入」。模板（系统提示等）来自写入时从本机 Codex 取的那一条；
 * 没写入过 Codex 就没有模板，返回 null 退回普通列表。
 */
async function codexCatalog(config: CatalogConfig): Promise<unknown | null> {
  const template = getProxyCodexTemplate()
  if (!template) return null
  const { buildCodexCatalog } = await import('./proxyClients')
  return buildCodexCatalog(template, currentModels(), {
    model: config.defaultModel,
    effort: config.defaultEffort
  })
}

/** 当前可用的模型：优先用从账号拉回的列表，没拉过时用兜底表 */
function currentModels(): readonly KiroModelInfo[] {
  return viewProxyModels() ?? FALLBACK_MODEL_IDS.map((modelId) => ({ modelId }))
}

/**
 * 模型系列，给按系列分组显示的客户端用：
 * 认得的几个大系列直接归类，其余取 id 的前两段（deepseek-3.2 → deepseek-3）。
 */
function modelFamily(id: string): string {
  const lower = id.toLowerCase()
  if (lower === 'auto') return 'auto'
  if (lower.includes('opus')) return 'claude-opus'
  if (lower.includes('sonnet')) return 'claude-sonnet'
  if (lower.includes('haiku')) return 'claude-haiku'
  if (lower.includes('glm')) return 'glm'
  return lower.split(/[.-]/).slice(0, 2).join('-') || lower
}

/** /v1/models 同时返回模型标识与客户端所需的能力信息，推理能力按各个模型单独标注。 */
function modelEntry(model: KiroModelInfo, created: number): Record<string, unknown> {
  const id = model.modelId
  const name = model.modelName || id
  const context = model.maxInputTokens ?? 200_000
  const output = model.maxOutputTokens ?? 64_000
  /*
   * 没有这个字段 ≠ 只支持文本：已缓存的模型列表里可能没存它。
   * Kiro 的对话模型全都收图片，缺省按「文本 + 图片」给，
   * 否则缓存列表没刷新过的用户，客户端会以为所有模型都不能传图。
   */
  const inputTypes = model.inputTypes?.length ? model.inputTypes : ['TEXT', 'IMAGE']
  const image = inputTypes.includes('IMAGE')
  const efforts = model.effort?.options ?? []
  const reasoning = efforts.length > 0
  const inputModalities = ['text', ...(image ? ['image'] : [])]

  return {
    id,
    object: 'model',
    created,
    owned_by: 'kiro',
    name,
    display_name: name,
    model_name: name,
    description: model.description ?? '',
    family: modelFamily(id),
    // 上游不给发布日期；models.dev 的 schema 里有这个键（OpenCode 按它排序），留空而不是省略
    release_date: '',

    // 上限：几种风格各给一份，值相同
    context_length: context,
    max_tokens: output,
    max_input_tokens: context,
    max_output_tokens: output,
    limit: { context, input: context, output },

    // 能力（models.dev 风格）
    attachment: image,
    reasoning,
    temperature: true,
    tool_call: true,
    // 推理内容放在哪个字段里回给客户端：我们的 OpenAI 流式用 reasoning_content
    interleaved: reasoning ? { field: 'reasoning_content' } : false,
    modalities: { input: inputModalities, output: ['text'] },
    capabilities: {
      temperature: true,
      reasoning,
      attachment: image,
      toolcall: true,
      input: { text: true, audio: false, image, video: false, pdf: false },
      output: { text: true, audio: false, image: false, video: false, pdf: false },
      // 和顶层 interleaved 同一个值：推理模型给 { field }，告诉客户端推理内容在哪个字段
      interleaved: reasoning ? { field: 'reasoning_content' } : false
    },
    // 走的是账号的积分，不按 token 计价；给 0 而不是省略，免得客户端显示「未知价格」
    cost: { input: 0, output: 0, cache_read: 0, cache_write: 0 },

    // Kiro 自己的字段
    inputTypes,
    rateMultiplier: model.rate ?? null,
    rateUnit: model.rateUnit ?? 'Credit',
    supportsThinking: reasoning,
    supportsPromptCaching: model.promptCaching ?? false,
    ...(reasoning
      ? {
          thinkingEfforts: efforts,
          defaultThinkingEffort: model.effort?.default ?? null,
          // 档位在 additionalModelRequestFields 里的位置：Claude 系 output_config，GPT 系 reasoning
          thinkingSchemaPath: model.effort?.path[0] ?? null
        }
      : {}),

    // 部分 OpenAI SDK 反序列化所需的兼容字段。
    permission: [],
    root: id,
    parent: null
  }
}

/**
 * OpenAI 风格的模型列表。
 *
 * 列表中每个模型只展示一次。
 * Claude Code 所用的模型别名由 mapProxyModel 在请求时解析。
 */
function modelList(created = Math.floor(Date.now() / 1000)): unknown {
  return { object: 'list', data: currentModels().map((model) => modelEntry(model, created)) }
}

/** Gemini 的模型列表：name 要带 models/ 前缀，SDK 按它去拼 generateContent 的路径 */
function geminiModelList(): unknown {
  return {
    // auto 也列出来：Gemini 客户端点 models/auto 时照样能用（交给 Kiro 选）
    models: currentModels().map((model) => ({
      name: `models/${model.modelId}`,
      baseModelId: model.modelId,
      // Google 的 Model 资源必有这个字段；上游没有版本概念，固定给 001
      version: '001',
      displayName: model.modelName || model.modelId,
      description: model.description ?? '',
      inputTokenLimit: model.maxInputTokens ?? 200_000,
      outputTokenLimit: model.maxOutputTokens ?? 64_000,
      supportedGenerationMethods: ['generateContent', 'streamGenerateContent']
    }))
  }
}

export async function publicModelBody(
  format: PublicFormat,
  config: CatalogConfig,
  created = Math.floor(Date.now() / 1000)
): Promise<Buffer> {
  const catalog = format === 'codex' ? await codexCatalog(config) : null
  return Buffer.from(JSON.stringify(catalog ?? (format === 'gemini' ? geminiModelList() : modelList(created))))
}

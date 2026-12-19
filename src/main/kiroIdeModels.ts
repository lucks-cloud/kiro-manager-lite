import { relayDisplayName } from '../shared/relayModels'
import { TARGET_PROTOCOLS } from './clientList'
import type { KiroModelInfo, RelayProvider } from '../shared/types'

type Model = { modelId: string; modelName?: string }
export type Catalog = { models: Model[]; defaultModel?: Model; nextToken?: string }

function label(prefix: string, name: string): string {
  const text = name.trim()
  const first = text.slice(0, prefix.length)
  const next = text.charAt(prefix.length)
  return first.toLowerCase() === prefix.toLowerCase() && (!next || /\s/.test(next))
    ? text : prefix + ' ' + text
}

// Preserve pagination, prices, native effort schemas and any new fields added by Kiro.
export function localCatalog(catalog: Catalog): Catalog {
  if (!Array.isArray(catalog.models)) throw new Error('Invalid ListAvailableModels response')
  const rename = (model: Model) => ({
    ...model, modelName: label('Kiro', model.modelName?.trim() || (model.modelId === 'auto' ? 'Auto' : model.modelId))
  })
  return {
    ...catalog, models: catalog.models.map(rename),
    ...(catalog.defaultModel?.modelName ? { defaultModel: rename(catalog.defaultModel) } : {})
  }
}

export function cachedCatalog(models: KiroModelInfo[], preferred: string): Catalog | undefined {
  const first = models[0]
  if (!first) return
  const modelId = models.some(m => m.modelId === preferred) ? preferred : first.modelId
  return localCatalog({
    defaultModel: { modelId },
    models: models.map(m => ({
      modelId: m.modelId, modelName: m.modelName, description: m.description,
      rateMultiplier: m.rate, rateUnit: m.rateUnit, supportedInputTypes: m.inputTypes,
      tokenLimits: { maxInputTokens: m.maxInputTokens, maxOutputTokens: m.maxOutputTokens },
      additionalModelRequestFieldsSchema: effortSchema(m.effort?.path[0], m.effort?.options, m.effort?.default)
    }))
  })
}

function effortSchema(group?: string, levels?: string[], preferred?: string) {
  if (!group || !levels?.length) return
  const fallback = levels.includes('medium') ? 'medium' : levels[0]
  const effort = { type: 'string', enum: levels, default: preferred ?? fallback }
  const field = group === 'effort' ? effort : { type: 'object', properties: { effort } }
  return { type: 'object', properties: { [group]: field } }
}

export const ideProtocols = TARGET_PROTOCOLS.kiroIde

export function relayCatalog(provider: RelayProvider): Catalog | undefined {
  const protocol = ideProtocols.find(p => provider.protocols.includes(p))
  const first = provider.models[0]
  if (!protocol || !first) return
  const models = provider.models.map(m => ({
    modelId: m.id,
    modelName: relayDisplayName(m.id, m.name),
    description: `${provider.name} · ${m.id}`,
    supportedInputTypes: m.images === false ? ['TEXT'] : ['TEXT', 'IMAGE'],
    tokenLimits: { maxInputTokens: m.contextWindow || 200000, maxOutputTokens: m.maxOutputTokens || 64000 },
    additionalModelRequestFieldsSchema: effortSchema(protocol === 'anthropic' ? 'output_config' : 'reasoning', m.efforts)
  }))
  const modelId = models.find(m => m.modelId === provider.defaultModel)?.modelId ?? first.id
  return { models, defaultModel: { modelId } }
}

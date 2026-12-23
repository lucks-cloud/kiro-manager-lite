import type { KeyEntry } from './types'

/** 跨区域的额度和测活结果不能复用。仅修改调用方提供的独立行。 */
export function changeKeyRegion(entry: KeyEntry, region: string): void {
  entry.region = region
  for (const field of [
    'subscription', 'tier', 'modelCount', 'usedCredits', 'totalCredits', 'baseUsedCredits', 'baseTotalCredits',
    'bonusUsedCredits', 'bonusTotalCredits', 'bonuses', 'nextResetAt', 'email', 'userId',
    'lastCheckedAt', 'lastError', 'lastChatError', 'lastChatCheckedAt'
  ] as const) delete entry[field]
}

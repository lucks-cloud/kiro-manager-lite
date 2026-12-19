import { createHash } from 'crypto'
import { errorMessage } from '../shared/errors'
import { listAvailableProfiles, profileRoute, type ProfileOperation } from './kiroApi'
import { serviceRegion } from './kiroEndpoints'
import {
  KIRO_BUILDER_ID_PLACEHOLDER_ARN,
  KIRO_SOCIAL_PROFILE_ARN,
  isSocialLogin
} from './kiroAuth'

/** 账号身份信息：决定请求头与 profileArn 的取法 */
export interface AccountIdentity {
  profileArn?: string
  region?: string
  idp?: string
  authMethod?: string
}

// 只缓存有结果的查询。区域隔离，同一令牌并发查询资料时共享进行中的请求。
const PROFILE_ARN_TTL = 10 * 60 * 1000
const profileArnCache = new Map<string, { arn: string; expires: number }>()
const pendingProfiles = new Map<string, Promise<string[]>>()

export function profileKey(accessToken: string, identity: AccountIdentity): string {
  const token = createHash('sha256').update(accessToken).digest('hex')
  return [token, serviceRegion(identity.region), identity.idp, identity.authMethod].join('|')
}

function lookupProfile(
  key: string,
  accessToken: string,
  region: string | undefined,
  operation: ProfileOperation
): Promise<string[]> {
  // 本地控制面与日常用量刷新不能等待云端操作。
  const route = operation === 'models' || operation === 'chat' ? 'models-chat' : profileRoute(operation) ?? 'local'
  const pendingKey = [route, key].join('|')
  const running = pendingProfiles.get(pendingKey)
  if (running) return running
  const task = listAvailableProfiles(accessToken, region, operation)
    .then((profiles) => {
      const arns = profiles.map((p) => p.trim()).filter((p) => p && p !== KIRO_BUILDER_ID_PLACEHOLDER_ARN)
      const now = Date.now()
      for (const [id, entry] of profileArnCache) {
        if (entry.expires <= now) profileArnCache.delete(id)
      }
      if (arns.length) profileArnCache.set(key, { arn: arns[0], expires: now + PROFILE_ARN_TTL })
      return [...new Set(arns)]
    })
    .finally(() => pendingProfiles.delete(pendingKey))
  pendingProfiles.set(pendingKey, task)
  return task
}

/** 先试本地可用的 ARN。调用方成功即返回，不会执行后面的网络查询。 */
export async function* profileCandidates(
  accessToken: string,
  identity: AccountIdentity,
  operation: ProfileOperation
): AsyncGenerator<string> {
  const stored = identity.profileArn?.trim()
  const social = isSocialLogin({ authMethod: identity.authMethod, provider: identity.idp })
  // 旧数据可能只保存了 Builder ID 的占位符，没有 idp，先按原值请求。
  const saved = stored === KIRO_BUILDER_ID_PLACEHOLDER_ARN && (social || identity.idp === 'Enterprise')
    ? undefined
    : stored
  if (social || identity.idp === 'BuilderId') {
    const fixed = social ? KIRO_SOCIAL_PROFILE_ARN : KIRO_BUILDER_ID_PLACEHOLDER_ARN
    if (saved && saved !== fixed) yield saved
    yield fixed
    return
  }

  // 企业账号可能从旧备份中带入 Builder ID 占位符，需要解析自己的 profile。
  const key = profileKey(accessToken, identity)
  const cached = profileArnCache.get(key)
  const known = cached && cached.expires > Date.now() ? cached.arn : undefined
  if (saved) yield saved
  if (known && known !== saved) yield known

  // 缺少 ARN 或上面的候选被拒，再查询一次。上游返回同一个值时不重复提交。
  if (known && cached === profileArnCache.get(key)) profileArnCache.delete(key)
  const resolved = await lookupProfile(key, accessToken, identity.region, operation).catch((error) => {
    // 缺少企业 ARN 时直接显示查询错误。已有候选被拒则保留原始请求的错误。
    if (!saved && !known && identity.idp === 'Enterprise') throw error
    return []
  })
  // API Key 管理接口沿用原来的多 profile 支持，跳过这次已经被拒的值。
  const candidates = operation === 'control' ? resolved : resolved.slice(0, 1)
  for (const arn of candidates) {
    if (arn === saved || arn === known) continue
    yield arn
  }
  if (resolved.length && profileArnCache.get(key)?.arn === resolved[0]) profileArnCache.delete(key)
  if (!resolved.length && !saved && !known && identity.idp !== 'Enterprise') yield KIRO_BUILDER_ID_PLACEHOLDER_ARN
}

/** 只对可能与 profile 有关的拒绝尝试其他 ARN。 */
export function mayRetryProfile(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status
  const message = errorMessage(error)
  if (/suspend|banned|token (?:has )?expired|expired token/i.test(message)) return false
  return status === 403 || (status === 400 && /profile.?arn/i.test(message))
}

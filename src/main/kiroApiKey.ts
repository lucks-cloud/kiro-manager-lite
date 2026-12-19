// 用账号凭证管理 Kiro API Key（创建 / 列表）
//
// 与 kiroApi.ts 里的用量 / 模型接口不同，这里走的是 management 域名的
// x-amz-target 风格调用：路径固定为根路径，操作名放在头里，参数走 JSON body。
import { errorMessage } from '../shared/errors'
import { keyRequestId, sharePendingQueries } from './keyRequests'
import { mayRetryProfile, profileCandidates } from './kiroProfileArn'
import { refreshAccountToken } from './accountService'
import {
  AWS_SINGLE_ATTEMPT_HEADERS,
  awsInvocationId,
  kiroAmzUserAgent,
  kiroUserAgent,
  serviceRegion
} from './kiroEndpoints'
import { httpRequest } from './net'
import { t } from './i18n'
import { DEFAULT_REGION } from '../shared/regions'
import type {
  Account,
  AccountApiKeyItem,
  AccountApiKeyList,
  CreateApiKeyResult,
  DeleteApiKeyResult,
  RefreshTokenResult
} from '../shared/types'

const SERVICE = 'KiroControlPlaneBearerService'

/** 控制面域名，与网关侧 managementBase 保持同一套区域归并规则 */
function managementBase(region?: string): string {
  return `https://management.${serviceRegion(region)}.kiro.dev`
}

function authHeaders(accessToken: string, target: string): Record<string, string> {
  return {
    Accept: '*/*',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
    'x-amz-target': `${SERVICE}.${target}`,
    'User-Agent': kiroUserAgent(),
    'x-amz-user-agent': kiroAmzUserAgent(),
    'amz-sdk-invocation-id': awsInvocationId(),
    ...AWS_SINGLE_ATTEMPT_HEADERS
  }
}

/** 单次控制面调用，失败统一抛出 `HTTP <status>: <body 截断>` */
async function callControlPlane<T>(
  target: string,
  accessToken: string,
  body: Record<string, unknown>,
  region?: string
): Promise<T> {
  const res = await httpRequest(`${managementBase(region)}/`, {
    method: 'POST',
    headers: authHeaders(accessToken, target),
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    const text = (await res.text()).slice(0, 300)
    console.warn('[KiroApiKey]', target, res.status)
    throw Object.assign(new Error('HTTP ' + res.status + ': ' + text), { status: res.status })
  }
  console.debug(`[KiroApiKey] ${target} → ${res.status}`)
  return res.json<T>()
}

interface InvokeOutcome<T> {
  payload: T
  region: string
  profileArn?: string
  refreshed?: RefreshTokenResult
}

/**
 * 带账号凭证调用控制面：
 * accessToken 失效时自动刷新一次重试，profileArn 维度报错时换候选重试。
 *
 * 控制面对失效 token 不一定回 401：实测会回 400 AccessDeniedException "Invalid token"。
 * 渲染层调用前已按本地过期时间续过期，这里兜住「本地看没过期、服务端已不认」的情况。
 */
async function invokeWithAccount<T>(
  account: Account,
  target: string,
  extraBody: Record<string, unknown> = {}
): Promise<InvokeOutcome<T>> {
  const region = account.credentials.region || DEFAULT_REGION
  let accessToken = account.credentials.accessToken
  let refreshed: RefreshTokenResult | undefined
  if (!accessToken && !account.credentials.refreshToken) throw new Error(t('kiro.accountNoCredentials'))

  const renew = async (): Promise<void> => {
    const result = await refreshAccountToken(account)
    refreshed = result
    accessToken = result.accessToken
  }

  if (!accessToken) await renew()

  const identity = {
    region,
    idp: account.credentials.provider || account.idp,
    authMethod: account.credentials.authMethod,
    profileArn: account.profileArn || account.credentials.profileArn
  }
  // 只有上游明确拒绝身份或 ARN 才允许重试写操作，超时、断网和 5xx 均不重放。
  while (true) {
    try {
      let rejected: unknown
      for await (const profileArn of profileCandidates(accessToken, identity, 'control')) {
        try {
          const payload = await callControlPlane<T>(target, accessToken, { ...extraBody, profileArn }, region)
          return { payload, region, profileArn, refreshed }
        } catch (error) {
          if (!mayRetryProfile(error)) throw error
          rejected = error
        }
      }
      throw rejected ?? new Error(t('kiro.controlPlaneFailed'))
    } catch (error) {
      const status = (error as { status?: number })?.status
      const expired = status === 401 || (status === 400 && /invalid token/i.test(errorMessage(error)))
      if (!expired || refreshed || !account.credentials.refreshToken) throw error
      await renew()
    }
  }
}

/**
 * 取出创建接口返回的完整明文 Key。
 * 只有 rawKey 是完整值，keyPrefix 之类的字段同样以 ksk_ 开头但只是前缀，
 * 拿它当结果会让用户复制到一个不可用的短串。
 */
function pickRawKey(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const record = payload as Record<string, unknown>
  // rawKey 优先；其余是字段改名后的兜底，前缀类字段一律不参与
  for (const field of ['rawKey', 'apiKey', 'apiKeyValue', 'secretKey', 'value']) {
    const value = record[field]
    if (typeof value === 'string' && value.startsWith('ksk_')) return value
  }
  return ''
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}

/**
 * createdAt 是以秒为单位的浮点数（形如 1.78685640426E9），
 * 统一换算成毫秒时间戳，界面才能直接格式化。
 */
function toMillis(value: unknown): number {
  const seconds = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(seconds) || seconds <= 0) return 0
  // 已经是毫秒的值不再乘，避免上游改单位后时间跑到几万年后
  return seconds > 1e12 ? Math.round(seconds) : Math.round(seconds * 1000)
}

function normalizeItem(raw: unknown): AccountApiKeyItem | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const keyId = asString(record.keyId) ?? asString(record.id)
  const keyPrefix = asString(record.keyPrefix) ?? asString(record.prefix) ?? ''
  if (!keyId && !keyPrefix) return null
  return {
    keyId: keyId ?? keyPrefix,
    label: asString(record.label) ?? '',
    keyPrefix,
    createdAt: toMillis(record.createdAt)
  }
}

/**
 * 为指定账号生成一个新的 Kiro API Key。
 * 返回的 apiKey 是完整明文，上游只在创建时给这一次。
 */
export async function createAccountApiKey(
  account: Account,
  label: string
): Promise<CreateApiKeyResult> {
  const name = String(label || '').trim()
  if (!name) throw new Error(t('kiro.apiKeyNameRequired'))
  if (name.length > 64) throw new Error(t('kiro.apiKeyNameTooLong'))

  const { payload, region, profileArn, refreshed } = await invokeWithAccount<
    Record<string, unknown>
  >(account, 'CreateApiKey', { label: name })

  const apiKey = pickRawKey(payload)
  if (!apiKey) {
    console.warn('[KiroApiKey] CreateApiKey 返回 200 但未能识别 rawKey 字段')
    throw new Error(t('kiro.apiKeyNoRawKey'))
  }
  /*
   * 兜底校验：keyPrefix 同样以 ksk_ 开头，一旦拿它当结果，用户会复制到一个
   * 看起来正常但不可用的短串。宁可报错，也不能把前缀当完整 Key 交出去。
   */
  const prefix = asString(payload.keyPrefix)
  if (prefix && apiKey.length <= prefix.length) {
    console.warn('[KiroApiKey] CreateApiKey 返回的疑似前缀而非完整 Key')
    throw new Error(t('kiro.apiKeyPrefixOnly'))
  }
  console.info('[KiroApiKey] 已生成 1 个 API Key')

  return {
    apiKey,
    label: asString(payload.label) ?? name,
    apiKeyId: asString(payload.keyId) ?? asString(payload.id),
    keyPrefix: asString(payload.keyPrefix),
    createdAt: toMillis(payload.createdAt) || Date.now(),
    region,
    profileArn,
    refreshed
  }
}

/** 删除成功后，调用方按返回的 keyId 移除对应行 */
export async function deleteAccountApiKey(
  account: Account,
  keyId: string
): Promise<DeleteApiKeyResult> {
  const id = String(keyId || '').trim()
  if (!id) throw new Error(t('kiro.apiKeyIdMissing'))

  const { refreshed, profileArn } = await invokeWithAccount<Record<string, unknown>>(account, 'DeleteApiKey', {
    keyId: id
  })
  console.info('[KiroApiKey] 已删除 1 个 API Key')
  return { keyId: id, profileArn, refreshed }
}

const pendingLists = sharePendingQueries<AccountApiKeyList>()

/** 仅合并同一账号正在进行的列表查询。创建、删除和后续手动刷新独立执行。 */
export function listAccountApiKeys(account: Account): Promise<AccountApiKeyList> {
  const c = account.credentials
  const id = keyRequestId(c.accessToken || c.refreshToken, c.region || DEFAULT_REGION, account.id,
    c.provider || account.idp, c.authMethod || '', account.profileArn || c.profileArn || '')
  return pendingLists(id, () => fetchAccountApiKeys(account))
}

async function fetchAccountApiKeys(account: Account): Promise<AccountApiKeyList> {
  const { payload, region, profileArn, refreshed } = await invokeWithAccount<{ keys?: unknown[] }>(
    account,
    'ListApiKeys'
  )
  const keys = (Array.isArray(payload.keys) ? payload.keys : [])
    .map(normalizeItem)
    .filter((item): item is AccountApiKeyItem => item !== null)
    // 新创建的排在最前，与界面上「刚生成的最容易被找」的预期一致
    .sort((a, b) => b.createdAt - a.createdAt)
  return { keys, region, profileArn, refreshed }
}

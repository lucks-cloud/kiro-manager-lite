import { message, Button } from 'antd'
import { useRef, useLayoutEffect, type ComponentType as Component } from 'react'
import { useDerived, useCell, useSnapshot } from '@/state/hooks'
import { compareShallow, reaction } from 'mobx'
import { observer } from 'mobx-react-lite'
import { lazyComponent } from '@/utils/lazyComponent'
import clsx from 'clsx'
import './HomeView.css'
import { useNavigate } from 'react-router'
import { APP_TAGLINE } from '@/utils/appInfo'
import {
  CheckCircleOutlined,
  KeyOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  WarningOutlined
} from '@ant-design/icons'
import kiroLogo from '@/assets/kiro-logo.png'
import { getAccountsStore, type AccountFilter, type AccountLoginAction } from '@/stores/accounts'
import { getSettingsStore } from '@/stores/settings'
import { getKeysStore } from '@/stores/keys'
import {
  IDP_META,
  KEY_STATUS_META,
  STATUS_META,
  formatCheckedAt,
  formatCreditsPair,
  formatDateTime,
  subscriptionLabel,
  subscriptionMeta,
  tokenLife
} from '@/utils/format'
import { groupsOfItem } from '@/utils/groups'
import { now as clock, useClock } from '@/utils/now'
import { displayEmail, displayKey, displayName as accountName, displayNote } from '@/utils/display'
import { keyDaysRemaining, keyIssue, keyTier, keyUsageRatio } from '@/utils/keyEntry'
import { maskGroupName, getPrivacy } from '@/utils/privacy'
import { regionLabel } from '@shared/regions'
import { t } from '@/i18n'
import HomeCard from '@/components/home/HomeCard'
import HomeActiveCard, { type HomeCardData, type HomeCardPanel } from '@/components/home/HomeActiveCard'
import { getOverviewStore } from '@/stores/overview'
import QuotaStatsCard from '@/components/home/QuotaStatsCard'
import type { Account, KeyEntry } from '@shared/types'
const AccountDetailDrawer = lazyComponent(() => import('@/components/accounts/AccountDetailDrawer'))
const ApiKeyDetailDrawer = lazyComponent(() => import('@/components/keys/ApiKeyDetailDrawer'))
const ApiKeyTestModal = lazyComponent(() => import('@/components/keys/ApiKeyTestModal'))
const CardModelsModal = lazyComponent(() => import('@/components/common/CardModelsModal'))
interface StatCard {
  key: string
  label: string
  value: number
  icon: Component
  color: string
  onClick?: () => void
}

export default observer(function HomeView() {
  const navigate = useNavigate()
  const accountsStore = getAccountsStore()
  const keysStore = getKeysStore()
  const settingsStore = getSettingsStore()
  const precision = useDerived(() => settingsStore.settings.usagePrecision)
  const active = useDerived(() => accountsStore.activeAccount)

  const { accountStats, keyStats } = getOverviewStore()
  const statCards = useDerived<StatCard[]>(() => {
    const accounts = accountStats.value
    const keys = keyStats.value
    return [
      {
        key: 'total',
        label: t('app.homeStatTotal'),
        value: accounts.count + keys.count,
        icon: SafetyCertificateOutlined,
        color: '#722ed1'
      },
      {
        key: 'accounts',
        label: t('app.homeStatAccounts'),
        value: accounts.count,
        icon: TeamOutlined,
        color: '#1677ff',
        onClick: () => jumpToAccounts({})
      },
      {
        key: 'keys',
        label: t('app.homeStatKeys'),
        value: keys.count,
        icon: KeyOutlined,
        color: '#13c2c2',
        onClick: () => void navigate('/keys')
      },
      {
        key: 'normal',
        label: t('app.statusNormal'),
        value: accounts.normal + keys.normal,
        icon: CheckCircleOutlined,
        color: '#52c41a'
      },
      {
        key: 'abnormal',
        label: t('app.statusError'),
        value: accounts.abnormal + keys.abnormal,
        icon: WarningOutlined,
        color: '#ff4d4f'
      }
    ]
  })

  // 当前使用：IDE、CLI、Crew 与 API Key 网关。
  const activeCli = useDerived(() => accountsStore.activeAccountCli)
  const activeCrew = useDerived(() => accountsStore.activeAccountCrew)
  const expirations = useDerived(() => [
    active.value?.credentials.expiresAt,
    activeCli.value?.credentials.expiresAt,
    activeCrew.value?.credentials.expiresAt
  ])
  useClock(() => expirations.value)
  /** 网关开启且选中的 Key；网关没开时为空 */
  const gatewayKey = useDerived(() => keysStore.activeKey ?? null)
  const { maskAccount, maskKey } = getPrivacy()

  /** Token 剩余有效期，与账号卡片同一口径：不足 10 分钟标黄 */
  function tokenFoot(account: Account): {
    text: string
    warn: boolean
  } {
    const life = tokenLife(account.credentials.expiresAt, 'round', clock.value)
    if (life.state === 'unknown')
      return {
        text: t('app.tokenUnknown'),
        warn: true
      }
    if (life.state === 'expired')
      return {
        text: t('app.tokenExpired'),
        warn: true
      }
    if (life.state === 'minutes')
      return {
        text: t('app.tokenMinutes', {
          count: life.minutes
        }),
        warn: life.minutes < 10
      }
    return {
      text: t('app.tokenHours', {
        count: life.hours
      }),
      warn: false
    }
  }

  /** 分组标签：跟随打码设置 */
  function groupTags(names: string[], masked: boolean): HomeCardData['groupTags'] {
    return names.map((name) => ({
      text: masked ? maskGroupName() : name,
      color: 'purple',
      title: masked
        ? undefined
        : t('app.groupTagTitle', {
            name
          })
    }))
  }

  type AccountSource = 'ide' | 'cli' | 'crew'
  const clients = { ide: active, cli: activeCli, crew: activeCrew }
  function accountCard(source: AccountSource): HomeCardData | null {
    const account = clients[source].value
    if (!account) return null
    const usage = account.usage
    const status = STATUS_META[account.status]
    const headTags: HomeCardData['headTags'] = [
      source === 'ide' ? { text: t('app.ideInUse'), color: 'green' }
        : source === 'cli' ? { text: t('app.cliInUse'), color: 'blue' }
          : { text: t(accountsStore.crewState?.usesCli ? 'app.crewViaCli' : 'app.crewInUse'), color: 'cyan' }
    ]
    headTags.push({
      text: status.text,
      color: status.color
    })
    const foot = tokenFoot(account)
    const days = account.subscription.daysRemaining
    return {
      id: account.id,
      modelCount: account.modelCount,
      primary: displayEmail(account.email, maskAccount('email')),
      secondary: accountName(account, maskAccount('nickname')),
      note: displayNote(account.note, maskAccount('note')),
      headTags,
      tags: [
        {
          text: subscriptionLabel(account.subscription),
          color: subscriptionMeta(account.subscription.type).color
        },
        {
          text: IDP_META[account.idp].text,
          color: IDP_META[account.idp].color
        }
      ],
      groupTags: groupTags(
        groupsOfItem(account, accountsStore.groups).map((g) => g.name),
        maskAccount('group')
      ),
      ratio: usage.percentUsed || 0,
      usageText: formatCreditsPair(usage.current, usage.limit, precision.value),
      updatedText: formatCheckedAt(account.lastCheckedAt, clock.value),
      updatedTitle: t('app.usageUpdatedAt', {
        time: formatDateTime(account.lastCheckedAt)
      }),
      footText: foot.text,
      footWarn: foot.warn,
      footExtra:
        days != null
          ? t('app.subscriptionDaysLeft', {
              days
            })
          : undefined,
      borderColor: source === 'ide' ? '#52c41a' : source === 'cli' ? '#1677ff' : '#13c2c2',
      error: account.lastError
    }
  }
  const ideCard = useDerived(() => accountCard('ide'))
  const cliCard = useDerived(() => accountCard('cli'))
  const crewCard = useDerived(() => accountCard('crew'))
  const crewEmpty = useDerived(() => {
    const state = accountsStore.crewState
    if (!state) return t('app.crewDetecting')
    if (state.mode === 'unverified') return t('accounts.crewUnverified')
    if (state.mode === 'unavailable') return t('app.crewDetectionUnavailable')
    if (state.signedIn) return t('app.crewNoMatch')
    return t('app.homeCrewEmpty')
  })

  /** 网关 Key 卡片：对应 API Key 管理「卡片紧凑」，第一行 Key、第二行邮箱、第三行备注 */
  const keyCard = useDerived<HomeCardData | null>(() => {
    const entry = gatewayKey.value
    if (!entry) return null
    const issue = keyIssue(entry)
    const status = KEY_STATUS_META[issue ? 'error' : entry.lastCheckedAt ? 'normal' : 'unchecked']
    const days = keyDaysRemaining(entry)
    return {
      id: entry.id,
      modelCount: entry.modelCount,
      primary: displayKey(entry.key, maskKey('apiKey')),
      secondary: entry.email ? displayEmail(entry.email, maskKey('email')) : undefined,
      note: displayNote(entry.note, maskKey('note')),
      headTags: [
        {
          text: t('app.gatewayInUse'),
          color: 'purple'
        },
        {
          text: status.text,
          color: status.color
        }
      ],
      tags: [
        {
          text: entry.subscription || t('app.tierUnknown'),
          color: subscriptionMeta(keyTier(entry)).color
        },
        {
          text: regionLabel(entry.region),
          color: 'default'
        }
      ],
      groupTags: groupTags(
        groupsOfItem(entry, keysStore.groups).map((g) => g.name),
        maskKey('group')
      ),
      ratio: keyUsageRatio(entry),
      usageText: formatCreditsPair(entry.usedCredits, entry.totalCredits, precision.value),
      updatedText: entry.lastCheckedAt ? formatCheckedAt(entry.lastCheckedAt, clock.value) : t('app.notSynced'),
      updatedTitle: entry.lastCheckedAt
        ? t('app.usageUpdatedAt', {
            time: formatDateTime(entry.lastCheckedAt)
          })
        : undefined,
      footText:
        days != null
          ? t('app.quotaResetInDays', {
              days
            })
          : t('app.quotaResetUnknown'),
      borderColor: '#722ed1',
      error: issue || undefined
    }
  })

  // 详情抽屉
  const accountDetail = useSnapshot<Account | null>(null)
  const keyDetail = useSnapshot<KeyEntry | null>(null)
  const modelsTarget = useSnapshot<Account | KeyEntry | null>(null)
  /** 抽屉里点在线测活：弹窗叠在抽屉上，抽屉保持打开 */
  const keyTestTarget = useSnapshot<KeyEntry | null>(null)

  // 抽屉和模型查询都可能回写数据，打开时与路由、自动任务共用明细读取。
  const openRequest = useRef(0)
  // 切出再切回同一个 Key 可能发生在一次 React 提交内。每次切换都要立刻作废旧请求。
  useLayoutEffect(() => {
    const stop = reaction(
      () => [accountDetail.value, keyDetail.value, modelsTarget.value, keysStore.data.activeKeyId],
      () => {
        openRequest.current++
      },
      { equals: compareShallow }
    )
    return () => {
      stop()
      openRequest.current++
    }
  }, [accountDetail, keyDetail, modelsTarget, keysStore])
  async function openAccountDetail(source: AccountSource, panel: HomeCardPanel = 'detail'): Promise<void> {
    const current = clients[source]
    const id = current.value?.id
    if (!id) return
    const request = ++openRequest.current
    if (accountsStore.overview) {
      try {
        await accountsStore.ensureRows()
      } catch (error) {
        if (request === openRequest.current)
          message.error(error instanceof Error ? error.message : t('accounts.loadFailed'))
        return
      }
    }
    if (request !== openRequest.current || current.value?.id !== id) return
    if (panel === 'models') modelsTarget.value = current.value
    else accountDetail.value = current.value
  }
  async function openKeyDetail(panel: HomeCardPanel = 'detail'): Promise<void> {
    const id = gatewayKey.value?.id
    if (!id) return
    const request = ++openRequest.current
    if (keysStore.overview) {
      try {
        await keysStore.ensureRows()
      } catch (error) {
        if (request === openRequest.current)
          message.error(error instanceof Error ? error.message : t('proxyUi.loadKeysFailed'))
        return
      }
    }
    if (request !== openRequest.current || gatewayKey.value?.id !== id) return
    if (panel === 'models') modelsTarget.value = gatewayKey.value
    else keyDetail.value = gatewayKey.value
  }

  /**
   * 首页抽屉里的登录 / 退出：交给账户管理页执行（那里有安装检测、切号结果弹窗与卡片加载态），
   * 两处行为与状态完全一致。
   */
  function loginFromHome(action: AccountLoginAction, account: Account): void {
    accountDetail.value = null
    accountsStore.requestAccountLogin(account.id, action)
    void navigate('/accounts')
  }

  /** 抽屉里的「修改备注」在首页没有对应弹窗，跳到 API Key 管理页处理 */
  function goKeys(): void {
    keyDetail.value = null
    void navigate('/keys')
  }

  /** 并行检测本机登录状态与网关使用的 API Key。 */
  const detecting = useCell(false)
  async function redetect(): Promise<void> {
    if (detecting.value) return
    detecting.value = true
    try {
      const [, gatewayError] = await Promise.all([accountsStore.detectLogins(), keysStore.detectCurrentApiKey()])
      if (gatewayError) message.error(gatewayError)
    } finally {
      detecting.value = false
    }
  }

  // 问候语
  /** 按本地时间分段问候；复用界面时钟，窗口挂着跨过时段也会跟着变 */
  const greeting = useDerived(() => {
    const h = new Date(clock.value).getHours()
    if (h < 5) return t('app.greetNight')
    if (h < 9) return t('app.greetMorning')
    if (h < 12) return t('app.greetForenoon')
    if (h < 14) return t('app.greetNoon')
    if (h < 18) return t('app.greetAfternoon')
    return t('app.greetEvening')
  })
  function jumpToAccounts(patch: Partial<AccountFilter>): void {
    // 从首页定位账号时清空可能隐藏结果的分组与批量筛选。
    accountsStore.applyFilter({
      groupIds: [],
      queries: [],
      ...patch
    })
    void navigate('/accounts')
  }
  return (
    <div className="home">
      <section className="hero">
        <span className="hero-blob hero-blob-a" />
        <span className="hero-blob hero-blob-b" />
        <div className="hero-main">
          <img src={kiroLogo} alt="Kiro Manager Lite" className="hero-logo" />
          <div>
            <h1 className="hero-title">
              {t('app.homeWelcome', {
                greeting: greeting.value
              })}
            </h1>
            <p className="hero-sub muted">{APP_TAGLINE.value}</p>
          </div>
        </div>
      </section>
      <div className="stat-grid">
        {statCards.value.map((card) => (
          <HomeCard
            key={card.key}
            hoverable={!!card.onClick}
            className={clsx('stat-card', {
              'is-static': !card.onClick
            })}
            styles={{
              body: {
                padding: '16px'
              }
            }}
            onClick={() => {
              card.onClick?.()
            }}
          >
            <div className="stat-row">
              <span
                className="icon-box"
                style={{
                  background: `${card.color}1a`,
                  color: card.color
                }}
              >
                <card.icon />
              </span>
              <div className="stat-text">
                <div className="stat-label muted">{card.label}</div>
                <div className="stat-value">{card.value}</div>
              </div>
            </div>
          </HomeCard>
        ))}
      </div>
      {accountStats.value.quota.validCount || keyStats.value.quota.validCount ? (
        <div className="quota-grid">
          <QuotaStatsCard
            title={t('app.homeAccountQuota')}
            icon={TeamOutlined}
            color="#1677ff"
            noun={t('app.quotaNounAccount')}
            stats={accountStats.value.quota}
            precision={precision.value}
          />
          <QuotaStatsCard
            title={t('app.homeKeyQuota')}
            icon={KeyOutlined}
            color="#13c2c2"
            noun={t('app.quotaNounKey')}
            stats={keyStats.value.quota}
            precision={precision.value}
          />
        </div>
      ) : null}
      <HomeCard
        title={
          <span className="card-title">
            <span className="icon-box sm" style={{ background: 'rgba(124, 58, 237, 0.12)', color: '#7c3aed' }}>
              <ThunderboltOutlined />
            </span>{' '}
            {t('app.homeInUse')}
          </span>
        }
        extra={
          <Button size="small" loading={detecting.value} icon={<ReloadOutlined />} onClick={() => redetect()}>
            {t('app.redetect')}
          </Button>
        }
        className="section-card"
      >
        <div className="active-grid">
          <HomeActiveCard
            title="Kiro IDE"
            data={ideCard.value}
            empty={t('app.homeIdeEmpty')}
            emptyAction={t('app.goAccounts')}
            onOpen={(panel) => openAccountDetail('ide', panel)}
            onEmpty={() => {
              navigate('/accounts')
            }}
          />
          <HomeActiveCard
            title="Kiro CLI"
            data={cliCard.value}
            empty={t('app.homeCliEmpty')}
            emptyAction={t('app.goAccounts')}
            onOpen={(panel) => openAccountDetail('cli', panel)}
            onEmpty={() => {
              navigate('/accounts')
            }}
          />
          <HomeActiveCard
            title="Kiro Crew"
            data={crewCard.value}
            empty={crewEmpty.value}
            emptyAction={t('app.goAccounts')}
            onOpen={(panel) => openAccountDetail('crew', panel)}
            onEmpty={() => {
              navigate('/accounts')
            }}
          />
          <HomeActiveCard
            title={t('app.homeCardKeyTitle')}
            data={keyCard.value}
            empty={t('app.homeKeyEmpty')}
            emptyAction={t('app.goKeys')}
            onOpen={openKeyDetail}
            onEmpty={() => {
              navigate('/keys')
            }}
          />
        </div>
      </HomeCard>
      {modelsTarget.value ? (
        <CardModelsModal
          target={modelsTarget.value}
          onClose={() => {
            modelsTarget.value = null
          }}
        />
      ) : null}
      {accountDetail.value ? (
        <AccountDetailDrawer
          account={accountDetail.value}
          onClose={() => {
            accountDetail.value = null
          }}
          onLogin={loginFromHome}
        />
      ) : null}
      {keyDetail.value ? (
        <ApiKeyDetailDrawer
          keyEntry={keyDetail.value}
          onClose={() => {
            keyDetail.value = null
          }}
          onTest={(entry) => (keyTestTarget.value = entry)}
          onEdit={goKeys}
          onSelect={() => {
            keyDetail.value = null
          }}
        />
      ) : null}
      {keyTestTarget.value ? (
        <ApiKeyTestModal
          keyEntry={keyTestTarget.value}
          onClose={() => {
            keyTestTarget.value = null
          }}
        />
      ) : null}
    </div>
  )
})

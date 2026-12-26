import { message, Drawer, Button, Alert, Descriptions, Tag, Modal, Form, Space } from 'antd'
import { useCell, useDerived, useChanges } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { BonusDetails, UsageBar } from '@/components/common/DetailUsage'
import './ApiKeyDetailDrawer.css'
import {
  CheckCircleFilled,
  CopyOutlined,
  UploadOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  GlobalOutlined,
  SendOutlined,
  SwapOutlined,
  SyncOutlined
} from '@ant-design/icons'
import RegionSelect from '@/components/common/RegionSelect'
import { getKeysStore } from '@/stores/keys'
import { getSettingsStore } from '@/stores/settings'
import { getPrivacy } from '@/utils/privacy'
import { copyText } from '@/utils/ui'
import { displayEmail as maskedEmail, displayNote as maskedNote, displayUserId } from '@/utils/display'
import { formatCreditsPair, formatDate, formatDateTime } from '@/utils/format'
import { keyUsageRatio } from '@/utils/keyEntry'
import { locale, t } from '@/i18n'
import type { LanguageCode } from '@shared/i18n'
import { regionLabel } from '@shared/regions'
import type { KeyEntry } from '@shared/types'

type Props = {
  keyEntry: KeyEntry | null

  onClose: () => void
  onTest: (value: KeyEntry) => void
  onEdit: (value: KeyEntry) => void
  onSelect: (value: KeyEntry) => void
}

/** 按语言设置抽屉最小宽度，为完整 Key 与用户 ID 留出空间。 */
const DRAWER_WIDTH: Record<LanguageCode, number> = {
  'zh-CN': 680,
  'zh-TW': 720,
  ko: 760,
  en: 780,
  ja: 920,
  vi: 910
}

export default observer(function ApiKeyDetailDrawer(props: Props) {
  const keysStore = getKeysStore()
  const settingsStore = getSettingsStore()
  const { maskKey } = getPrivacy()
  const showSecret = useCell(false)
  const busy = useCell('')

  /** 窄窗口下退回视口的 92%，避免抽屉宽过窗口本身 */
  const drawerWidth = useDerived(() => Math.min(DRAWER_WIDTH[locale.value], Math.round(window.innerWidth * 0.92)))
  /** label 列固定宽度：否则「User ID」这种两字词会被压成两行，和右侧值错位 */
  const labelStyle = {
    width: '92px',
    whiteSpace: 'nowrap'
  } as const
  const entry = useDerived(
    () =>
      props.keyEntry
        ? (keysStore.data.keys.find((item) => item.id === props.keyEntry?.id) ?? props.keyEntry)
        : null,
    [props.keyEntry]
  )
  const precision = useDerived(() => settingsStore.settings.usagePrecision)

  /** 下次重置剩余天数；无重置时间则不显示 */
  const resetDays = useDerived(() => {
    const at = entry.value?.nextResetAt
    if (!at) return undefined
    const days = Math.ceil((at - Date.now()) / 86_400_000)
    return days >= 0 ? days : undefined
  }, [props.keyEntry])
  /** 邮箱跟随全局隐私打码；上游未返回时占位 */
  const emailText = useDerived(() => {
    const value = entry.value?.email
    return value ? maskedEmail(value, maskKey('email')) : '-'
  }, [props.keyEntry])
  /** 备注同样跟随隐私打码，否则卡片遮住了、点开详情又露出来 */
  const noteMasked = useDerived(() => maskedNote(entry.value?.note, maskKey('note')), [props.keyEntry])
  const noteText = useDerived(() => noteMasked.value || '-', [props.keyEntry])
  /** 标题也用打码后的备注，否则遮了正文却从标题露出去 */
  const drawerTitle = useDerived(() => noteMasked.value || t('keysUi.detailTitle'), [props.keyEntry])
  const maskedKey = useDerived(() => {
    const key = entry.value?.key || ''
    if (!key) return '-'
    if (!maskKey('apiKey') || showSecret.value) return key
    return `${key.slice(0, 8)}${'•'.repeat(24)}${key.slice(-8)}`
  }, [props.keyEntry])
  /**
   * 账号唯一标识，来自 Get-Usage-Limits 响应的 userInfo.userId，随刷新用量一起更新。
   * 与邮箱同样跟随全局隐私打码，但不受「显示完整凭证」按钮影响：那个按钮只管 API Key 本身。
   */
  const userIdText = useDerived(() => {
    const value = entry.value?.userId
    return value ? displayUserId(value, maskKey('email')) : '-'
  }, [props.keyEntry])
  const isCurrent = useDerived(() => entry.value?.id === keysStore.data.activeKeyId, [props.keyEntry])
  /** 与卡片一致：管理面同步错误与对话测活错误取并集 */
  const issue = useDerived(() => entry.value?.lastError || entry.value?.lastChatError, [props.keyEntry])
  useChanges([props.keyEntry?.id, maskKey('apiKey')] as const, () => {
    showSecret.value = false
  })

  /** 切换逻辑复用卡片：交给父级 KeysView 处理（含网关未开启时的开启+冲突+重启流程） */
  function onSwitch(): void {
    const target = entry.value
    if (!target || isCurrent.value) return
    props.onSelect(target)
  }

  // 换区
  const regionOpen = useCell(false)
  const regionValue = useCell('')
  const savingRegion = useCell(false)
  function openRegion(): void {
    regionValue.value = entry.value?.region || ''
    regionOpen.value = true
  }
  async function submitRegion(): Promise<void> {
    const target = entry.value
    if (!target) return
    const next = regionValue.value.trim()
    if (!next) return void message.warning(t('keysUi.detailRegionRequired'))
    if (next === target.region) {
      regionOpen.value = false
      return
    }
    savingRegion.value = true
    try {
      const error = await keysStore.setRegion(target.id, next)
      if (error) return void message.error(error)
      regionOpen.value = false
      message.success(
        t('keysUi.detailRegionChanged', {
          region: next
        })
      )
    } finally {
      savingRegion.value = false
    }
  }
  async function sync(): Promise<void> {
    const target = entry.value
    if (!target || busy.value) return
    busy.value = 'sync'
    try {
      const error = await keysStore.sync(target.id)
      if (error) return void message.error(error)
      message.success(t('keysUi.detailSynced'))
    } finally {
      busy.value = ''
    }
  }
  function copyKey(): void {
    const target = entry.value
    if (target) copyText(target.key, t('keysUi.detailKeyCopied'))
  }

  /** 复制的始终是完整原值，与界面是否打码无关 */
  function copyUserId(): void {
    const value = entry.value?.userId
    if (value)
      copyText(
        value,
        t('common.copiedLabel', {
          label: 'User ID'
        })
      )
  }
  function copyEmail(): void {
    const value = entry.value?.email
    if (value) copyText(value, t('keysUi.detailEmailCopied'))
  }
  async function exportKey(): Promise<void> {
    const target = entry.value
    if (!target) return
    const result = await window.api.exportToFile(target.key + '\n', `kiro-api-key-${target.id}.txt`)
    if (!result.success) message.error(result.error || t('keysUi.exportFailed'))
    else if (result.data?.saved) message.success(t('keysUi.detailExported'))
  }
  function subscriptionColor(tier?: string): string {
    if (tier === 'power') return 'gold'
    if (tier === 'pro+') return 'purple'
    if (tier === 'pro') return 'blue'
    if (tier === 'free') return 'default'
    return 'cyan'
  }
  const activeEntry = entry.value
  return (
    <Drawer
      className="api-key-detail-drawer"
      open={!!activeEntry}
      title={drawerTitle.value}
      size={drawerWidth.value}
      placement="right"
      footer={
        activeEntry ? (
          <div className="drawer-footer">
            <Button
              type={isCurrent.value ? 'default' : 'primary'}
              disabled={isCurrent.value || !!busy.value}
              icon={isCurrent.value ? <CheckCircleFilled /> : <SwapOutlined />}
              style={
                isCurrent.value
                  ? {
                      color: '#52c41a',
                      borderColor: '#52c41a'
                    }
                  : undefined
              }
              onClick={() => onSwitch()}
            >
              {isCurrent.value ? t('keysUi.currentInUse') : t('keysUi.switchToKey')}
            </Button>
            <div className="footer-actions">
              <Button
                loading={busy.value === 'sync'}
                disabled={!!busy.value && busy.value !== 'sync'}
                icon={<SyncOutlined />}
                onClick={() => sync()}
              >
                {t('keysUi.detailRefreshUsage')}
              </Button>
              <Button
                icon={<SendOutlined />}
                onClick={() => {
                  props.onTest(activeEntry)
                }}
              >
                {t('keysUi.detailTest')}
              </Button>
              <Button
                onClick={() => {
                  props.onEdit(activeEntry)
                }}
              >
                {t('keysUi.editNote')}
              </Button>
              <Button icon={<UploadOutlined />} onClick={() => exportKey()}>
                {t('common.export')}
              </Button>
            </div>
          </div>
        ) : null
      }
      onClose={() => {
        props.onClose()
      }}
    >
      {activeEntry ? (
        <>
          {issue.value ? (
            <Alert
              type="error"
              showIcon
              title={issue.value}
              className="issue-alert"
              style={{ marginBottom: '16px' }}
            />
          ) : null}
          <Alert title={t('keysUi.detailWarning')} type="warning" showIcon style={{ marginBottom: '16px' }} />
          <div className="section-title">
            API Key{' '}
            {maskKey('apiKey') ? (
              <Button
                type="link"
                size="small"
                icon={showSecret.value ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                onClick={() => {
                  showSecret.value = !showSecret.value
                }}
              >
                {showSecret.value ? t('common.hide') : t('common.show')}
              </Button>
            ) : null}
          </div>
          <Descriptions
            column={1}
            size="small"
            bordered
            styles={{ label: labelStyle }}
            style={{ marginBottom: '18px' }}
          >
            <Descriptions.Item label={t('keysUi.detailFullCredential')}>
              <div className="cell-row">
                <span
                  title={showSecret.value || !maskKey('apiKey') ? activeEntry.key : undefined}
                  className="mono cell-key"
                >
                  {maskedKey.value}
                </span>
                <Button
                  type="link"
                  size="small"
                  icon={<CopyOutlined />}
                  className="cell-action"
                  onClick={() => copyKey()}
                >
                  {t('common.copy')}
                </Button>
              </div>
            </Descriptions.Item>
            <Descriptions.Item label={t('common.email')}>
              {activeEntry.email ? (
                <div className="cell-row">
                  <span title={maskKey('email') ? undefined : activeEntry.email} className="cell-key">
                    {emailText.value}
                  </span>
                  <Button
                    type="link"
                    size="small"
                    icon={<CopyOutlined />}
                    className="cell-action"
                    onClick={() => copyEmail()}
                  >
                    {t('common.copy')}
                  </Button>
                </div>
              ) : (
                <span className="muted">-</span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="User ID">
              {activeEntry.userId ? (
                <div className="cell-row">
                  <span title={maskKey('email') ? undefined : activeEntry.userId} className="mono cell-key">
                    {userIdText.value}
                  </span>
                  <Button
                    type="link"
                    size="small"
                    icon={<CopyOutlined />}
                    className="cell-action"
                    onClick={() => copyUserId()}
                  >
                    {t('common.copy')}
                  </Button>
                </div>
              ) : (
                <span className="muted">-</span>
              )}
            </Descriptions.Item>
          </Descriptions>
          <div className="section-title">{t('keysUi.detailBasicInfo')}</div>
          <Descriptions
            column={1}
            size="small"
            bordered
            styles={{ label: labelStyle }}
            style={{ marginBottom: '18px' }}
          >
            <Descriptions.Item label={t('common.status')}>
              <Space size={6} align="center" wrap>
                <Tag color={issue.value ? 'red' : activeEntry.lastCheckedAt ? 'green' : 'default'}>
                  {issue.value
                    ? t('keysUi.detailStatusError')
                    : activeEntry.lastCheckedAt
                      ? t('keysUi.detailStatusNormal')
                      : t('keysUi.detailStatusUnchecked')}
                </Tag>
                {activeEntry.id === keysStore.data.activeKeyId ? (
                  <Tag color="green">{t('keysUi.currentInUse')}</Tag>
                ) : null}
              </Space>
            </Descriptions.Item>
            <Descriptions.Item label={t('common.note')}>{noteText.value}</Descriptions.Item>
            <Descriptions.Item label={t('keysUi.region')}>
              <div className="cell-row">
                <span>{regionLabel(activeEntry.region)}</span>
                <Button
                  type="link"
                  size="small"
                  icon={<GlobalOutlined />}
                  className="cell-action"
                  onClick={() => openRegion()}
                >
                  {t('keysUi.detailEdit')}
                </Button>
              </div>
            </Descriptions.Item>
            <Descriptions.Item label={t('keysUi.detailCreatedAt')}>
              {formatDateTime(activeEntry.createdAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('keysUi.detailLastSynced')}>
              {formatDateTime(activeEntry.lastCheckedAt)}
            </Descriptions.Item>
          </Descriptions>
          <div className="section-title">{t('keysUi.detailSubscription')}</div>
          <Descriptions
            column={1}
            size="small"
            bordered
            styles={{ label: labelStyle }}
            style={{ marginBottom: '18px' }}
          >
            <Descriptions.Item label={t('keysUi.detailPlan')}>
              <Tag color={subscriptionColor(activeEntry.tier)}>
                {activeEntry.subscription || t('common.unknown')}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('keysUi.detailNextReset')}>
              {activeEntry.nextResetAt ? formatDate(activeEntry.nextResetAt) : '-'}{' '}
              {resetDays.value !== undefined ? (
                <span className="muted">
                  {t('keysUi.detailResetInDays', {
                    days: resetDays.value
                  })}
                </span>
              ) : null}
            </Descriptions.Item>
          </Descriptions>
          <div className="section-title">{t('keysUi.detailCreditsUsage')}</div>
          <UsageBar ratio={keyUsageRatio(activeEntry)} />
          <p className="muted" style={{ margin: '4px 0 12px' }}>
            {t('keysUi.detailTotalCredits', {
              credits: formatCreditsPair(activeEntry.usedCredits, activeEntry.totalCredits, precision.value)
            })}
          </p>
          <Descriptions
            column={1}
            size="small"
            bordered
            styles={{ label: labelStyle }}
            style={{ marginBottom: '12px' }}
          >
            {activeEntry.baseTotalCredits !== undefined ? (
              <Descriptions.Item label={t('keysUi.detailBaseQuota')}>
                {formatCreditsPair(activeEntry.baseUsedCredits, activeEntry.baseTotalCredits, precision.value)}
              </Descriptions.Item>
            ) : !activeEntry.bonuses?.length ? (
              <Descriptions.Item label={t('keysUi.detailQuota')}>
                {formatCreditsPair(activeEntry.usedCredits, activeEntry.totalCredits, precision.value)}
              </Descriptions.Item>
            ) : null}
            {(activeEntry.bonuses || []).map((bonus) => (
              <Descriptions.Item key={bonus.code || bonus.name} label={bonus.name || t('keysUi.detailBonusQuota')}>
                <BonusDetails bonus={bonus} precision={precision.value} expiresKey="keysUi.detailBonusExpires" />
              </Descriptions.Item>
            ))}
          </Descriptions>
          {regionOpen.value ? (
            <Modal
              className="api-key-detail-drawer"
              open={regionOpen.value}
              title={t('keysUi.detailRegionTitle')}
              centered
              confirmLoading={savingRegion.value}
              onOk={() => submitRegion()}
              onCancel={() => {
                regionOpen.value = false
              }}
            >
              <Form layout="vertical">
                <Form.Item label={t('keysUi.region')} required>
                  <RegionSelect
                    value={regionValue.value}
                    onValueChange={(event) => {
                      regionValue.value = event
                    }}
                  />
                </Form.Item>
              </Form>
              <Alert type="warning" showIcon title={t('keysUi.detailRegionWarning')} />
            </Modal>
          ) : null}
        </>
      ) : null}
    </Drawer>
  )
})

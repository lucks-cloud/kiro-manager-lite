import { message, type CascaderProps, Card, Button, Space, Cascader, Modal, Tag, Alert, Checkbox } from 'antd'
import { useDerived, useCell, useChanges } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import './KiroVersionCard.css'
import { ArrowRightOutlined, ExclamationCircleFilled, TagsOutlined, UndoOutlined } from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import { scrollCascaderToActive } from '@/utils/cascaderScroll'
import {
  DEFAULT_AWS_SDK_VERSION,
  DEFAULT_KIRO_IDE_VERSION,
  KIRO_VERSION_PAIRS,
  compareVersion,
  isKnownPair
} from '@shared/kiroVersion'
import { t } from '@/i18n'

/** SDK 列顶部的 IDE 版本行，不可选，和模型下拉一样用来确认「正在给哪个 IDE 选 SDK」 */
const HEADER_VALUE = '__ide__'

export default observer(function KiroVersionCard() {
  const settingsStore = getSettingsStore()

  /** 当前已生效的组合 */
  const ideVersion = useDerived(() => settingsStore.settings.kiroIdeVersion || DEFAULT_KIRO_IDE_VERSION)
  const sdkVersion = useDerived(() => settingsStore.settings.awsSdkVersion || DEFAULT_AWS_SDK_VERSION)

  const cascaderOptions = useDerived<CascaderProps['options']>(() =>
    KIRO_VERSION_PAIRS.map((p) => ({
      value: p.ide,
      label: p.ide,
      children: [
        {
          value: HEADER_VALUE,
          label: `IDE ${p.ide}`,
          disabled: true
        },
        ...p.sdks.map((sdk, i) => ({
          value: sdk,
          label:
            p.sdks.length > 1 && i === 0
              ? t('tools.versionRecommended', {
                  version: sdk
                })
              : sdk
        }))
      ]
    }))
  )

  /** 默认只读：点编辑图标解锁，选好后点保存才写入 */
  const editing = useCell(false)
  const draft = useCell<string[]>([ideVersion.value, sdkVersion.value])

  // 非编辑态时跟随已生效的值；编辑中不覆盖用户正在选的草稿
  useChanges([ideVersion.value, sdkVersion.value] as const, ([ide, sdk]) => {
    if (!editing.value) draft.value = [ide, sdk]
  })
  const draftIde = useDerived(() => draft.value?.[0] ?? '')
  const draftSdk = useDerived(() => draft.value?.[1] ?? '')
  /** 级联必须选到第二级才算完整 */
  const draftComplete = useDerived(() => !!draftIde.value && !!draftSdk.value)
  const dirty = useDerived(() => draftIde.value !== ideVersion.value || draftSdk.value !== sdkVersion.value)

  /**
   * 和模型下拉一样：只点了 IDE 版本也算一次选择，自动补上该版本的推荐 SDK（第一个），
   * 不必每次都点两下；想换另一份 SDK 再点第二列即可。
   */
  function onCascaderChange(value: unknown): void {
    const [ide, sdk] = ((value as (string | number)[] | undefined) ?? []).map(String)
    if (!ide) return
    const pair = KIRO_VERSION_PAIRS.find((p) => p.ide === ide)
    draft.value = [ide, sdk || pair?.sdks[0] || '']
  }

  /** 版本未收录时选择不高于当前值的最近一项，保证级联选择器可定位。 */
  const cascaderValue = useDerived<string[]>(() => {
    const ide = draftIde.value
    const exact = KIRO_VERSION_PAIRS.find((p) => p.ide === ide)
    const pair =
      exact ??
      KIRO_VERSION_PAIRS.find((p) => compareVersion(p.ide, ide) <= 0) ??
      KIRO_VERSION_PAIRS[KIRO_VERSION_PAIRS.length - 1]
    if (!pair) return []
    const sdk = exact && pair.sdks.includes(draftSdk.value) ? draftSdk.value : pair.sdks[0]
    return sdk === undefined ? [pair.ide] : [pair.ide, sdk]
  })

  /** 展开时把一级菜单滚到当前 IDE 版本（antd 默认常停在列表顶部） */
  function onDropdownVisibleChange(open: boolean): void {
    if (open) scrollCascaderToActive('kiro-version-cascader-dropdown', cascaderValue.value[0])
  }

  /** 输入框始终显示真实的草稿值，不显示上面为定位换算出来的近似值 */
  function displayRender(): string {
    const pair = KIRO_VERSION_PAIRS.find((p) => p.ide === draftIde.value)
    const recommended = !!pair && pair.sdks.length > 1 && pair.sdks[0] === draftSdk.value
    const text = `${draftIde.value} / ${draftSdk.value}`
    return recommended
      ? t('tools.versionRecommended', {
          version: text
        })
      : text
  }
  function startEdit(): void {
    draft.value = [ideVersion.value, sdkVersion.value]
    editing.value = true
  }
  function cancelEdit(): void {
    draft.value = [ideVersion.value, sdkVersion.value]
    editing.value = false
  }

  // 保存前二次确认
  const confirmOpen = useCell(false)
  const acknowledged = useCell(false)
  const saving = useCell(false)

  /** 确认框里逐项列出有变化的部分 */
  const changes = useDerived(() =>
    [
      {
        key: 'ide',
        label: t('tools.versionIdeLabel'),
        from: ideVersion.value,
        to: draftIde.value
      },
      {
        key: 'sdk',
        label: t('tools.versionSdkLabel'),
        from: sdkVersion.value,
        to: draftSdk.value
      }
    ].filter((c) => c.from !== c.to)
  )
  function requestSave(): void {
    if (!draftComplete.value) return void message.warning(t('tools.versionSelectSdk'))
    if (!dirty.value) {
      editing.value = false
      return
    }
    acknowledged.value = false
    confirmOpen.value = true
  }
  async function confirmSave(): Promise<void> {
    if (!acknowledged.value) return
    const [ide, sdk] = [draftIde.value, draftSdk.value]
    saving.value = true
    try {
      await settingsStore.update({
        kiroIdeVersion: ide,
        awsSdkVersion: sdk
      })
      editing.value = false
      confirmOpen.value = false
      message.success(
        t('tools.versionChanged', {
          ide,
          sdk
        })
      )
    } finally {
      saving.value = false
    }
  }

  /** 拼出某组版本对应的 UA，供卡片与确认框展示 */
  function uaOf(ide: string, sdk: string): string {
    return `aws-sdk-js/${sdk} KiroIDE-${ide}-<${t('tools.versionUaMachineId')}>`
  }
  const preview = useDerived(() => uaOf(ideVersion.value, sdkVersion.value))

  /** 降级时提示 403 风险。 */
  const isDowngrade = useDerived(() => compareVersion(draftIde.value, ideVersion.value) < 0)
  /** 同一 IDE 有多份 SDK 时，选了非推荐那份 */
  const notRecommended = useDerived(() => {
    const pair = KIRO_VERSION_PAIRS.find((p) => p.ide === draftIde.value)
    return !!pair && pair.sdks.length > 1 && pair.sdks[0] !== draftSdk.value
  })

  // 恢复默认（同样需要确认）
  const resetOpen = useCell(false)
  const resetting = useCell(false)
  const isDefault = useDerived(
    () => ideVersion.value === DEFAULT_KIRO_IDE_VERSION && sdkVersion.value === DEFAULT_AWS_SDK_VERSION
  )
  const resetChanges = useDerived(() =>
    [
      {
        key: 'ide',
        label: t('tools.versionIdeLabel'),
        from: ideVersion.value,
        to: DEFAULT_KIRO_IDE_VERSION
      },
      {
        key: 'sdk',
        label: t('tools.versionSdkLabel'),
        from: sdkVersion.value,
        to: DEFAULT_AWS_SDK_VERSION
      }
    ].filter((c) => c.from !== c.to)
  )
  /** 默认组合是否在对照表里（不在时文案里如实说明，选择框按原值显示） */
  const defaultIsListed = isKnownPair(DEFAULT_KIRO_IDE_VERSION, DEFAULT_AWS_SDK_VERSION)
  async function confirmReset(): Promise<void> {
    resetting.value = true
    try {
      await settingsStore.update({
        kiroIdeVersion: DEFAULT_KIRO_IDE_VERSION,
        awsSdkVersion: DEFAULT_AWS_SDK_VERSION
      })
      // 正在编辑的草稿一并作废，回到只读态
      editing.value = false
      draft.value = [DEFAULT_KIRO_IDE_VERSION, DEFAULT_AWS_SDK_VERSION]
      resetOpen.value = false
      message.success(t('tools.versionResetDone'))
    } finally {
      resetting.value = false
    }
  }
  return (
    <Card variant="borderless" className="kiro-version-card tool-card">
      <div className="kal-tool-row">
        <div className="kal-tool-main">
          <div className="kal-tool-title">
            <TagsOutlined />
            <strong>{t('tools.kiroVersionTitle')}</strong>
          </div>
          <div className="kal-tool-desc">{t('tools.versionCardDesc')}</div>
          <div className="kal-tool-hint">
            <I18nT
              keypath="tools.versionHint"
              components={{ pkg: <span className="mono">@aws/codewhisperer-streaming-client</span> }}
            />
          </div>
        </div>
        <Button
          size="small"
          disabled={isDefault.value}
          title={isDefault.value ? t('tools.versionAlreadyDefault') : undefined}
          icon={<UndoOutlined />}
          onClick={() => {
            resetOpen.value = true
          }}
        >
          {t('tools.versionResetDefault')}
        </Button>
      </div>
      <div className="version-form">
        <span className="version-label">IDE / AWS SDK</span>
        <Space.Compact className="version-group">
          <Cascader
            value={cascaderValue.value}
            options={cascaderOptions.value}
            disabled={!editing.value}
            allowClear={false}
            displayRender={displayRender}
            expandTrigger="hover"
            changeOnSelect
            classNames={{ popup: { root: 'kiro-version-cascader-dropdown' } }}
            placeholder={t('tools.versionPlaceholder')}
            style={{ width: '260px' }}
            onChange={onCascaderChange}
            onOpenChange={onDropdownVisibleChange}
          />
          {!editing.value ? (
            <Button aria-label={t('tools.versionEditAria')} onClick={() => startEdit()}>
              {t('tools.versionEdit')}
            </Button>
          ) : (
            <>
              <Button
                type="primary"
                aria-label={t('tools.versionSaveAria')}
                loading={saving.value}
                disabled={!dirty.value || !draftComplete.value}
                onClick={() => requestSave()}
              >
                {t('common.ok')}
              </Button>
              <Button
                aria-label={t('tools.versionCancelAria')}
                disabled={saving.value}
                onClick={() => cancelEdit()}
              >
                {t('common.cancel')}
              </Button>
            </>
          )}
        </Space.Compact>
      </div>
      <div className="preview muted">
        <I18nT keypath="tools.versionCurrent" components={{ ua: <span className="mono">{preview.value}</span> }} />
      </div>
      <Modal
        className="kiro-version-card-dialog"
        open={confirmOpen.value}
        width={560}
        centered
        closable={!saving.value}
        title={
          <span className="modal-title">
            <ExclamationCircleFilled style={{ color: '#faad14' }} /> {t('tools.versionConfirmTitle')}
          </span>
        }
        footer={
          <>
            <Button
              disabled={saving.value}
              onClick={() => {
                confirmOpen.value = false
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="primary"
              danger
              disabled={!acknowledged.value}
              loading={saving.value}
              onClick={() => confirmSave()}
            >
              {t('tools.versionConfirmChange')}
            </Button>
          </>
        }
        mask={{ closable: false }}
        onCancel={() => {
          confirmOpen.value = false
        }}
      >
        <div className="change-list">
          {changes.value.map((c) => (
            <div key={c.key} className="change-box">
              <span className="change-label">{c.label}</span>
              <span className="mono change-from">{c.from}</span>
              <ArrowRightOutlined className="change-arrow" />
              <span className="mono change-to">{c.to}</span>
              {c.key === 'ide' && isDowngrade.value ? (
                <Tag color="orange">{t('tools.versionDowngrade')}</Tag>
              ) : null}
              {c.key === 'sdk' && notRecommended.value ? (
                <Tag color="default">{t('tools.versionNotRecommended')}</Tag>
              ) : null}
            </div>
          ))}
        </div>
        <div className="ua-line muted">
          <I18nT
            keypath="tools.versionUaAfterChange"
            components={{ ua: <span className="mono">{uaOf(draftIde.value, draftSdk.value)}</span> }}
          />
        </div>
        <Alert
          type="warning"
          title={t('tools.versionRiskTitle')}
          description={t('tools.versionRiskDesc')}
          style={{ margin: '14px 0' }}
        />
        <ul className="modal-points">
          <li>{t('tools.versionPoint403')}</li>
          {isDowngrade.value ? <li className="warn">{t('tools.versionPointDowngrade')}</li> : null}
          {notRecommended.value ? <li className="warn">{t('tools.versionPointNotRecommended')}</li> : null}
          <li>
            <I18nT
              keypath="tools.versionPointRestore"
              components={{
                version: (
                  <span className="mono">
                    {DEFAULT_KIRO_IDE_VERSION} / {DEFAULT_AWS_SDK_VERSION}
                  </span>
                )
              }}
            />
          </li>
        </ul>
        <Checkbox
          checked={acknowledged.value}
          className="ack"
          onChange={(event) => {
            acknowledged.value = event.target.checked
          }}
        >
          {t('tools.versionAck')}
        </Checkbox>
      </Modal>
      <Modal
        className="kiro-version-card-dialog"
        open={resetOpen.value}
        width={520}
        centered
        closable={!resetting.value}
        title={
          <span className="modal-title">
            <ExclamationCircleFilled style={{ color: '#faad14' }} /> {t('tools.versionResetConfirmTitle')}
          </span>
        }
        footer={
          <>
            <Button
              disabled={resetting.value}
              onClick={() => {
                resetOpen.value = false
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button type="primary" loading={resetting.value} onClick={() => confirmReset()}>
              {t('tools.versionConfirmReset')}
            </Button>
          </>
        }
        mask={{ closable: false }}
        onCancel={() => {
          resetOpen.value = false
        }}
      >
        <div className="change-list">
          {resetChanges.value.map((c) => (
            <div key={c.key} className="change-box">
              <span className="change-label">{c.label}</span>
              <span className="mono change-from">{c.from}</span>
              <ArrowRightOutlined className="change-arrow" />
              <span className="mono change-to">{c.to}</span>
            </div>
          ))}
        </div>
        <div className="ua-line muted">
          <I18nT
            keypath="tools.versionUaAfterReset"
            components={{
              ua: <span className="mono">{uaOf(DEFAULT_KIRO_IDE_VERSION, DEFAULT_AWS_SDK_VERSION)}</span>
            }}
          />
        </div>
        <ul className="modal-points" style={{ marginTop: '14px' }}>
          <li>
            {defaultIsListed
              ? t('tools.versionDefaultPair', {
                  ide: DEFAULT_KIRO_IDE_VERSION,
                  sdk: DEFAULT_AWS_SDK_VERSION
                })
              : t('tools.versionDefaultPairUnlisted', {
                  ide: DEFAULT_KIRO_IDE_VERSION,
                  sdk: DEFAULT_AWS_SDK_VERSION,
                  count: KIRO_VERSION_PAIRS.length
                })}
          </li>
          <li>{t('tools.versionResetPointApply')}</li>
          <li>{t('tools.versionResetPointDiscard')}</li>
        </ul>
      </Modal>
    </Card>
  )
})

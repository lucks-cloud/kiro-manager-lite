import { message, Modal, Button, Tag, Switch, Alert, Form, Input, Result, Space, Select, Row, Col } from 'antd'
import { useRef, useLayoutEffect, useEffectEvent } from 'react'
import { useCell, useFormState, useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './AddAccountModal.css'
import {
  ApiOutlined,
  ArrowLeftOutlined,
  CheckCircleFilled,
  CloudDownloadOutlined,
  CopyOutlined,
  FileTextOutlined,
  GlobalOutlined,
  GoogleOutlined,
  GithubOutlined,
  InboxOutlined,
  LoadingOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined
} from '@ant-design/icons'
import RegionSelect from '@/components/common/RegionSelect'
import { t } from '@/i18n'
import { getAccountsStore } from '@/stores/accounts'
import { getSettingsStore } from '@/stores/settings'
import { isSocialIdp } from '@/utils/transfer'
import { copyText } from '@/utils/ui'
import { DEFAULT_REGION } from '@shared/regions'
import type { IdpType, IpcResult, LoginPollResult, OnlineLoginCredentials, OnlineLoginMethod } from '@shared/types'
type Step = 'method' | 'online' | 'enterprise' | 'waiting' | 'oidc' | 'local'

type Props = {
  open: boolean

  onOpenChange: (value: boolean) => void
  /** 转交给导入弹窗：本弹窗会先关掉自己 */
  onOpenImport: (value: 'file' | 'text') => void
}

/** Enterprise 授权码回调由本地服务器接收，轮询只是取结果，间隔可以短一些 */
const ENTERPRISE_POLL_MS = 1500

/** 设备码接口回 slow_down 时的间隔增量 */
const SLOW_DOWN_STEP_MS = 5000

export default observer(function AddAccountModal(props: Props) {
  const accountsStore = getAccountsStore()
  const settingsStore = getSettingsStore()
  const step = useCell<Step>('method')
  const submitting = useCell(false)
  const loadingLocal = useCell(false)

  /** 无痕开关跟随全局设置，改动即持久化，下次打开沿用上次选择 */
  const privateMode = {
    get value() {
      return settingsStore.settings.loginPrivateMode
    },
    set value(value) {
      void settingsStore.update({
        loginPrivateMode: value
      })
    }
  }

  // 在线登录进行中的状态
  const waiting = useFormState({
    method: 'BuilderId' as OnlineLoginMethod,
    hint: '',
    userCode: '',
    verificationUri: '',
    error: '',
    /** 正在启动浏览器，尚未确认是否打开成功 */
    opening: false,
    /** 请求无痕时是否真的用无痕窗口打开 */
    openedPrivately: false
  })
  const enterpriseForm = useFormState({
    startUrl: settingsStore.settings.enterpriseStartUrl,
    region: settingsStore.settings.enterpriseRegion || DEFAULT_REGION
  })
  const form = useFormState({
    refreshToken: '',
    clientId: '',
    clientSecret: '',
    region: DEFAULT_REGION,
    provider: 'BuilderId' as IdpType,
    nickname: '',
    password: ''
  })
  const methods = useDerived(() => [
    {
      key: 'online' as const,
      title: t('accountForms.addMethodOnline'),
      desc: t('accountForms.addMethodOnlineDesc'),
      icon: GlobalOutlined,
      recommended: true
    },
    {
      key: 'oidc' as const,
      title: t('accountForms.addMethodOidc'),
      desc: t('accountForms.addMethodOidcDesc'),
      icon: ApiOutlined
    },
    {
      key: 'local' as const,
      title: t('accountForms.addMethodLocal'),
      desc: t('accountForms.addMethodLocalDesc'),
      icon: CloudDownloadOutlined
    }
  ])

  /**
   * 批量导入的入口。这两项不在本弹窗里完成，点击后关掉自己、把场子交给对应的导入弹窗，
   * 与工具栏「导入」下拉里的两个入口指向同一处。
   */
  const importEntries = useDerived(() => [
    {
      key: 'file' as const,
      title: t('accountForms.addImportFile'),
      desc: t('accountForms.addImportFileDesc'),
      icon: InboxOutlined
    },
    {
      key: 'text' as const,
      title: t('accountForms.addImportText'),
      desc: t('accountForms.addImportTextDesc'),
      icon: FileTextOutlined
    }
  ])
  function gotoImport(kind: 'file' | 'text'): void {
    close()
    props.onOpenImport(kind)
  }
  const providers = useDerived<
    {
      key: OnlineLoginMethod
      title: string
      desc: string
      icon: typeof GoogleOutlined
      color: string
    }[]
  >(() => [
    {
      key: 'Google',
      title: t('accountForms.addProviderGoogle'),
      desc: t('accountForms.addProviderGoogleDesc'),
      icon: GoogleOutlined,
      color: '#ea4335'
    },
    {
      key: 'Github',
      title: t('accountForms.addProviderGithub'),
      desc: t('accountForms.addProviderGithubDesc'),
      icon: GithubOutlined,
      color: '#24292f'
    },
    {
      key: 'BuilderId',
      title: 'AWS Builder ID',
      desc: t('accountForms.addProviderBuilderIdDesc'),
      icon: SafetyCertificateOutlined,
      color: '#ff9900'
    },
    {
      key: 'Enterprise',
      title: 'Enterprise',
      desc: 'IAM Identity Center SSO',
      icon: ApiOutlined,
      color: '#0972d3'
    }
  ])
  const isSocial = (): boolean => isSocialIdp(form.provider)

  /** 手填凭证时的登录方式选项：social 只要 refreshToken，IdC 还需要 clientId / secret */
  const PROVIDER_OPTIONS = useDerived<
    {
      value: IdpType
      label: string
    }[]
  >(() => [
    {
      value: 'BuilderId',
      label: t('accountForms.addProviderIdcOption', {
        name: 'Builder ID'
      })
    },
    {
      value: 'Enterprise',
      label: t('accountForms.addProviderIdcOption', {
        name: 'Enterprise'
      })
    },
    {
      value: 'Github',
      label: t('accountForms.addProviderSocialOption', {
        name: 'GitHub'
      })
    },
    {
      value: 'Google',
      label: t('accountForms.addProviderSocialOption', {
        name: 'Google'
      })
    }
  ])

  /** 各步骤的标题与副标题；waiting 步骤的副标题是实时提示，单独取 */
  const STEP_TEXT = useDerived<
    Record<
      Step,
      {
        title: string
        sub: string
      }
    >
  >(() => ({
    method: {
      title: t('accountForms.addStepMethodTitle'),
      sub: t('accountForms.addStepMethodSub')
    },
    online: {
      title: t('accountForms.addStepOnlineTitle'),
      sub: t('accountForms.addStepOnlineSub')
    },
    enterprise: {
      title: 'Enterprise SSO',
      sub: t('accountForms.addStepEnterpriseSub')
    },
    waiting: {
      title: t('accountForms.addStepWaitingTitle'),
      sub: ''
    },
    oidc: {
      title: t('accountForms.addStepCredentialsTitle'),
      sub: t('accountForms.addStepCredentialsSub')
    },
    local: {
      title: t('accountForms.addStepCredentialsTitle'),
      sub: t('accountForms.addStepCredentialsSub')
    }
  }))

  /**
   * 只有停在「选择添加方式」这一步时允许点遮罩关闭。
   *
   * 再往后每一步都带着状态：在线登录已经拉起浏览器、正在等回调，
   * Enterprise 与 OIDC 则有填了一半的表单，误触遮罩就全白做了。
   * 从这些步骤返回到 method 后会自动恢复可关。
   */
  const maskClosable = useDerived(() => step.value === 'method')
  const stepTitle = useDerived(() => STEP_TEXT.value[step.value].title)
  const stepSub = useDerived(() => (step.value === 'waiting' ? waiting.hint : STEP_TEXT.value[step.value].sub))
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const unsubscribeSocial = useRef<(() => void) | null>(null)
  function stopPolling(): void {
    if (pollTimer.current) clearTimeout(pollTimer.current)
    pollTimer.current = null
  }
  function teardownLogin(): void {
    stopPolling()
    unsubscribeSocial.current?.()
    unsubscribeSocial.current = null
    void window.api.cancelLogin()
  }

  /**
   * 进入「等待授权」步骤：三种在线登录方式的起手动作完全一致，
   * 都要清掉上一轮的验证码 / 错误并把提示切回「正在打开浏览器」。
   */
  function beginWaiting(method: OnlineLoginMethod): void {
    waiting.method = method
    waiting.opening = true
    waiting.hint = t('accountForms.addOpeningBrowser')
    waiting.error = ''
    waiting.userCode = ''
    step.value = 'waiting'
  }
  function resetAll(): void {
    step.value = 'method'
    submitting.value = false
    waiting.hint = ''
    waiting.userCode = ''
    waiting.verificationUri = ''
    waiting.error = ''
    waiting.opening = false
    waiting.openedPrivately = false
    enterpriseForm.startUrl = settingsStore.settings.enterpriseStartUrl
    enterpriseForm.region = settingsStore.settings.enterpriseRegion || DEFAULT_REGION
    form.refreshToken = ''
    form.clientId = ''
    form.clientSecret = ''
    form.region = DEFAULT_REGION
    form.provider = 'BuilderId'
    form.nickname = ''
    form.password = ''
  }
  useChange(props.open, (open) => {
    if (open) resetAll()
    else teardownLogin()
  })
  const cleanupLogin = useEffectEvent(teardownLogin)
  useLayoutEffect(
    () => () => {
      cleanupLogin()
    },
    []
  )
  function close(): void {
    props.onOpenChange(false)
  }

  // 在线登录

  async function finishOnline(credentials: OnlineLoginCredentials): Promise<void> {
    waiting.hint = t('accountForms.addFetchingAccount')
    const res = await accountsStore.addByOnlineLogin(credentials)
    if (!res.ok) {
      waiting.error = res.error || t('accountForms.addFailed')
      return
    }
    message.success(
      t('accountForms.addSuccess', {
        email: res.account?.email
      })
    )
    close()
  }

  /**
   * 轮询授权结果。Builder ID 与 Enterprise 的处理完全一致：
   * 失败就把错误摆到界面上，完成就入库，否则按间隔继续等。
   * 服务端要求放慢（slow_down）时把间隔往上加。
   */
  function pollLogin(request: () => Promise<IpcResult<LoginPollResult>>, intervalMs: number): void {
    pollTimer.current = setTimeout(async () => {
      const res = await request()
      if (!res.success) {
        waiting.error = res.error || t('accountForms.addAuthFailed')
        return
      }
      if (res.data?.completed && res.data.credentials) {
        stopPolling()
        await finishOnline(res.data.credentials)
        return
      }
      pollLogin(request, res.data?.slowDown ? intervalMs + SLOW_DOWN_STEP_MS : intervalMs)
    }, intervalMs)
  }
  async function startSocial(provider: 'Google' | 'Github'): Promise<void> {
    beginWaiting(provider)
    unsubscribeSocial.current?.()
    unsubscribeSocial.current = window.api.onSocialCallback(async (payload) => {
      if (payload.error) {
        waiting.error = t('accountForms.addAuthFailedReason', {
          error: payload.error
        })
        return
      }
      if (!payload.code || !payload.state) return
      waiting.hint = t('accountForms.addExchangingToken')
      const res = await window.api.completeSocialLogin(payload.code, payload.state)
      if (!res.success || !res.data) {
        waiting.error = res.error || t('accountForms.addExchangeTokenFailed')
        return
      }
      await finishOnline(res.data)
    })
    const res = await window.api.startSocialLogin(provider, privateMode.value)
    waiting.opening = false
    if (!res.success) {
      waiting.error = res.error || t('accountForms.addStartLoginFailed')
      return
    }
    waiting.verificationUri = res.data?.loginUrl ?? ''
    waiting.hint = t('accountForms.addBrowserOpened')
    applyOpenInfo(res.data)
  }

  /** 根据实际打开方式更新提示，无痕失败时明确告知已回退 */
  function applyOpenInfo(info?: { privateMode: boolean; browser?: string }): void {
    if (!privateMode.value) return
    if (info?.privateMode) {
      waiting.hint = t('accountForms.addPrivateOpened', {
        browser: info.browser ?? t('accountForms.addBrowserFallback')
      })
      waiting.openedPrivately = true
      return
    }
    waiting.openedPrivately = false
    waiting.hint = t('accountForms.addPrivateUnavailable')
  }
  async function startBuilderId(): Promise<void> {
    beginWaiting('BuilderId')
    const res = await window.api.startBuilderIdLogin(DEFAULT_REGION, privateMode.value)
    waiting.opening = false
    if (!res.success || !res.data) {
      waiting.error = res.error || t('accountForms.addStartLoginFailed')
      return
    }
    waiting.userCode = res.data.userCode
    waiting.verificationUri = res.data.verificationUri
    waiting.hint = t('accountForms.addBrowserOpenedUserCode')
    applyOpenInfo(res.data)
    pollLogin(window.api.pollBuilderIdLogin, Math.max(2, res.data.interval) * 1000)
  }
  async function startEnterprise(): Promise<void> {
    if (!/^https:\/\//i.test(enterpriseForm.startUrl.trim())) {
      return void message.warning(t('accountForms.addStartUrlInvalid'))
    }
    beginWaiting('Enterprise')
    const startUrl = enterpriseForm.startUrl.trim()
    // 记住本次填写的地址与区域，下次打开自动回填
    void settingsStore.update({
      enterpriseStartUrl: startUrl,
      enterpriseRegion: enterpriseForm.region
    })
    const res = await window.api.startEnterpriseLogin(startUrl, enterpriseForm.region, privateMode.value)
    waiting.opening = false
    if (!res.success || !res.data) {
      waiting.error = res.error || t('accountForms.addStartLoginFailed')
      return
    }
    waiting.verificationUri = res.data.authorizeUrl
    waiting.hint = t('accountForms.addBrowserOpenedEnterprise')
    applyOpenInfo(res.data)
    pollLogin(window.api.pollEnterpriseLogin, ENTERPRISE_POLL_MS)
  }
  function pickProvider(key: OnlineLoginMethod): void {
    if (key === 'Google' || key === 'Github') return void startSocial(key)
    if (key === 'BuilderId') return void startBuilderId()
    step.value = 'enterprise'
  }
  function retryWaiting(): void {
    teardownLogin()
    waiting.error = ''
    if (waiting.method === 'Enterprise') void startEnterprise()
    else if (waiting.method === 'BuilderId') void startBuilderId()
    else void startSocial(waiting.method as 'Google' | 'Github')
  }
  function backToOnline(): void {
    teardownLogin()
    waiting.error = ''
    step.value = 'online'
  }
  function goBack(): void {
    if (step.value === 'waiting' || step.value === 'enterprise') backToOnline()
    else step.value = 'method'
  }
  function copyUserCode(): void {
    if (!waiting.userCode) return
    copyText(waiting.userCode, t('accountForms.addUserCodeCopied'))
  }
  async function reopenBrowser(): Promise<void> {
    if (!waiting.verificationUri) return
    const res = await window.api.openExternal(waiting.verificationUri, privateMode.value)
    if (res.success) applyOpenInfo(res.data)
  }

  // 本地凭证 / 手动凭证

  async function loadFromLocalKiro(): Promise<void> {
    loadingLocal.value = true
    try {
      const res = await window.api.readLocalKiroCredentials()
      if (!res.success || !res.data) return void message.error(res.error || t('accountForms.addReadFailed'))
      form.refreshToken = res.data.refreshToken
      form.clientId = res.data.clientId
      form.clientSecret = res.data.clientSecret
      form.region = res.data.region
      form.provider = res.data.provider
      step.value = 'oidc'
      message.success(t('accountForms.addLocalLoaded'))
    } finally {
      loadingLocal.value = false
    }
  }
  async function submitCredentials(): Promise<void> {
    if (!form.refreshToken.trim()) return void message.warning(t('accountForms.addRefreshTokenRequired'))
    if (!isSocial() && (!form.clientId.trim() || !form.clientSecret.trim())) {
      return void message.warning(t('accountForms.addIdcCredentialsRequired'))
    }
    submitting.value = true
    try {
      const res = await accountsStore.addByCredentials({
        refreshToken: form.refreshToken.trim(),
        clientId: form.clientId.trim() || undefined,
        clientSecret: form.clientSecret.trim() || undefined,
        region: form.region.trim() || DEFAULT_REGION,
        provider: form.provider,
        nickname: form.nickname.trim() || undefined,
        password: form.password.trim() || undefined
      })
      if (!res.ok) return void message.error(res.error || t('accountForms.addFailed'))
      message.success(
        t('accountForms.addSuccess', {
          email: res.account?.email
        })
      )
      close()
    } finally {
      submitting.value = false
    }
  }
  return (
    <Modal
      className="add-account-modal"
      open={props.open}
      footer={null}
      width={step.value === 'oidc' ? 620 : 480}
      title={null}
      closable={false}
      centered
      mask={{ closable: maskClosable.value }}
      onCancel={() => close()}
    >
      <div className="add-head">
        <div className="add-head-row">
          {step.value !== 'method' ? (
            <Button type="text" size="small" className="back" onClick={() => goBack()}>
              <ArrowLeftOutlined />
            </Button>
          ) : null}
          <h3 className="add-title">
            <span className="add-title-text">{stepTitle.value}</span>
          </h3>
          <Button type="text" size="small" className="close" onClick={() => close()}>
            ✕
          </Button>
        </div>
        <p className="add-sub">{stepSub.value}</p>
      </div>
      {step.value === 'method' ? (
        <div className="option-list">
          {methods.value.map((item) => (
            <button
              key={item.key}
              className="option"
              onClick={() => {
                item.key === 'local' ? loadFromLocalKiro() : (step.value = item.key)
              }}
            >
              <span className="option-icon">
                <item.icon />
              </span>
              <span className="option-text">
                <span className="option-title">
                  {item.title}{' '}
                  {item.recommended ? (
                    <Tag color="green" variant="filled">
                      {t('accountForms.addRecommended')}
                    </Tag>
                  ) : null}
                </span>
                <span className="option-desc">{item.desc}</span>
              </span>
              {item.key === 'local' && loadingLocal.value ? <LoadingOutlined /> : null}
            </button>
          ))}
          <div className="option-group-label">{t('accountForms.addImportGroupLabel')}</div>
          {importEntries.value.map((item) => (
            <button
              key={item.key}
              className="option"
              onClick={() => {
                gotoImport(item.key)
              }}
            >
              <span className="option-icon">
                <item.icon />
              </span>
              <span className="option-text">
                <span className="option-title">{item.title}</span>
                <span className="option-desc">{item.desc}</span>
              </span>
            </button>
          ))}
        </div>
      ) : step.value === 'online' ? (
        <>
          <div className="private-row">
            <span>
              <SafetyCertificateOutlined /> {t('accountForms.addPrivateMode')}{' '}
              <span className="add-sub" style={{ margin: '0 0 0 6px' }}>
                {t('accountForms.addPrivateModeHint')}
              </span>
            </span>
            <Switch
              checked={privateMode.value}
              onChange={(event) => {
                privateMode.value = event
              }}
            />
          </div>
          <div className="option-list">
            {providers.value.map((item) => (
              <button
                key={item.key}
                className="option"
                onClick={() => {
                  pickProvider(item.key)
                }}
              >
                <span
                  className="option-icon"
                  style={{
                    color: item.color
                  }}
                >
                  <item.icon />
                </span>
                <span className="option-text">
                  <span className="option-title">{item.title}</span>
                  <span className="option-desc">{item.desc}</span>
                </span>
              </button>
            ))}
          </div>
          <Alert
            type="warning"
            showIcon
            title={t('accountForms.addSocialProtocolWarning')}
            style={{ marginTop: '12px' }}
          />
        </>
      ) : step.value === 'enterprise' ? (
        <>
          <Form layout="vertical">
            <Form.Item label="SSO Start URL" required>
              <Input
                value={enterpriseForm.startUrl}
                placeholder="https://d-xxxxxxxxxx.awsapps.com/start"
                onChange={(event) => {
                  enterpriseForm.startUrl = event.target.value
                }}
              />
            </Form.Item>
            <Form.Item label={t('accountForms.addSsoRegion')}>
              <RegionSelect
                value={enterpriseForm.region}
                onValueChange={(event) => {
                  enterpriseForm.region = event
                }}
              />
            </Form.Item>
          </Form>
          <Button type="primary" block size="large" style={{ marginTop: '6px' }} onClick={() => startEnterprise()}>
            {t('accountForms.addOpenBrowserAuth')}
          </Button>
        </>
      ) : step.value === 'waiting' ? (
        <div className="waiting">
          {waiting.error ? (
            <Result
              status="error"
              title={waiting.error}
              subTitle={t('accountForms.addRetryHint')}
              extra={
                <Space>
                  <Button onClick={() => backToOnline()}>{t('common.back')}</Button>
                  <Button type="primary" onClick={() => retryWaiting()}>
                    {t('common.retry')}
                  </Button>
                </Space>
              }
            />
          ) : (
            <>
              <LoadingOutlined className="spinner" />
              <p className="add-sub" style={{ textAlign: 'center' }}>
                {waiting.hint}
              </p>
              {!waiting.opening ? (
                <>
                  {privateMode.value ? (
                    <div className="private-hint">
                      <Tag color={waiting.openedPrivately ? 'green' : 'orange'} variant="filled">
                        <SafetyCertificateOutlined />{' '}
                        {waiting.openedPrivately
                          ? t('accountForms.addPrivateWindowOpened')
                          : t('accountForms.addPrivateFallback')}
                      </Tag>
                    </div>
                  ) : null}
                  {waiting.userCode ? (
                    <div className="code-box">
                      <span className="code">{waiting.userCode}</span>
                      <Button type="text" size="small" onClick={() => copyUserCode()}>
                        <CopyOutlined />
                      </Button>
                    </div>
                  ) : null}
                </>
              ) : null}
              <Space size={12} style={{ justifyContent: 'center', width: '100%', marginTop: '22px' }}>
                {!waiting.opening ? (
                  <Button icon={<ReloadOutlined />} onClick={() => reopenBrowser()}>
                    {t('accountForms.addReopenBrowser')}
                  </Button>
                ) : null}
                <Button onClick={() => backToOnline()}>{t('common.cancel')}</Button>
              </Space>
            </>
          )}
        </div>
      ) : (
        <>
          <Form layout="vertical">
            <Form.Item label={t('accountForms.signInMethod')} required>
              <Select
                value={form.provider}
                options={PROVIDER_OPTIONS.value}
                onChange={(event) => {
                  form.provider = event
                }}
              />
            </Form.Item>
            <Form.Item label="Refresh Token" required>
              <Input.TextArea
                value={form.refreshToken}
                rows={3}
                placeholder={t('accountForms.addRefreshTokenPlaceholder')}
                allowClear
                onChange={(event) => {
                  form.refreshToken = event.target.value
                }}
              />
            </Form.Item>
            <Row gutter={12}>
              <Col span={12}>
                <Form.Item label="Client ID" required={!isSocial()}>
                  <Input
                    value={form.clientId}
                    disabled={isSocial()}
                    placeholder={
                      isSocial() ? t('accountForms.addSocialNoNeed') : t('accountForms.addClientIdPlaceholder')
                    }
                    allowClear
                    onChange={(event) => {
                      form.clientId = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item label="Client Secret" required={!isSocial()}>
                  <Input.Password
                    value={form.clientSecret}
                    disabled={isSocial()}
                    placeholder={
                      isSocial() ? t('accountForms.addSocialNoNeed') : t('accountForms.addClientSecretPlaceholder')
                    }
                    allowClear
                    onChange={(event) => {
                      form.clientSecret = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item label={t('accountForms.region')}>
              <RegionSelect
                value={form.region}
                onValueChange={(event) => {
                  form.region = event
                }}
              />
            </Form.Item>
            <Row gutter={12}>
              <Col span={12}>
                <Form.Item label={t('accountForms.addNicknameOptional')}>
                  <Input
                    value={form.nickname}
                    placeholder={t('accountForms.addNicknamePlaceholder')}
                    allowClear
                    onChange={(event) => {
                      form.nickname = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item label={t('accountForms.addPasswordOptional')}>
                  <Input
                    value={form.password}
                    placeholder={t('accountForms.addPasswordPlaceholder')}
                    allowClear
                    onChange={(event) => {
                      form.password = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
            </Row>
          </Form>
          <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
            <Button
              onClick={() => {
                step.value = 'method'
              }}
            >
              {t('common.back')}
            </Button>
            <Button
              type="primary"
              loading={submitting.value}
              icon={<CheckCircleFilled />}
              onClick={() => submitCredentials()}
            >
              {t('accountForms.addVerifyAndAdd')}
            </Button>
          </Space>
        </>
      )}
    </Modal>
  )
})

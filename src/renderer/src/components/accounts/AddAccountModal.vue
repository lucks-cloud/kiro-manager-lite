<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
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
} from '@ant-design/icons-vue'
import RegionSelect from '@/components/common/RegionSelect.vue'
import { t } from '@/i18n'
import { useAccountsStore } from '@/stores/accounts'
import { useSettingsStore } from '@/stores/settings'
import { isSocialIdp } from '@/utils/transfer'
import { copyText } from '@/utils/ui'
import { DEFAULT_REGION } from '@shared/regions'
import type {
  IdpType,
  IpcResult,
  LoginPollResult,
  OnlineLoginCredentials,
  OnlineLoginMethod
} from '@shared/types'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  'update:open': [boolean]
  /** 转交给导入弹窗：本弹窗会先关掉自己 */
  'open-import': ['file' | 'text']
}>()

const accountsStore = useAccountsStore()
const settingsStore = useSettingsStore()

type Step = 'method' | 'online' | 'enterprise' | 'waiting' | 'oidc' | 'local'

const step = ref<Step>('method')
const submitting = ref(false)
const loadingLocal = ref(false)

/** 无痕开关跟随全局设置，改动即持久化，下次打开沿用上次选择 */
const privateMode = computed({
  get: () => settingsStore.settings.loginPrivateMode,
  set: (value: boolean) => void settingsStore.update({ loginPrivateMode: value })
})

// 在线登录进行中的状态
const waiting = reactive({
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

const enterpriseForm = reactive({
  startUrl: settingsStore.settings.enterpriseStartUrl,
  region: settingsStore.settings.enterpriseRegion || DEFAULT_REGION
})

const form = reactive({
  refreshToken: '',
  clientId: '',
  clientSecret: '',
  region: DEFAULT_REGION,
  provider: 'BuilderId' as IdpType,
  nickname: '',
  password: ''
})

const methods = computed(() => [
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
const importEntries = computed(() => [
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
  emit('open-import', kind)
}

const providers = computed<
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
const PROVIDER_OPTIONS = computed<{ value: IdpType; label: string }[]>(() => [
  { value: 'BuilderId', label: t('accountForms.addProviderIdcOption', { name: 'Builder ID' }) },
  { value: 'Enterprise', label: t('accountForms.addProviderIdcOption', { name: 'Enterprise' }) },
  { value: 'Github', label: t('accountForms.addProviderSocialOption', { name: 'GitHub' }) },
  { value: 'Google', label: t('accountForms.addProviderSocialOption', { name: 'Google' }) }
])

/** 各步骤的标题与副标题；waiting 步骤的副标题是实时提示，单独取 */
const STEP_TEXT = computed<Record<Step, { title: string; sub: string }>>(() => ({
  method: { title: t('accountForms.addStepMethodTitle'), sub: t('accountForms.addStepMethodSub') },
  online: { title: t('accountForms.addStepOnlineTitle'), sub: t('accountForms.addStepOnlineSub') },
  enterprise: { title: 'Enterprise SSO', sub: t('accountForms.addStepEnterpriseSub') },
  waiting: { title: t('accountForms.addStepWaitingTitle'), sub: '' },
  oidc: { title: t('accountForms.addStepCredentialsTitle'), sub: t('accountForms.addStepCredentialsSub') },
  local: { title: t('accountForms.addStepCredentialsTitle'), sub: t('accountForms.addStepCredentialsSub') }
}))

/**
 * 只有停在「选择添加方式」这一步时允许点遮罩关闭。
 *
 * 再往后每一步都带着状态：在线登录已经拉起浏览器、正在等回调，
 * Enterprise 与 OIDC 则有填了一半的表单，误触遮罩就全白做了。
 * 从这些步骤返回到 method 后会自动恢复可关。
 */
const maskClosable = computed(() => step.value === 'method')

const stepTitle = computed(() => STEP_TEXT.value[step.value].title)
const stepSub = computed(() =>
  step.value === 'waiting' ? waiting.hint : STEP_TEXT.value[step.value].sub
)

let pollTimer: ReturnType<typeof setTimeout> | null = null
let unsubscribeSocial: (() => void) | null = null

function stopPolling(): void {
  if (pollTimer) clearTimeout(pollTimer)
  pollTimer = null
}

function teardownLogin(): void {
  stopPolling()
  unsubscribeSocial?.()
  unsubscribeSocial = null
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

watch(
  () => props.open,
  (open) => {
    if (open) resetAll()
    else teardownLogin()
  }
)

onUnmounted(teardownLogin)

function close(): void {
  emit('update:open', false)
}

// ============ 在线登录 ============

async function finishOnline(credentials: OnlineLoginCredentials): Promise<void> {
  waiting.hint = t('accountForms.addFetchingAccount')
  const res = await accountsStore.addByOnlineLogin(credentials)
  if (!res.ok) {
    waiting.error = res.error || t('accountForms.addFailed')
    return
  }
  message.success(t('accountForms.addSuccess', { email: res.account?.email }))
  close()
}

/** Enterprise 授权码回调由本地服务器接收，轮询只是取结果，间隔可以短一些 */
const ENTERPRISE_POLL_MS = 1500
/** 设备码接口回 slow_down 时的间隔增量 */
const SLOW_DOWN_STEP_MS = 5000

/**
 * 轮询授权结果。Builder ID 与 Enterprise 的处理完全一致：
 * 失败就把错误摆到界面上，完成就入库，否则按间隔继续等。
 * 服务端要求放慢（slow_down）时把间隔往上加。
 */
function pollLogin(
  request: () => Promise<IpcResult<LoginPollResult>>,
  intervalMs: number
): void {
  pollTimer = setTimeout(async () => {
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

  unsubscribeSocial?.()
  unsubscribeSocial = window.api.onSocialCallback(async (payload) => {
    if (payload.error) {
      waiting.error = t('accountForms.addAuthFailedReason', { error: payload.error })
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

// ============ 本地凭证 / 手动凭证 ============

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
    message.success(t('accountForms.addSuccess', { email: res.account?.email }))
    close()
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <a-modal
    :open="props.open"
    :footer="null"
    :width="step === 'oidc' ? 620 : 480"
    :title="null"
    :closable="false"
    :mask-closable="maskClosable"
    centered
    @cancel="close"
  >
    <div class="add-head">
      <div class="add-head-row">
        <a-button
          v-if="step !== 'method'"
          type="text"
          size="small"
          class="back"
          @click="goBack"
        >
          <ArrowLeftOutlined />
        </a-button>
        <h3 class="add-title">
          <span class="add-title-text">{{ stepTitle }}</span>
        </h3>
        <a-button type="text" size="small" class="close" @click="close">✕</a-button>
      </div>
      <p class="add-sub">{{ stepSub }}</p>
    </div>

    <!-- 方式选择 -->
    <div v-if="step === 'method'" class="option-list">
      <button
        v-for="item in methods"
        :key="item.key"
        class="option"
        @click="item.key === 'local' ? loadFromLocalKiro() : (step = item.key)"
      >
        <span class="option-icon"><component :is="item.icon" /></span>
        <span class="option-text">
          <span class="option-title">
            {{ item.title }}
            <a-tag v-if="item.recommended" color="green" :bordered="false">{{ $t('accountForms.addRecommended') }}</a-tag>
          </span>
          <span class="option-desc">{{ item.desc }}</span>
        </span>
        <LoadingOutlined v-if="item.key === 'local' && loadingLocal" />
      </button>

      <div class="option-group-label">{{ $t('accountForms.addImportGroupLabel') }}</div>
      <button
        v-for="item in importEntries"
        :key="item.key"
        class="option"
        @click="gotoImport(item.key)"
      >
        <span class="option-icon"><component :is="item.icon" /></span>
        <span class="option-text">
          <span class="option-title">{{ item.title }}</span>
          <span class="option-desc">{{ item.desc }}</span>
        </span>
      </button>
    </div>

    <!-- 在线登录：选择提供方 -->
    <template v-else-if="step === 'online'">
      <div class="private-row">
        <span>
          <SafetyCertificateOutlined />
          {{ $t('accountForms.addPrivateMode') }}
          <span class="add-sub" style="margin: 0 0 0 6px">{{ $t('accountForms.addPrivateModeHint') }}</span>
        </span>
        <a-switch v-model:checked="privateMode" />
      </div>
      <div class="option-list">
        <button
          v-for="item in providers"
          :key="item.key"
          class="option"
          @click="pickProvider(item.key)"
        >
          <span class="option-icon" :style="{ color: item.color }">
            <component :is="item.icon" />
          </span>
          <span class="option-text">
            <span class="option-title">{{ item.title }}</span>
            <span class="option-desc">{{ item.desc }}</span>
          </span>
        </button>
      </div>
      <a-alert
        type="warning"
        show-icon
        style="margin-top: 12px"
        :message="$t('accountForms.addSocialProtocolWarning')"
      />
    </template>

    <!-- Enterprise 表单 -->
    <template v-else-if="step === 'enterprise'">
      <a-form layout="vertical">
        <a-form-item label="SSO Start URL" required>
          <a-input
            v-model:value="enterpriseForm.startUrl"
            placeholder="https://d-xxxxxxxxxx.awsapps.com/start"
          />
        </a-form-item>
        <a-form-item :label="$t('accountForms.addSsoRegion')">
          <RegionSelect v-model:value="enterpriseForm.region" />
        </a-form-item>
      </a-form>
      <a-button type="primary" block size="large" style="margin-top: 6px" @click="startEnterprise">
        {{ $t('accountForms.addOpenBrowserAuth') }}
      </a-button>
    </template>

    <!-- 等待授权 -->
    <div v-else-if="step === 'waiting'" class="waiting">
      <template v-if="waiting.error">
        <a-result status="error" :title="waiting.error" :sub-title="$t('accountForms.addRetryHint')">
          <template #extra>
            <a-space>
              <a-button @click="backToOnline">{{ $t('common.back') }}</a-button>
              <a-button type="primary" @click="retryWaiting">{{ $t('common.retry') }}</a-button>
            </a-space>
          </template>
        </a-result>
      </template>
      <template v-else>
        <LoadingOutlined class="spinner" />
        <p class="add-sub" style="text-align: center">{{ waiting.hint }}</p>

        <!-- 浏览器打开成功后才展示无痕结果 / 验证码 / 重新打开 -->
        <template v-if="!waiting.opening">
          <div v-if="privateMode" class="private-hint">
            <a-tag :color="waiting.openedPrivately ? 'green' : 'orange'" :bordered="false">
              <SafetyCertificateOutlined />
              {{
                waiting.openedPrivately
                  ? $t('accountForms.addPrivateWindowOpened')
                  : $t('accountForms.addPrivateFallback')
              }}
            </a-tag>
          </div>

          <div v-if="waiting.userCode" class="code-box">
            <span class="code">{{ waiting.userCode }}</span>
            <a-button type="text" size="small" @click="copyUserCode">
              <CopyOutlined />
            </a-button>
          </div>
        </template>

        <a-space :size="12" style="justify-content: center; width: 100%; margin-top: 22px">
          <a-button v-if="!waiting.opening" @click="reopenBrowser">
            <template #icon><ReloadOutlined /></template>
            {{ $t('accountForms.addReopenBrowser') }}
          </a-button>
          <a-button @click="backToOnline">{{ $t('common.cancel') }}</a-button>
        </a-space>
      </template>
    </div>

    <!-- 凭证表单 -->
    <template v-else>
      <a-form layout="vertical">
        <a-form-item :label="$t('accountForms.signInMethod')" required>
          <a-select v-model:value="form.provider" :options="PROVIDER_OPTIONS" />
        </a-form-item>

        <a-form-item label="Refresh Token" required>
          <a-textarea
            v-model:value="form.refreshToken"
            :rows="3"
            :placeholder="$t('accountForms.addRefreshTokenPlaceholder')"
            allow-clear
          />
        </a-form-item>

        <a-row :gutter="12">
          <a-col :span="12">
            <a-form-item label="Client ID" :required="!isSocial()">
              <a-input
                v-model:value="form.clientId"
                :disabled="isSocial()"
                :placeholder="
                  isSocial() ? $t('accountForms.addSocialNoNeed') : $t('accountForms.addClientIdPlaceholder')
                "
                allow-clear
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="Client Secret" :required="!isSocial()">
              <a-input-password
                v-model:value="form.clientSecret"
                :disabled="isSocial()"
                :placeholder="
                  isSocial() ? $t('accountForms.addSocialNoNeed') : $t('accountForms.addClientSecretPlaceholder')
                "
                allow-clear
              />
            </a-form-item>
          </a-col>
        </a-row>

        <!-- 区域内部是「预设下拉 + 自定义输入」两个控件，独占一行才不会被挤变形 -->
        <a-form-item :label="$t('accountForms.region')">
          <RegionSelect v-model:value="form.region" />
        </a-form-item>

        <a-row :gutter="12">
          <a-col :span="12">
            <a-form-item :label="$t('accountForms.addNicknameOptional')">
              <a-input
                v-model:value="form.nickname"
                :placeholder="$t('accountForms.addNicknamePlaceholder')"
                allow-clear
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item :label="$t('accountForms.addPasswordOptional')">
              <a-input
                v-model:value="form.password"
                :placeholder="$t('accountForms.addPasswordPlaceholder')"
                allow-clear
              />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>

      <a-space style="width: 100%; justify-content: flex-end">
        <a-button @click="step = 'method'">{{ $t('common.back') }}</a-button>
        <a-button type="primary" :loading="submitting" @click="submitCredentials">
          <template #icon><CheckCircleFilled /></template>
          {{ $t('accountForms.addVerifyAndAdd') }}
        </a-button>
      </a-space>
    </template>
  </a-modal>
</template>

<style scoped>
.add-head {
  margin-bottom: 22px;
}

/* 箭头、标题、标签与关闭按钮按同一中线排列 */
.add-head-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.add-title {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
}

.add-title-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 无痕状态标签与上方提示文字之间留出呼吸空间 */
.private-hint {
  margin-top: 12px;
  text-align: center;
}

.add-sub {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--kal-muted);
}

.option-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 4px;
}

/* 内边距固定为 4px 并用等量负外边距抵消，箭头左缘落在内容区左缘，与下方提示语对齐 */
.back {
  flex: none;
  height: 28px;
  padding: 0 4px;
  margin-inline-start: -4px;
}

.close {
  flex: none;
}

/* 分组小标题：把「新增一个账号」与「批量导入已有账号」两类入口隔开 */
.option-group-label {
  margin-top: 4px;
  font-size: 12px;
  color: var(--kal-muted);
}

.option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 13px 14px;
  border: 1px solid var(--kal-border);
  border-radius: 14px;
  background: var(--kal-code-bg);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 0.16s ease,
    transform 0.16s ease,
    background 0.16s ease;
}

.option:hover {
  border-color: var(--kal-primary);
  transform: translateY(-1px);
}

.option-icon {
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: var(--kal-card-bg);
  font-size: 17px;
}

.option-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1 1 auto;
}

.option-title {
  font-size: 14px;
  font-weight: 600;
}

.option-desc {
  font-size: 12px;
  color: var(--kal-muted);
}

.private-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  margin-bottom: 12px;
  border-radius: 12px;
  background: var(--kal-code-bg);
  font-size: 13px;
}

.waiting {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 240px;
  padding: 16px 0 12px;
  /* 子项默认按内容撑宽，长错误文本会顶破弹窗；限制成满宽再由内部换行 */
  width: 100%;
  min-width: 0;
}

/*
 * 授权失败时 a-result 的标题直接放上游错误原文，可能是整段 JSON。
 * 这类串没有空格可断行，必须按字符断开，否则会横向溢出弹窗。
 */
.waiting :deep(.ant-result) { width: 100%; max-width: 100%; padding: 24px 16px; }
.waiting :deep(.ant-result-title) {
  font-size: 15px;
  line-height: 1.7;
  word-break: break-word;
  overflow-wrap: anywhere;
}
.waiting :deep(.ant-result-subtitle) { word-break: break-word; overflow-wrap: anywhere; }

.spinner {
  display: block;
  text-align: center;
  font-size: 34px;
  color: var(--kal-primary);
  margin: 6px 0 18px;
}

.code-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 14px;
  padding: 12px;
  border-radius: 12px;
  background: var(--kal-code-bg);
}

.code {
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 22px;
  letter-spacing: 3px;
  font-weight: 600;
}
</style>

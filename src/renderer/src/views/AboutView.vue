<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CheckCircleFilled,
  CheckOutlined,
  CloseCircleFilled,
  CommentOutlined,
  GithubOutlined,
  HeartFilled,
  HistoryOutlined,
  InfoCircleFilled,
  SyncOutlined,
  ThunderboltFilled
} from '@ant-design/icons-vue'
import ChangelogModal from '@/components/common/ChangelogModal.vue'
import { useSettingsStore } from '@/stores/settings'
import { useUpdateStore } from '@/stores/update'
import { APP_TAGLINE } from '@/utils/appInfo'
import { t } from '@/i18n'
import kiroLogo from '@/assets/kiro-logo.png'
import qqGroup from '@/assets/qq-group.jpg'
import authorAvatar from '@/assets/author_avatar.jpg'
import sponsorWechat from '@/assets/sponsor_wechat.jpg'
import sponsorAlipay from '@/assets/sponsor_alipay.jpg'

const settingsStore = useSettingsStore()
const updateStore = useUpdateStore()
const info = computed(() => settingsStore.appInfo)

// ============ 检查更新 ============
const checking = computed(() => updateStore.checking)
const checkResult = computed(() => updateStore.result)
const checkOpen = ref(false)
const checkError = ref('')
const groupOpen = ref(false)
const changelogOpen = ref(false)

/** 手动检查始终访问 GitHub；先打开状态弹窗，再在弹窗中呈现最终结果。 */
async function checkUpdate(): Promise<void> {
  if (checking.value) return
  checkError.value = ''
  checkOpen.value = true
  const response = await updateStore.checkNow()
  if (response.error) {
    checkError.value = response.error
    return
  }
  // 发现新版本时关闭状态弹窗，由全局 UpdateAvailableModal 接管更新详情。
  if (response.data?.hasUpdate) checkOpen.value = false
  else if (!response.data) checkError.value = t('app.aboutCheckEmpty')
}

function manualUpdate(): void {
  checkOpen.value = false
  open(REPO_URL)
}

/** 关于页展示的功能清单，按应用的模块顺序排列 */
const features = computed(() => [
  { name: t('app.featureAccountsName'), desc: t('app.featureAccountsDesc') },
  { name: t('app.featureKeysName'), desc: t('app.featureKeysDesc') },
  { name: t('app.featureGroupsName'), desc: t('app.featureGroupsDesc') },
  { name: t('app.featureQuickLoginName'), desc: t('app.featureQuickLoginDesc') },
  { name: t('app.featureRefreshName'), desc: t('app.featureRefreshDesc') },
  { name: t('app.featureChatTestName'), desc: t('app.featureChatTestDesc') },
  { name: t('app.featureSubscriptionName'), desc: t('app.featureSubscriptionDesc') },
  { name: t('app.featureProxyName'), desc: t('app.featureProxyDesc') },
  { name: t('app.featureClientsName'), desc: t('app.featureClientsDesc') },
  { name: t('app.featureGatewayName'), desc: t('app.featureGatewayDesc') },
  { name: t('app.featureUsageName'), desc: t('app.featureUsageDesc') },
  { name: t('app.featureImportExportName'), desc: t('app.featureImportExportDesc') },
  { name: t('app.featureToolsName'), desc: t('app.featureToolsDesc') },
  { name: t('app.featurePrivacyName'), desc: t('app.featurePrivacyDesc') },
  { name: t('app.featureLogsName'), desc: t('app.featureLogsDesc') },
  { name: t('app.featureSettingsName'), desc: t('app.featureSettingsDesc') },
  { name: t('app.featureUpdateName'), desc: t('app.featureUpdateDesc') },
  { name: t('app.featureDesktopName'), desc: t('app.featureDesktopDesc') }
])

/** 本项目仓库地址，头部按钮与检查更新指向同一个仓库 */
const REPO_URL = 'https://github.com/lucks-cloud/kiro-manager-lite'

const author = {
  name: 'lucks-cloud',
  url: 'https://github.com/lucks-cloud',
  avatar: authorAvatar
}

const sponsors = computed(() => [
  { label: t('app.sponsorWechat'), image: sponsorWechat },
  { label: t('app.sponsorAlipay'), image: sponsorAlipay }
])

/** 致谢的开源项目：名称点击跳转 GitHub */
const credits = computed(() => [
  {
    name: 'Kiro-account-manager',
    url: 'https://github.com/chaogei/Kiro-account-manager',
    desc: t('app.creditAccountManager')
  },
  {
    name: 'Kiro-Go',
    url: 'https://github.com/Quorinex/Kiro-Go',
    desc: t('app.creditKiroGo')
  },
  {
    name: 'kiro.rs',
    url: 'https://github.com/hank9999/kiro.rs',
    desc: t('app.creditKiroRs')
  },
  {
    name: 'new-api',
    url: 'https://github.com/QuantumNous/new-api',
    desc: t('app.creditNewApi')
  },
  {
    name: 'sub2api',
    url: 'https://github.com/touwaeriol/sub2api',
    desc: t('app.creditSub2api')
  },
  {
    name: 'Kiro',
    url: 'https://github.com/kirodotdev/Kiro',
    desc: t('app.creditKiro')
  }
])

function open(url: string): void {
  void window.api.openExternal(url)
}
</script>

<template>
  <div>
    <!-- 头部：品牌标识、版本和快捷操作 -->
    <section class="hero">
      <span class="hero-blob hero-blob-a" />
      <span class="hero-blob hero-blob-b" />
      <div class="hero-main">
        <img class="hero-logo" :src="kiroLogo" alt="Kiro Manager Lite" />
        <h2 class="hero-title">Kiro Manager Lite</h2>
        <p class="hero-version muted">{{ $t('app.aboutVersion', { version: info?.version || '-' }) }}</p>
        <a-space :size="12" wrap style="justify-content: center">
          <a-button :loading="checking" @click="checkUpdate">
            <template #icon><SyncOutlined /></template>
            {{ $t('app.aboutCheckUpdate') }}
          </a-button>
          <a-button @click="groupOpen = true">
            <template #icon><CommentOutlined /></template>
            {{ $t('app.aboutJoinGroup') }}
          </a-button>
          <a-button @click="open(REPO_URL)">
            <template #icon><GithubOutlined /></template>
            GitHub
          </a-button>
          <a-button @click="changelogOpen = true">
            <template #icon><HistoryOutlined /></template>
            {{ $t('app.aboutChangelog') }}
          </a-button>
        </a-space>
      </div>
    </section>

    <a-card size="small" :title="$t('app.aboutVersionInfo')" style="margin-bottom: 16px">
      <a-descriptions :column="2" size="small">
        <a-descriptions-item :label="$t('app.aboutAppVersion')">{{ info?.version || '-' }}</a-descriptions-item>
        <a-descriptions-item :label="$t('app.aboutPlatform')">{{ info?.platform || '-' }}</a-descriptions-item>
        <a-descriptions-item label="Electron">{{ info?.electron || '-' }}</a-descriptions-item>
        <a-descriptions-item label="Chromium">{{ info?.chrome || '-' }}</a-descriptions-item>
        <a-descriptions-item label="Node">{{ info?.node || '-' }}</a-descriptions-item>
        <a-descriptions-item :label="$t('app.aboutTechStack')">Vue 3 · Vite · Pinia · Ant Design Vue · Electron</a-descriptions-item>
      </a-descriptions>
    </a-card>

    <a-card size="small" class="intro-card" style="margin-bottom: 16px">
      <template #title>
        <span class="card-title">
          <InfoCircleFilled class="card-title-icon" />
          {{ $t('app.aboutIntroTitle') }}
        </span>
      </template>
      <p class="intro-text">{{ APP_TAGLINE }}</p>
      <p class="intro-text">
        {{ $t('app.aboutIntroText') }}
      </p>
    </a-card>

    <a-card size="small" class="feature-card" style="margin-bottom: 16px">
      <template #title>
        <span class="card-title">
          <ThunderboltFilled class="card-title-icon" />
          {{ $t('app.aboutFeatures') }}
        </span>
      </template>
      <ul class="feature-list">
        <li v-for="item in features" :key="item.name" class="feature-item">
          <CheckOutlined class="feature-check" />
          <span class="feature-name">{{ item.name }}</span>
          <span class="feature-sep">{{ $t('app.colon') }}</span>
          <span class="feature-desc muted">{{ item.desc }}</span>
        </li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('app.aboutAuthor')" style="margin-bottom: 16px">
      <div class="author">
        <a-avatar :size="56" :src="author.avatar" :alt="$t('app.aboutAuthorAvatar')" />
        <div class="author-main">
          <div class="author-name">{{ author.name }}</div>
          <!-- 保留 href 让链接可聚焦，实际跳转交给系统浏览器 -->
          <a
            class="author-link mono"
            :href="author.url"
            @click.prevent="open(author.url)"
          >
            {{ author.url }}
          </a>
        </div>
        <a-button @click="open(author.url)">
          <template #icon><GithubOutlined /></template>
          {{ $t('app.aboutGithubHome') }}
        </a-button>
      </div>
    </a-card>

    <a-card size="small" :title="$t('app.aboutSponsor')" style="margin-bottom: 16px">
      <p class="muted" style="margin: 0 0 14px">
        <HeartFilled style="color: #eb2f96" />
        {{ $t('app.aboutSponsorText') }}
      </p>
      <div class="sponsor-grid">
        <div v-for="item in sponsors" :key="item.label" class="sponsor-item">
          <img class="sponsor-qr" :src="item.image" :alt="$t('app.aboutSponsorQrAlt', { name: item.label })" />
          <span class="sponsor-label muted">{{ item.label }}</span>
        </div>
      </div>
    </a-card>

    <a-card size="small" :title="$t('app.aboutCredits')" class="credits-card">
      <p class="muted" style="margin: 0 0 12px">
        {{ $t('app.aboutCreditsText') }}
      </p>
      <ul class="feature-list">
        <li v-for="item in credits" :key="item.url" class="feature-item">
          <GithubOutlined class="feature-check" />
          <!-- 保留 href 让链接可聚焦，实际跳转交给系统浏览器 -->
          <a class="feature-name credit-link" :href="item.url" @click.prevent="open(item.url)">{{ item.name }}</a>
          <span class="feature-sep">{{ $t('app.colon') }}</span>
          <span class="feature-desc muted">{{ item.desc }}</span>
        </li>
      </ul>
    </a-card>

    <!-- 手动检查状态：点击后立即打开，加载、失败、已是最新版都在同一弹窗内呈现。 -->
    <a-modal
      v-if="checkOpen"
      v-model:open="checkOpen"
      :title="$t('app.aboutCheckUpdate')"
      :width="420"
      centered
      :closable="!checking"
      :mask-closable="!checking"
      :keyboard="!checking"
    >
      <div class="check-result" aria-live="polite">
        <template v-if="checking">
          <a-spin size="large" class="check-spinner" />
          <div class="check-title">{{ $t('app.aboutChecking') }}</div>
          <div class="check-detail muted">{{ $t('app.aboutCheckingDetail') }}</div>
        </template>
        <template v-else-if="checkError">
          <CloseCircleFilled class="check-icon error" />
          <div class="check-title">{{ $t('app.aboutCheckFailed') }}</div>
          <div class="check-error">{{ checkError }}</div>
          <div class="check-detail muted">{{ $t('app.aboutCheckFailedDetail') }}</div>
        </template>
        <template v-else>
          <CheckCircleFilled class="check-icon ok" />
          <div class="check-title">{{ $t('app.aboutUpToDate') }}</div>
          <div class="check-detail muted">
            {{ $t('app.aboutCurrentVersion', { version: checkResult?.current || info?.version || '-' }) }}
          </div>
        </template>
      </div>
      <template #footer>
        <span v-if="checking" class="check-footer-loading muted">{{ $t('app.aboutCheckingFooter') }}</span>
        <template v-else-if="checkError">
          <a-button @click="checkOpen = false">{{ $t('common.close') }}</a-button>
          <a-button @click="checkUpdate">
            <template #icon><SyncOutlined /></template>
            {{ $t('app.aboutRecheck') }}
          </a-button>
          <a-button type="primary" @click="manualUpdate">
            <template #icon><GithubOutlined /></template>
            {{ $t('app.aboutManualUpdate') }}
          </a-button>
        </template>
        <a-button v-else type="primary" @click="checkOpen = false">{{ $t('app.aboutGotIt') }}</a-button>
      </template>
    </a-modal>

    <ChangelogModal v-model:open="changelogOpen" :repo-url="REPO_URL" />

    <!-- 用户交流群 -->
    <a-modal v-model:open="groupOpen" :title="$t('app.aboutGroupTitle')" :width="440" centered :footer="null">
      <div class="group-box">
        <img class="group-qr" :src="qqGroup" :alt="$t('app.aboutGroupQrAlt')" />
        <span class="muted group-tip">{{ $t('app.aboutGroupTip') }}</span>
      </div>
    </a-modal>
  </div>
</template>

<style scoped>
/* ============ 关于本应用 / 主要功能 ============ */
.card-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.card-title-icon {
  color: var(--kal-primary);
}

.intro-card :deep(.ant-card-body),
.feature-card :deep(.ant-card-body) {
  padding: 16px;
}

.intro-text {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.9;
}

.intro-text:last-child {
  margin-bottom: 0;
}

.feature-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.feature-item {
  display: flex;
  align-items: baseline;
  gap: 2px;
  padding: 4px 0;
  font-size: 13px;
  line-height: 1.8;
}

.feature-check {
  flex: 0 0 auto;
  margin-right: 6px;
  color: var(--kal-primary);
  font-size: 12px;
}

.feature-name {
  flex: 0 0 auto;
  font-weight: 600;
  color: var(--kal-primary);
}

.feature-sep {
  flex: 0 0 auto;
  color: var(--kal-muted);
}

/* 说明文字占据剩余宽度，长句在窄窗口下正常换行 */
.feature-desc {
  flex: 1 1 auto;
  min-width: 0;
}

.credits-card :deep(.ant-card-body) {
  padding: 16px;
}

/* 项目名是链接：悬停加下划线，与正文里的其它外链一致 */
.credit-link:hover,
.credit-link:focus-visible {
  text-decoration: underline;
  outline: none;
}

/* 最后一张卡片别贴着内容区底边 */
.credits-card {
  margin-bottom: 24px;
}

/* ============ 头部横幅 ============ */
.hero {
  position: relative;
  overflow: hidden;
  margin-bottom: 16px;
  padding: 40px 24px 36px;
  border: 1px solid var(--kal-border);
  border-radius: 12px;
  background: var(--kal-card-bg);
  text-align: center;
}

.hero-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(40px);
  background: radial-gradient(circle, var(--kal-primary), transparent 70%);
  opacity: 0.18;
  pointer-events: none;
}

.hero-blob-a {
  top: -60px;
  right: -30px;
  width: 180px;
  height: 180px;
}

.hero-blob-b {
  bottom: -60px;
  left: -20px;
  width: 150px;
  height: 150px;
}

.hero-main {
  position: relative;
}

/* 品牌标识：logo 单独居中，应用名放在下方 */
.hero-logo {
  display: block;
  width: 72px;
  height: 72px;
  margin: 0 auto;
  border-radius: 18px;
  object-fit: cover;
}

.hero-title {
  margin: 18px 0 8px;
  font-size: 22px;
  font-weight: 700;
  color: var(--kal-primary);
}

.hero-version {
  margin: 0 0 24px;
  font-size: 13px;
}

/* ============ 检查更新弹窗 ============ */
.check-result {
  text-align: center;
  padding: 8px 0 4px;
}

.check-icon {
  font-size: 40px;
}

.check-icon.ok {
  color: #52c41a;
}

.check-icon.error {
  color: #ff4d4f;
}

.check-spinner {
  display: inline-flex;
  margin: 2px 0 4px;
}

.check-detail {
  max-width: 340px;
  margin: 0 auto;
  font-size: 12.5px;
  line-height: 1.7;
}

.check-error {
  max-width: 350px;
  margin: 0 auto 6px;
  color: #ff4d4f;
  font-size: 12.5px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.check-footer-loading {
  display: inline-block;
  padding: 5px 0;
  font-size: 12px;
}

.check-title {
  margin: 10px 0 6px;
  font-size: 16px;
  font-weight: 600;
}

/* ============ 交流群弹窗 ============ */
.group-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

/* 原图是竖长图，宽度撑满弹窗的同时限高，避免小窗口下弹窗超出视口 */
.group-qr {
  width: 100%;
  max-width: 380px;
  height: auto;
  max-height: 62vh;
  object-fit: contain;
  border-radius: 8px;
  background: #fff;
}

.group-tip {
  font-size: 12px;
}

.author {
  display: flex;
  align-items: center;
  gap: 14px;
}

.author-main {
  flex: 1 1 auto;
  min-width: 0;
}

.author-name {
  font-size: 16px;
  font-weight: 600;
}

.author-link {
  font-size: 12px;
  word-break: break-all;
}

.sponsor-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.sponsor-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px;
  border-radius: 10px;
  background: var(--kal-block-bg);
}

/* 只固定宽度，高度按原图比例走，避免二维码被压变形 */
.sponsor-qr {
  width: 260px;
  height: auto;
  border-radius: 8px;
  background: #fff;
}

.sponsor-label {
  font-size: 12px;
}
</style>

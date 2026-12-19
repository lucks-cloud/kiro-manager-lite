<script setup lang="ts">
/**
 * 订阅入口弹窗。
 *
 * 点订阅标签就立刻开这个弹窗，查询在弹窗里做：
 *   - 已订阅：拿到 Stripe 账单管理链接 → 用内置浏览器打开，弹窗随即关闭；
 *   - 未订阅：列出可开通档位，每个档位两个动作（开通并支付 / 只复制支付链接）；
 *   - 查询失败：就地显示错误并给「重试」，不必关掉重来。
 *
 * 加载态放在弹窗里而不是让标签转圈：接口要先开一次门户首页取 CSRF，
 * 再加一到两次 CBOR 调用，等待期是实打实的，卡片上一个小转圈说明不了发生了什么。
 */
import { computed, onMounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import {
  CopyOutlined,
  CreditCardOutlined,
  ShoppingCartOutlined,
  SyncOutlined
} from '@ant-design/icons-vue'
import { t } from '@/i18n'
import { freshAccount as ensureFreshAccount } from '@/utils/freshAccount'
import { copyText } from '@/utils/ui'
import { toPlain } from '@/utils/ipc'
import { errorMessage } from '@shared/errors'
import type { Account, SubscriptionPlan } from '@shared/types'

const props = defineProps<{ account: Account }>()

const emit = defineEmits<{ close: [] }>()

const loading = ref(true)
const refreshingToken = ref(false)
const error = ref('')
const plans = ref<SubscriptionPlan[]>([])
const disclaimer = ref<string[]>([])

/** 正在请求链接的 `档位:动作`，同一时刻只让被点的那个按钮转圈 */
const busy = ref('')

/** 当前套餐：接口回的原始订阅类型能直接对上档位的 subscriptionType */
const currentType = computed(() => props.account.subscription.rawType || '')

/** 门户接口要未过期的 token，按需续期（见 utils/freshAccount） */
function freshAccount(): Promise<Account> {
  return ensureFreshAccount(props.account, (v) => (refreshingToken.value = v))
}

/**
 * 查订阅入口。已订阅的账号直接开账单页并关掉弹窗，
 * 未订阅的账号留下档位列表。
 */
async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const res = await window.api.getSubscriptionEntry(toPlain(await freshAccount()))
    if (!res.success || !res.data) {
      error.value = res.error || t('accountForms.subQueryFailed')
      return
    }

    const entry = res.data
    if (entry.manageUrl) {
      const opened = await window.api.openInAppBrowser(
        entry.manageUrl,
        t('accountForms.subManageWindowTitle', { email: props.account.email })
      )
      if (!opened.success) {
        error.value = opened.error || t('accountForms.subOpenBillingFailed')
        return
      }
      message.success(t('accountForms.subBillingOpened'))
      emit('close')
      return
    }

    plans.value = entry.plans
    disclaimer.value = entry.disclaimer
    if (!entry.plans.length) error.value = t('accountForms.noPlansReturned')
  } catch (e) {
    // 续期失败也走同一个失败态，用户点重试即可重来
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

onMounted(load)

function priceText(plan: SubscriptionPlan): string {
  if (plan.amount <= 0) return t('accountForms.free')
  // 接口给的是 USD / per month 这种拆开的字段，这里拼成一句
  return `${plan.currency === 'USD' ? '$' : ''}${plan.amount}${plan.currency === 'USD' ? '' : ` ${plan.currency}`}`
}

/** 生成结算链接；失败统一提示，成功后交给调用方决定打开还是复制 */
async function checkoutUrl(plan: SubscriptionPlan, action: string): Promise<string> {
  if (busy.value) return ''
  busy.value = `${plan.subscriptionType}:${action}`
  try {
    const res = await window.api.createSubscriptionCheckout(
      toPlain(await freshAccount()),
      plan.subscriptionType
    )
    if (!res.success || !res.data?.url) {
      message.error(res.error || t('accountForms.subCheckoutFailed'))
      return ''
    }
    return res.data.url
  } catch (e) {
    message.error(errorMessage(e))
    return ''
  } finally {
    busy.value = ''
  }
}

async function openCheckout(plan: SubscriptionPlan): Promise<void> {
  const url = await checkoutUrl(plan, 'open')
  if (!url) return
  const res = await window.api.openInAppBrowser(
    url,
    t('accountForms.subCheckoutWindowTitle', { plan: plan.title, email: props.account.email })
  )
  if (!res.success) return void message.error(res.error || t('accountForms.subOpenCheckoutFailed'))
  message.success(t('accountForms.subCheckoutOpened'))
}

async function copyCheckout(plan: SubscriptionPlan): Promise<void> {
  const url = await checkoutUrl(plan, 'copy')
  if (!url) return
  copyText(url, t('accountForms.subCheckoutCopied'))
}
</script>

<template>
  <a-modal :open="true" centered width="820px" :footer="null" @cancel="emit('close')">
    <template #title>
      <span class="modal-title">
        <CreditCardOutlined />
        {{ $t('accountForms.subTitle') }}
      </span>
    </template>

    <!-- 三种状态共用同一块区域，高度固定：加载完不会整块跳一下 -->
    <div class="modal-body">
      <div v-if="loading" class="stage">
        <a-spin size="large" />
        <span class="stage-text muted">
          {{ refreshingToken ? $t('accountForms.renewingToken') : $t('accountForms.subLoading') }}
        </span>
      </div>

      <!-- 失败态与测活弹窗同一套：图标 + 标题 + 原始报错 + 关闭 / 重试 -->
      <div v-else-if="error" class="stage">
        <a-result status="error" :title="$t('accountForms.subQueryFailedTitle')" :sub-title="error">
          <template #extra>
            <a-space>
              <a-button @click="emit('close')">{{ $t('common.close') }}</a-button>
              <a-button type="primary" @click="load">
                <template #icon><SyncOutlined /></template>
                {{ $t('common.retry') }}
              </a-button>
            </a-space>
          </template>
        </a-result>
      </div>

      <template v-else>
        <p class="tip muted">
          {{ $t('accountForms.subNoSubscriptionTip', { email: props.account.email }) }}
        </p>

        <div class="plan-grid">
          <div
            v-for="plan in plans"
            :key="plan.subscriptionType"
            class="plan-card"
            :class="{ 'is-current': plan.subscriptionType === currentType }"
          >
            <div class="plan-head">
              <span class="plan-title">{{ plan.title }}</span>
              <a-tag v-if="plan.subscriptionType === currentType" color="green" :bordered="false">
                {{ $t('accountForms.subCurrentPlan') }}
              </a-tag>
            </div>

            <div class="plan-price">
              <strong>{{ priceText(plan) }}</strong>
              <span v-if="plan.billingInterval" class="muted">{{ plan.billingInterval }}</span>
            </div>

            <div v-if="plan.featureHeader" class="plan-feature-head muted">
              {{ plan.featureHeader }}
            </div>

            <ul class="plan-features">
              <li v-for="(feature, index) in plan.features" :key="index">{{ feature }}</li>
            </ul>

            <!-- 付款与复制链接放一组：同一件事的两种落地方式，摆在一起最省解释 -->
            <a-space-compact class="plan-actions" block>
              <a-button
                type="primary"
                block
                :disabled="plan.amount <= 0 || !!busy"
                :loading="busy === `${plan.subscriptionType}:open`"
                @click="openCheckout(plan)"
              >
                <template #icon><ShoppingCartOutlined /></template>
                {{ plan.amount <= 0 ? $t('accountForms.subNoPayment') : $t('accountForms.subCheckout') }}
              </a-button>
              <a-button
                :disabled="plan.amount <= 0 || !!busy"
                :loading="busy === `${plan.subscriptionType}:copy`"
                :title="$t('accountForms.subCopyOnlyTip')"
                @click="copyCheckout(plan)"
              >
                <template #icon><CopyOutlined /></template>
              </a-button>
            </a-space-compact>
          </div>
        </div>

        <ul v-if="disclaimer.length" class="plan-disclaimer muted">
          <li v-for="(line, index) in disclaimer" :key="index">{{ line }}</li>
        </ul>
      </template>
    </div>
  </a-modal>
</template>

<style scoped>
.modal-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

/*
 * 三种状态（加载 / 失败 / 档位列表）共用这一块，高度固定 560px：
 * 查询快的时候弹窗不会先小后大跳一下，档位列表也正好摆得下两排卡片。
 */
.modal-body {
  display: flex;
  flex-direction: column;
  min-height: 560px;
}

/* 加载与失败都居中一列，占满整块高度 */
.stage {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.stage-text {
  font-size: 13px;
}

.stage :deep(.ant-result) {
  padding: 0;
}

/* 报错原文可能很长，限宽并允许换行，避免把弹窗顶宽 */
.stage :deep(.ant-result-subtitle) {
  max-width: 620px;
  margin: 0 auto;
  word-break: break-word;
}

/* antd 默认 24px，报错文案多行时和按钮贴得太近，这里拉开一些 */
.stage :deep(.ant-result-extra) {
  margin-top: 80px;
}

.tip {
  margin: 0 0 14px;
  font-size: 12px;
}

/* 档位数量由接口决定（现在 5 个），按可用宽度自动排，不写死列数 */
.plan-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}

.plan-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border: 1px solid var(--kal-border);
  border-radius: 12px;
  background: var(--kal-card-bg);
}

.plan-card.is-current {
  border-color: #52c41a;
}

.plan-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.plan-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan-price {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.plan-price strong {
  font-size: 22px;
  line-height: 1.2;
}

.plan-price span {
  font-size: 12px;
}

.plan-feature-head {
  font-size: 12px;
}

/* 特性条数各档位不同，用弹性占位把动作按钮顶到卡片底部，一排卡片按钮对齐 */
.plan-features {
  flex: 1 1 auto;
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.8;
}

.plan-actions {
  display: flex;
  margin-top: 2px;
}

/* 主按钮吃掉剩余宽度，复制按钮按图标宽 */
.plan-actions :deep(.ant-btn:first-child) {
  flex: 1 1 auto;
}

.plan-actions :deep(.ant-btn:last-child) {
  flex: 0 0 auto;
}

.plan-disclaimer {
  margin: 14px 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.7;
}

.muted {
  color: var(--kal-muted);
}
</style>

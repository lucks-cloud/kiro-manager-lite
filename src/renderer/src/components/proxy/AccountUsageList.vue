<script setup lang="ts">
import { computed, onBeforeUnmount, shallowReactive, type ObjectDirective } from 'vue'
import type { ProxyAccountUsage } from '@shared/types'
import { displayEmail } from '@/utils/display'
import { formatCredits } from '@/utils/format'
import { usePrivacy } from '@/composables/usePrivacy'

const props = defineProps<{ rows: ProxyAccountUsage[]; showAll: boolean }>()
const { maskAccount } = usePrivacy()
const hideEmail = computed(() => maskAccount('email'))
// Keep the page's own scrollbar, including for jumps to the last row.
// One observer for all blocks, with no scroll listener or per-row measurement.
const size = 48
const blocks = computed(() => Math.ceil(props.rows.length / size))
const nearby = shallowReactive(new Set<number>())
const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.target.isConnected) continue
    const index = Number((entry.target as HTMLElement).dataset.block)
    if (entry.isIntersecting) nearby.add(index)
    else nearby.delete(index)
  }
}, { rootMargin: '640px 0px' })
const vBlock: ObjectDirective<HTMLElement> = {
  mounted(el) { observer?.observe(el) },
  beforeUnmount(el) {
    observer?.unobserve(el)
    nearby.delete(Number(el.dataset.block))
  }
}
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div class="usage-list">
    <div v-for="n in blocks" :key="n" v-block :data-block="n" class="usage-block"
      :style="{ '--count': Math.min(size, rows.length - (n - 1) * size) }">
      <template v-if="showAll || !observer || blocks <= 2 || nearby.has(n)">
        <div v-for="item in rows.slice((n - 1) * size, n * size)" :key="item.accountId" class="usage-row">
          <span class="usage-email">{{ displayEmail(item.email, hideEmail) }}</span>
          <span class="muted">{{ $t('proxy.usageRequests', { count: item.requests }) }}</span>
          <span v-if="item.failed" class="warn">{{ $t('proxy.usageFailed', { count: item.failed }) }}</span>
          <span class="credit">{{ $t('proxy.usageCredits', { credits: formatCredits(item.credits, true) }) }}</span>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.usage-block { height: calc(var(--count) * 26px); }
.usage-row { display: flex; align-items: center; gap: 12px; font-size: 12.5px; line-height: 20px; padding-bottom: 6px; white-space: nowrap; }
.usage-email { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.credit { color: var(--kal-primary); font-weight: 600; }
.warn { color: #d48806; }
.muted { color: var(--kal-muted); }
</style>

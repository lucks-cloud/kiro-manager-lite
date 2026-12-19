import { useCallback, useState } from 'react'
import { useDerived, useShallowState } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './AccountUsageList.css'
import type { ProxyAccountUsage } from '@shared/types'
import { displayEmail } from '@/utils/display'
import { formatCredits } from '@/utils/format'
import { getPrivacy } from '@/utils/privacy'

type Props = {
  rows: ProxyAccountUsage[]
  showAll: boolean
}

export default observer(function AccountUsageList(props: Props) {
  const { maskAccount } = getPrivacy()
  const hideEmail = useDerived(() => maskAccount('email'))
  // Keep the page's own scrollbar, including for jumps to the last row.
  // One observer for all blocks, with no scroll listener or per-row measurement.
  const size = 48
  const blocks = useDerived(() => Math.ceil(props.rows.length / size), [props.rows])
  const nearby = useShallowState(new Set<number>())
  const [viewport] = useState(() =>
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.target.isConnected) continue
              const index = Number((entry.target as HTMLElement).dataset.block)
              if (entry.isIntersecting) nearby.add(index)
              else nearby.delete(index)
            }
          },
          {
            rootMargin: '640px 0px'
          }
        )
  )
  const observeBlock = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el || !viewport) return
      viewport.observe(el)
      return () => {
        viewport.unobserve(el)
        nearby.delete(Number(el.dataset.block))
      }
    },
    [nearby, viewport]
  )
  return (
    <div className="usage-list">
      {Array.from({ length: blocks.value }, (_, i) => i + 1).map((n) => (
        <div
          key={n}
          data-block={n}
          ref={observeBlock}
          className="usage-block"
          style={{
            '--count': Math.min(size, props.rows.length - (n - 1) * size)
          }}
        >
          {props.showAll || !viewport || blocks.value <= 2 || nearby.has(n)
            ? props.rows.slice((n - 1) * size, n * size).map((item) => (
                <div key={item.accountId} className="usage-row">
                  <span className="usage-email">{displayEmail(item.email, hideEmail.value)}</span>
                  <span className="muted">
                    {t('proxy.usageRequests', {
                      count: item.requests
                    })}
                  </span>
                  {item.failed ? (
                    <span className="warn">
                      {t('proxy.usageFailed', {
                        count: item.failed
                      })}
                    </span>
                  ) : null}
                  <span className="credit">
                    {t('proxy.usageCredits', {
                      credits: formatCredits(item.credits, true)
                    })}
                  </span>
                </div>
              ))
            : null}
        </div>
      ))}
    </div>
  )
})

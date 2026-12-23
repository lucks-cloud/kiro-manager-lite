import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import ItemFilterPanel, { buildChips, toggle } from '@/components/common/ItemFilterPanel'
import { TOKEN_STATE_META, getAccountsStore, type TokenState } from '@/stores/accounts'
import { IDP_META, STATUS_META } from '@/utils/format'
import type { IdpType } from '@shared/types'

export default observer(function AccountFilterPanel() {
  const accountsStore = getAccountsStore()
  const filter = useDerived(() => accountsStore.filter)

  /**
   * chip 列表：选项来自元数据表，数量直接复用 store 里已经算好的 stats，
   * 不为筛选面板单独遍历一遍账号。
   */
  const idpChips = useDerived(() => buildChips<IdpType>(IDP_META, accountsStore.stats.byIdp))
  const tokenChips = useDerived(() => buildChips<TokenState>(TOKEN_STATE_META, accountsStore.tokenStats))
  function toggleIdp(value: IdpType): void {
    filter.value.idps = toggle(filter.value.idps, value)
  }
  function toggleTokenState(value: TokenState): void {
    filter.value.tokenStates = toggle(filter.value.tokenStates, value)
  }
  function reset(): void {
    accountsStore.applyFilter({
      search: filter.value.search
    })
  }
  return (
    <ItemFilterPanel
      filter={filter.value}
      statusMeta={STATUS_META}
      bySubscription={accountsStore.stats.bySubscription}
      byStatus={accountsStore.stats.byStatus}
      byModelCount={accountsStore.stats.byModelCount}
      matchedText={t('accountTasks.filterMatched', {
        count: accountsStore.filtered.length
      })}
      extra={
        <>
          <div className="filter-row">
            <span className="filter-label">{t('accountTasks.filterSignInMethod')}</span>
            <div className="chips">
              {idpChips.value.map((item) => (
                <button
                  key={item.key}
                  className={clsx('chip', {
                    on: filter.value.idps.includes(item.key),
                    empty: !item.count
                  })}
                  onClick={() => {
                    toggleIdp(item.key)
                  }}
                >
                  {item.label}
                  <span className="chip-count">({item.count})</span>
                </button>
              ))}
            </div>
          </div>
          <div className="filter-row">
            <span className="filter-label">{t('accountTasks.filterTokenState')}</span>
            <div className="chips">
              {tokenChips.value.map((item) => (
                <button
                  key={item.key}
                  className={clsx('chip', {
                    on: filter.value.tokenStates.includes(item.key),
                    empty: !item.count
                  })}
                  onClick={() => {
                    toggleTokenState(item.key)
                  }}
                >
                  {item.label}
                  <span className="chip-count">({item.count})</span>
                </button>
              ))}
            </div>
          </div>
        </>
      }
      onReset={reset}
    />
  )
})

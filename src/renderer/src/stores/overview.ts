import { accountOverview, keyOverview } from '@shared/overview'
import { derive, singleton } from '@/state/cell'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'

/** 首页与托盘共享计算结果。首屏优先使用已加载的概览，两个列表分别更新。 */
export const getOverviewStore = singleton(() => {
  const accounts = getAccountsStore()
  const keys = getKeysStore()
  return {
    accountStats: derive(() => accounts.overview ?? accountOverview(accounts.accounts)),
    keyStats: derive(() => keys.overview ?? keyOverview(keys.data))
  }
})

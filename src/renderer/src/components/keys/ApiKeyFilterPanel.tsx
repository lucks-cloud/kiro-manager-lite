import { observer } from 'mobx-react-lite'
import type { Selector } from '@/state/cell'
import { t } from '@/i18n'
/**
 * API Key 列表的筛选面板。
 *
 * 与账号管理的筛选面板同构（chip 带命中计数 + 范围输入），公共部分在 ItemFilterPanel，
 * 外观样式共用 assets/styles.css 里的 .filter-panel 段。维度上没有「登录方式」——
 * API Key 不涉及登录，取而代之的是额度重置剩余天数。
 *
 * filter 由父级传入并直接就地修改：面板本身不持有状态，关掉再打开条件仍在。
 */
import ItemFilterPanel from '@/components/common/ItemFilterPanel'
import { KEY_STATUS_META } from '@/utils/format'
import type { KeyFilter, KeyStatus, SubscriptionType } from '@shared/types'

type Props = {
  filter: KeyFilter

  /** 各档位命中数，由父级按当前全部 Key 统计 */
  bySubscription: Selector<Record<SubscriptionType, number>>
  byStatus: Record<KeyStatus, number>

  /** 当前条件命中的 Key 数，展示在底部 */
  matched: number

  onReset: () => void
}

export default observer(function ApiKeyFilterPanel(props: Props) {
  return (
    <ItemFilterPanel
      filter={props.filter}
      statusMeta={KEY_STATUS_META}
      bySubscription={props.bySubscription.value}
      byStatus={props.byStatus}
      matchedText={t('keysUi.filterMatched', {
        count: props.matched
      })}
      onReset={() => {
        props.onReset()
      }}
    />
  )
})

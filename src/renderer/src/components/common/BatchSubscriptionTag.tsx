import { Tag } from 'antd'
import { observer } from 'mobx-react-lite'
import { subscriptionLabel, subscriptionMeta } from '@/utils/format'
import { keyTier } from '@/utils/keyEntry'
import type { AccountSubscription, KeyEntry } from '@shared/types'

interface Props {
  subscription: AccountSubscription | KeyEntry['subscription']
}

export default observer(function BatchSubscriptionTag({ subscription }: Props) {
  if (!subscription) return null
  const type = typeof subscription === 'string' ? keyTier({ subscription }) : subscription.type
  return (
    <Tag color={subscriptionMeta(type).color} variant="filled" className="kal-batch-tier-tag">
      {typeof subscription === 'string' ? subscription : subscriptionLabel(subscription)}
    </Tag>
  )
})

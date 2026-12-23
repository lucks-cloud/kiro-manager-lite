import { Tag } from 'antd'
import { t } from '@/i18n'
import { hasModelCount } from '@/utils/listFilter'
import CardTipButton from './CardTipButton'

type Props<T> = {
  item: T
  onOpen: (item: T) => void
}

export default function CardModelCountTag<T extends { id: string; modelCount?: number }>({ item, onOpen }: Props<T>) {
  const count = item.modelCount
  if (!hasModelCount(count)) return null
  return (
    <CardTipButton
      itemId={item.id}
      title={t('accounts.menuListModels')}
      className="card-model-count"
      onClick={event => {
        event.stopPropagation()
        onOpen(item)
      }}
    >
      <Tag color="cyan" variant="filled">{t('components.availableModelCount', { count })}</Tag>
    </CardTipButton>
  )
}

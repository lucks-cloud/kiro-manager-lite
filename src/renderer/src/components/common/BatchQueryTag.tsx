import { Tag, Button } from 'antd'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './BatchQueryTag.css'
/**
 * 批量查询生效时显示在搜索框旁边：几个关键字有结果、几个一条都没找到。
 * 点标签重新打开查询弹窗编辑，点 × 取消批量查询；没找到的可以一键复制出来核对。
 */
import { copyText } from '@/utils/ui'

type Props = {
  total: number
  hits: number
  missing: string[]

  onEdit: () => void
  onClear: () => void
}

export default observer(function BatchQueryTag(props: Props) {
  return (
    <span className="batch-query-tag">
      <Tag
        color="processing"
        closable
        className="query-tag"
        onClick={() => {
          props.onEdit()
        }}
        onClose={(event) => {
          event.preventDefault()
          props.onClear()
        }}
      >
        {t('components.batchQueryTag', {
          hits: props.hits,
          total: props.total
        })}
      </Tag>
      {props.missing.length ? (
        <Button
          type="link"
          size="small"
          className="missing-link"
          onClick={() => {
            copyText(
              props.missing.join('\n'),
              t('components.batchQueryMissingCopied', {
                count: props.missing.length
              })
            )
          }}
        >
          {t('components.batchQueryCopyMissing', {
            count: props.missing.length
          })}
        </Button>
      ) : null}
    </span>
  )
})

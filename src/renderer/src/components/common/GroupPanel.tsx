import { Button } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './GroupPanel.css'
import { SettingOutlined } from '@ant-design/icons'
import GroupGrid from '@/components/common/GroupGrid'
import GroupEmpty from '@/components/common/GroupEmpty'
import { UNGROUPED } from '@/utils/groups'
import type { GroupApi } from '@/utils/groupApi'

type Props = {
  api: GroupApi

  /** 当前参与筛选的分组 id（含 UNGROUPED） */
  selected: string[]

  /** 命中条数，显示在底部 */
  matched: number

  /** 条目名称，用于文案：账号 / Key */
  entity: string
  /** 点某个分组：由调用方切换它在筛选里的选中态 */
  onToggle: (id: string) => void
  onClear: () => void
  /** 打开管理分组弹窗，由页面负责挂载 */
  onManage: () => void
}

export default observer(function GroupPanel(props: Props) {
  const groups = useDerived(() => props.api.groups, [props.api])
  const counts = useDerived(() => props.api.counts, [props.api])
  const ungroupedCount = useDerived(() => counts.value[UNGROUPED] ?? 0, [props.api])
  return (
    <div className={clsx('group-panel', { 'four-columns': groups.value.length > 10 })}>
      <div className="panel-head">
        <span className="panel-title">{t('components.groupPanelTitle')}</span>
        <Button
          type="link"
          size="small"
          icon={<SettingOutlined />}
          onClick={() => {
            props.onManage()
          }}
        >
          {t('components.groupPanelManage')}
        </Button>
      </div>
      {groups.value.length ? <div className="panel-hint muted">{t('components.groupPanelHint')}</div> : null}
      {groups.value.length ? (
        <GroupGrid
          groups={groups.value}
          selected={props.selected}
          counts={counts.value}
          multiple
          onSelect={(id) => props.onToggle(id)}
        />
      ) : (
        <GroupEmpty text={t('components.groupEmptyPanel')} />
      )}
      <button
        className={clsx('ungrouped', {
          on: props.selected.includes(UNGROUPED)
        })}
        onClick={() => {
          props.onToggle(UNGROUPED)
        }}
      >
        {t('components.groupUngrouped')}
        <span className="muted">
          {t('components.parenCount', {
            count: ungroupedCount.value
          })}
        </span>
      </button>
      <div className="panel-footer">
        <span className="muted">
          {t('components.groupMatched', {
            count: props.matched,
            entity: props.entity
          })}
        </span>
        <Button
          type="link"
          size="small"
          disabled={!props.selected.length}
          onClick={() => {
            props.onClear()
          }}
        >
          {t('components.groupClearFilter')}
        </Button>
      </div>
    </div>
  )
})

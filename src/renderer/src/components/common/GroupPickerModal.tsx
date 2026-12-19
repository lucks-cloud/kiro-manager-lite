import { message, Modal, Button } from 'antd'
import { useDerived, useCell, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './GroupPickerModal.css'
import { SettingOutlined } from '@ant-design/icons'
import GroupGrid from '@/components/common/GroupGrid'
import GroupEmpty from '@/components/common/GroupEmpty'
import { confirmDanger } from '@/utils/ui'
import type { GroupApi } from '@/utils/groupApi'
import { t } from '@/i18n'

/** 移出确认要抬到本弹窗（1000）之上 */

type Props = {
  api: GroupApi
  ids: string[]

  /** 条目名称，用于文案：账号 / Key */
  entity: string

  /** 标题里的条目名称（如「账户」「API Key」）；不传则用 entity */
  titleEntity?: string

  onClose: () => void
  /** 打开管理分组弹窗，由页面负责挂载 */
  onManage: () => void
}

const SUB_POPUP_Z_INDEX = 1100

/** 保存 / 移出后的提示只停留 1.5 秒，默认 3 秒太久 */
const TOAST_SECONDS = 1.5

export default observer(function GroupPickerModal(props: Props) {
  const title = useDerived(
    () =>
      t('components.groupPickerTitle', {
        count: props.ids.length,
        entity: props.titleEntity ?? props.entity
      }),
    [props.ids, props.titleEntity, props.entity]
  )
  const groups = useDerived(() => props.api.groups, [props.api])

  /** 单条操作预选当前分组，批量操作从空选择开始。 */
  const picked = useCell<string[]>(() => (props.ids.length === 1 && props.ids[0] !== undefined ? props.api.groupsOf(props.ids[0]) : []))
  const single = useDerived(() => props.ids.length === 1, [props.ids])
  function toggle(id: string): void {
    picked.value = picked.value.includes(id) ? picked.value.filter((g) => g !== id) : [...picked.value, id]
  }

  // 选中的分组在管理弹窗里被删掉时一并去掉
  useChange(groups.value, (list) => {
    const alive = new Set(list.map((g) => g.id))
    if (picked.value.some((id) => !alive.has(id))) picked.value = picked.value.filter((id) => alive.has(id))
  })

  /** 单个条目允许保存成「一个分组都不选」（等价于移出分组）；批量时没选就什么也不做 */
  const canSubmit = useDerived(() => single.value || picked.value.length > 0, [props.ids, props.api])
  async function submit(): Promise<void> {
    if (!props.ids.length)
      return void message.info(
        t('components.noSelection', {
          entity: props.entity
        })
      )
    if (!canSubmit.value) return void props.onClose()
    const res = await props.api.assign(props.ids, picked.value)
    if (res.error) return void message.error(res.error)
    if (!picked.value.length) {
      message.success(
        t('components.groupUnassigned', {
          count: res.changed,
          entity: props.entity
        }),
        TOAST_SECONDS
      )
    } else {
      const names = groups.value
        .filter((g) => picked.value.includes(g.id))
        .map((g) =>
          t('components.quoted', {
            name: g.name
          })
        )
      message.success(
        t('components.groupAssigned', {
          count: res.changed,
          entity: props.entity,
          names: names.join(t('components.listSeparator'))
        }),
        TOAST_SECONDS
      )
    }
    props.onClose()
  }

  /** 移出分组：把所选条目变回未分组，二次确认 */
  function confirmUnassign(): void {
    if (!props.ids.length)
      return void message.info(
        t('components.noSelection', {
          entity: props.entity
        })
      )
    confirmDanger({
      title: t('components.groupUnassign'),
      content: t('components.groupUnassignConfirm', {
        count: props.ids.length,
        entity: props.entity
      }),
      okText: t('components.groupUnassign'),
      zIndex: SUB_POPUP_Z_INDEX,
      onOk: async () => {
        const res = await props.api.assign(props.ids, [])
        if (res.error) return void message.error(res.error)
        message.success(
          t('components.groupUnassigned', {
            count: res.changed,
            entity: props.entity
          }),
          TOAST_SECONDS
        )
        props.onClose()
      }
    })
  }
  return (
    <Modal
      className="group-picker-modal"
      open
      title={title.value}
      centered
      width="720px"
      footer={
        <div className="picker-footer">
          <Button
            icon={<SettingOutlined />}
            onClick={() => {
              props.onManage()
            }}
          >
            {t('components.groupManage')}
          </Button>
          <Button danger disabled={!props.ids.length} onClick={() => confirmUnassign()}>
            {t('components.groupUnassignCount', {
              count: props.ids.length
            })}
          </Button>
          <span className="footer-spacer" />
          <Button
            onClick={() => {
              props.onClose()
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button type="primary" disabled={!canSubmit.value} onClick={() => submit()}>
            {picked.value.length
              ? t('components.groupSaveCount', {
                  count: picked.value.length
                })
              : t('common.save')}
          </Button>
        </div>
      }
      onCancel={() => {
        props.onClose()
      }}
    >
      <p className="muted tip">
        {t('components.groupPickerTip', {
          count: props.ids.length,
          entity: props.entity
        })}
      </p>
      {groups.value.length ? (
        <GroupGrid
          groups={groups.value}
          selected={picked.value}
          counts={props.api.counts}
          fixedHeight
          onSelect={toggle}
        />
      ) : (
        <GroupEmpty text={t('components.groupEmptyPicker')} height="432px" />
      )}
    </Modal>
  )
})

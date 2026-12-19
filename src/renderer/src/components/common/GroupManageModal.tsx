import { message, Modal, Space, Input, Button, Popconfirm, Form } from 'antd'
import { useDerived, useCell, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './GroupManageModal.css'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import GroupGrid from '@/components/common/GroupGrid'
import GroupEmpty from '@/components/common/GroupEmpty'
import type { GroupApi } from '@/utils/groupApi'
import { t } from '@/i18n'
import type { AccountGroup } from '@shared/types'

type Props = {
  api: GroupApi

  /** 条目名称，用于文案：账号 / Key */
  entity: string

  onClose: () => void
}

export default observer(function GroupManageModal(props: Props) {
  const groups = useDerived(() => props.api.groups, [props.api])
  const counts = useDerived(() => props.api.counts, [props.api])
  const checked = useCell<string[]>([])
  const newName = useCell('')
  const saving = useCell(false)
  const deleting = useCell(false)
  const renaming = useCell<AccountGroup | null>(null)
  const renameValue = useCell('')
  /** 改名的校验错误，显示在输入框下方；改动输入后清掉 */
  const renameError = useCell('')
  useChange(renameValue.value, () => (renameError.value = ''))

  // 分组被删掉（这里或别处）后，勾选里不能留下已经不存在的 id
  useChange(groups.value, (list) => {
    const alive = new Set(list.map((g) => g.id))
    checked.value = checked.value.filter((id) => alive.has(id))
  })
  const allChecked = useDerived(
    () => groups.value.length > 0 && checked.value.length === groups.value.length,
    [props.api]
  )
  /** 勾选的分组下共有多少条目，工具栏里提示 */
  const checkedItems = useDerived(
    () => checked.value.reduce((sum, id) => sum + (counts.value[id] ?? 0), 0),
    [props.api]
  )
  function toggle(id: string): void {
    checked.value = checked.value.includes(id) ? checked.value.filter((v) => v !== id) : [...checked.value, id]
  }
  function checkAll(): void {
    checked.value = allChecked.value ? [] : groups.value.map((g) => g.id)
  }
  function invert(): void {
    const set = new Set(checked.value)
    checked.value = groups.value.filter((g) => !set.has(g.id)).map((g) => g.id)
  }
  async function submitNew(): Promise<void> {
    const name = newName.value.trim()
    if (!name || saving.value) return
    saving.value = true
    try {
      const res = await props.api.add(name)
      if (res.error) return void message.error(res.error)
      newName.value = ''
      // 同名会复用已有分组，什么也没新建，用警告提示
      if (res.created)
        message.success(
          t('components.groupAdded', {
            name: `${res.group?.name}`
          })
        )
      else
        message.warning(
          t('components.groupExists', {
            name: `${res.group?.name}`
          })
        )
    } finally {
      saving.value = false
    }
  }

  /** 删除气泡里的说明：其下有条目时提醒会变为未分组，条目本身不删 */
  function removeText(ids: string[], label: string): string {
    const items = ids.reduce((sum, id) => sum + (counts.value[id] ?? 0), 0)
    return items
      ? t('components.groupRemoveConfirmItems', {
          label,
          count: items,
          entity: props.entity
        })
      : t('components.groupRemoveConfirm', {
          label
        })
  }
  const batchRemoveText = useDerived(
    () =>
      removeText(
        checked.value,
        t('components.groupSelectedLabel', {
          count: checked.value.length
        })
      ),
    [props.api, props.entity]
  )
  function groupRemoveText(group: AccountGroup): string {
    return removeText(
      [group.id],
      t('components.groupNamedLabel', {
        name: group.name
      })
    )
  }

  /** 气泡里确认后执行；GroupApi 只有单个删除，逐个删 */
  async function removeIds(ids: string[]): Promise<void> {
    deleting.value = true
    try {
      for (const id of ids) {
        const error = await props.api.remove(id)
        if (error) return void message.error(error)
      }
      message.success(
        t('components.groupDeleted', {
          count: ids.length
        })
      )
    } finally {
      deleting.value = false
    }
  }
  function openRename(group: AccountGroup): void {
    renaming.value = group
    renameValue.value = group.name
    renameError.value = ''
  }
  async function submitRename(): Promise<void> {
    const target = renaming.value
    if (!target) return
    const error = await props.api.rename(target.id, renameValue.value)
    if (error) return void (renameError.value = error)
    renaming.value = null
    message.success(t('components.groupRenamed'))
  }
  async function reorder(orderedIds: string[]): Promise<void> {
    const error = await props.api.reorder(orderedIds)
    if (error) message.error(error)
  }
  return (
    <Modal
      className="group-manage-modal"
      open
      title={t('components.groupManage')}
      centered
      width="760px"
      zIndex={1050}
      footer={null}
      onCancel={() => {
        props.onClose()
      }}
    >
      <div className="manage">
        <Space.Compact block>
          <Input
            value={newName.value}
            placeholder={t('components.groupNewPlaceholder')}
            maxLength={30}
            allowClear
            onPressEnter={submitNew}
            onChange={(event) => {
              newName.value = event.target.value
            }}
          />
          <Button
            type="primary"
            disabled={!newName.value.trim()}
            loading={saving.value}
            icon={<PlusOutlined />}
            onClick={() => submitNew()}
          >
            {t('common.add')}
          </Button>
        </Space.Compact>
        <div className="toolbar">
          <span className="muted">
            {checked.value.length
              ? t('components.groupCheckedSummary', {
                  count: checked.value.length,
                  items: checkedItems.value,
                  entity: props.entity
                })
              : t('components.groupManageHint')}
          </span>
          <Space size={4}>
            <Button size="small" disabled={!groups.value.length} onClick={() => checkAll()}>
              {allChecked.value ? t('common.deselectAll') : t('common.selectAll')}
            </Button>
            <Button size="small" disabled={!groups.value.length} onClick={() => invert()}>
              {t('components.groupInvert')}
            </Button>
            <Popconfirm
              disabled={!checked.value.length}
              placement="bottomRight"
              title={t('components.groupBatchDeleteTitle')}
              description={batchRemoveText.value}
              okText={t('components.confirmDelete')}
              cancelText={t('common.cancel')}
              okButtonProps={{
                danger: true
              }}
              zIndex={1100}
              styles={{ root: { maxWidth: '320px' } }}
              onConfirm={() => {
                removeIds([...checked.value])
              }}
            >
              <Button
                size="small"
                danger
                disabled={!checked.value.length}
                loading={deleting.value}
                icon={<DeleteOutlined />}
              >
                {t('components.groupBatchDelete')}
              </Button>
            </Popconfirm>
          </Space>
        </div>
        {groups.value.length ? (
          <GroupGrid
            groups={groups.value}
            selected={checked.value}
            counts={counts.value}
            fixedHeight
            multiple
            editable
            removeText={groupRemoveText}
            onSelect={toggle}
            onRename={openRename}
            onRemove={(group) => removeIds([group.id])}
            onReorder={reorder}
          />
        ) : (
          <GroupEmpty text={t('components.groupEmptyManage')} height="432px" />
        )}
      </div>
      {renaming.value ? (
        <Modal
          className="group-manage-modal"
          open
          title={t('components.groupRename')}
          centered
          width="420px"
          zIndex={1100}
          okText={t('common.save')}
          cancelText={t('common.cancel')}
          onOk={() => submitRename()}
          onCancel={() => {
            renaming.value = null
          }}
        >
          <Form.Item
            validateStatus={renameError.value ? 'error' : ''}
            help={renameError.value || undefined}
            style={{ margin: '0' }}
          >
            <Input
              value={renameValue.value}
              placeholder={t('components.groupNamePlaceholder')}
              maxLength={30}
              allowClear
              onPressEnter={submitRename}
              onChange={(event) => {
                renameValue.value = event.target.value
              }}
            />
          </Form.Item>
        </Modal>
      ) : null}
    </Modal>
  )
})

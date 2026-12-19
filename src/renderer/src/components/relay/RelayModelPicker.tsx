import { Modal, ConfigProvider, Tooltip, Button, Input, Checkbox } from 'antd'
import { useRef } from 'react'
import { useCell, useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { afterRender } from '@/utils/afterRender'
import { t } from '@/i18n'
import './RelayModelPicker.css'
import { LoadingOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { metaDetail, metaSummary } from './relayModelRows'
import type { RelayFetchedModel, RelayModelMeta } from '@shared/types'

type Props = {
  open: boolean
  models: RelayFetchedModel[]

  /** 模型列表里现有的实际请求模型 */
  configuredIds: string[]
  fetching: boolean
  metadata: Record<string, RelayModelMeta>

  /** 正在查模型资料 */
  metaLoading: boolean

  /** models.dev 没拿到时的说明（用的是旧资料或只有本机 Kiro 列表） */
  metaNote: string

  onOpenChange: (value: boolean) => void
  onApply: (selection: { add: string[]; remove: string[] }) => void
  onRefresh: () => void
}

export default observer(function RelayModelPicker(props: Props) {
  const query = useCell('')
  const onlySelected = useCell(false)
  const draft = useCell(new Set<string>())
  const searchRef = useRef<import('antd').InputRef>(null)
  const configured = useDerived(
    () => [...new Set(props.configuredIds.map((id) => id.trim()).filter(Boolean))],
    [props.configuredIds]
  )
  const fetchedIds = useDerived(() => props.models.map((m) => m.id), [props.models])
  /** 列表里有、供应商这次没返回的 */
  const extraIds = useDerived(() => {
    const fetched = new Set(fetchedIds.value)
    return configured.value.filter((id) => !fetched.has(id))
  }, [props.models, props.configuredIds])
  const nameOf = useDerived(() => new Map(props.models.map((m) => [m.id, m.name ?? ''])), [props.models])
  const ownerOf = useDerived(() => new Map(props.models.map((m) => [m.id, m.ownedBy ?? ''])), [props.models])
  /** 有一个模型带 owned_by 才显示这一列，全都没有就不占地方 */
  const showOwner = useDerived(() => props.models.some((m) => m.ownedBy), [props.models])
  useChange(
    props.open,
    async (open) => {
      if (!open) return
      draft.value = new Set(configured.value)
      query.value = ''
      onlySelected.value = false
      await afterRender()
      searchRef.current?.focus()
    },
    true
  )
  function matches(id: string): boolean {
    if (onlySelected.value && !draft.value.has(id)) return false
    const q = query.value.trim().toLowerCase()
    if (!q) return true
    return (
      id.toLowerCase().includes(q) ||
      nameOf.value.get(id)?.toLowerCase().includes(q) ||
      (ownerOf.value.get(id) ?? '').toLowerCase().includes(q)
    )
  }
  const visibleExtra = useDerived(() => extraIds.value.filter(matches), [props.models, props.configuredIds])
  const visibleFetched = useDerived(() => fetchedIds.value.filter(matches), [props.models])
  const visibleIds = useDerived(
    () => [...visibleExtra.value, ...visibleFetched.value],
    [props.models, props.configuredIds]
  )
  const total = useDerived(
    () => extraIds.value.length + fetchedIds.value.length,
    [props.models, props.configuredIds]
  )
  function toggle(id: string, checked: boolean): void {
    const next = new Set(draft.value)
    if (checked) next.add(id)
    else next.delete(id)
    draft.value = next
  }

  /** 全选 / 全不选只动当前看得到的那些：先搜「claude」再全选，就是只加 claude 系 */
  function setVisible(checked: boolean): void {
    const next = new Set(draft.value)
    for (const id of visibleIds.value) {
      if (checked) next.add(id)
      else next.delete(id)
    }
    draft.value = next
  }
  function close(): void {
    props.onOpenChange(false)
  }

  /** 没有增删也要同步供应商补充的显示名。 */
  function apply(): void {
    const current = new Set(configured.value)
    const add = fetchedIds.value.filter((id) => draft.value.has(id) && !current.has(id))
    const remove = configured.value.filter((id) => !draft.value.has(id))
    props.onApply({
      add,
      remove
    })
    close()
  }
  return (
    <Modal
      className="relay-model-picker-dialog"
      open={props.open}
      width={560}
      centered
      title={t('relay.pickerTitle')}
      okText={t('relay.pickerApply')}
      cancelText={t('common.cancel')}
      okButtonProps={{
        disabled: props.fetching
      }}
      onOk={() => apply()}
      onCancel={() => close()}
    >
      <ConfigProvider componentSize="middle">
        <div className="picker">
          <div className="picker-lead">
            <span className="muted">{t('relay.pickerLead')}</span>
            <Tooltip title={t('relay.pickerRefresh')}>
              <Button
                type="text"
                size="small"
                aria-label={t('relay.pickerRefresh')}
                icon={<ReloadOutlined spin={props.fetching} />}
                onClick={() => {
                  props.onRefresh()
                }}
              />
            </Tooltip>
          </div>
          <div className="picker-tools">
            <Input
              ref={searchRef}
              value={query.value}
              allowClear
              placeholder={t('relay.pickerSearch')}
              prefix={<SearchOutlined className="muted" />}
              onPressEnter={(event) => {
                event.preventDefault()
              }}
              onChange={(event) => {
                query.value = event.target.value
              }}
            />
            <Button
              type="text"
              disabled={!visibleIds.value.length}
              onClick={() => {
                setVisible(true)
              }}
            >
              {t('relay.pickerSelectAll')}
            </Button>
            <Button
              type="text"
              disabled={!visibleIds.value.length}
              onClick={() => {
                setVisible(false)
              }}
            >
              {t('relay.pickerSelectNone')}
            </Button>
          </div>
          <div className="picker-count">
            <span className="muted">
              {t('relay.pickerCount', {
                selected: draft.value.size,
                total: total.value
              })}{' '}
              {props.metaLoading ? (
                <>
                  · <LoadingOutlined /> {t('relay.pickerMetaLoading')}
                </>
              ) : null}
            </span>
            <Checkbox
              checked={onlySelected.value}
              onChange={(event) => {
                onlySelected.value = event.target.checked
              }}
            >
              {t('relay.pickerOnlySelected')}
            </Checkbox>
          </div>
          {props.metaNote ? <div className="picker-note">{props.metaNote}</div> : null}
          <div className="picker-list">
            {props.fetching ? (
              <div className="picker-empty muted">
                <LoadingOutlined /> {t('relay.pickerFetching')}
              </div>
            ) : !visibleIds.value.length ? (
              <div className="picker-empty muted">{t('relay.pickerNoMatch')}</div>
            ) : (
              <>
                {visibleExtra.value.length ? (
                  <>
                    <div className="picker-group">{t('relay.pickerNotInProvider')}</div>
                    {visibleExtra.value.map((id) => (
                      <div
                        key={`x-${id}`}
                        role="checkbox"
                        tabIndex={0}
                        aria-checked={draft.value.has(id)}
                        className="picker-row"
                        onClick={() => {
                          toggle(id, !draft.value.has(id))
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== ' ') return
                          event.preventDefault()
                          toggle(id, !draft.value.has(id))
                        }}
                      >
                        <Checkbox checked={draft.value.has(id)} tabIndex={-1} className="row-check" />
                        <span title={id} className="row-id">
                          {id}
                        </span>
                        <span title={metaDetail(props.metadata[id])} className="row-meta">
                          {metaSummary(props.metadata[id])}
                        </span>
                        {showOwner.value ? <span className="row-owner" /> : null}
                      </div>
                    ))}
                    {visibleFetched.value.length ? (
                      <div className="picker-group">{t('relay.pickerFromProvider')}</div>
                    ) : null}
                  </>
                ) : null}
                {visibleFetched.value.map((id) => (
                  <div
                    key={id}
                    role="checkbox"
                    tabIndex={0}
                    aria-checked={draft.value.has(id)}
                    className="picker-row"
                    onClick={() => {
                      toggle(id, !draft.value.has(id))
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== ' ') return
                      event.preventDefault()
                      toggle(id, !draft.value.has(id))
                    }}
                  >
                    <Checkbox checked={draft.value.has(id)} tabIndex={-1} className="row-check" />
                    <span title={nameOf.value.get(id) || id} className="row-id">
                      {id}
                      {nameOf.value.get(id) && nameOf.value.get(id) !== id ? ' · ' + nameOf.value.get(id) : ''}
                    </span>
                    <span title={metaDetail(props.metadata[id])} className="row-meta">
                      {metaSummary(props.metadata[id])}
                    </span>
                    {showOwner.value ? (
                      <span title={ownerOf.value.get(id)} className="row-owner">
                        {ownerOf.value.get(id)}
                      </span>
                    ) : null}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </ConfigProvider>
    </Modal>
  )
})

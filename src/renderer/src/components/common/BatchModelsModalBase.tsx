import { message, Modal, Alert, Radio, Spin, Space, Button, Dropdown, Checkbox } from 'antd'
import { useState, type ReactNode } from 'react'
import { useDerived, useCell, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './BatchModelsModalBase.css'
import {
  BranchesOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  CopyOutlined,
  DownOutlined,
  UploadOutlined,
  FileExcelOutlined,
  FileTextOutlined,
  ReloadOutlined,
  StopOutlined
} from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import BatchSummary from '@/components/common/BatchSummary'
import BatchList from '@/components/common/BatchList'
import { useBatchRows, useBatchRun } from '@/utils/batchRun'
import type { BatchRow } from '@/utils/batchRows'
import { copyText } from '@/utils/ui'
import { DEFAULT_SETTINGS, type XlsxCellValue, type XlsxColumn } from '@shared/types'
import BatchConcurrencyInput from './BatchConcurrencyInput'
import { t } from '@/i18n'

/** 'all' 全部；数字 = 只看模型数为该值的条目；'fail' = 只看获取失败的 */
type CountFilter = 'all' | 'fail' | number

/** 「更多」里的三种去向：下载 txt、下载 xlsx、复制到剪贴板（内容同 txt） */
type ExportKind = 'txt' | 'xlsx' | 'copy'

/** 一行：一个账号或一个 Key，以及它拉到的模型 */
export interface BatchModelsRow<T> extends BatchRow {
  item: T
  /** 模型 ID，按上游返回顺序 */
  models?: readonly string[]
}

/** 下载 txt / xlsx 时可勾选的一个字段 */
export interface BatchModelsField<T> {
  key: string
  label: string
  /** txt 里这一段的写法 */
  text: (row: BatchModelsRow<T>) => string
  /** xlsx 里这一列 */
  column: XlsxColumn
  cell: (row: BatchModelsRow<T>) => XlsxCellValue
}

type Props<T extends { id: string }> = {
  /** 由调用方按界面顺序传入 */
  items: readonly T[]

  /** 条目名词：「账号」或「Key」，拼进「共 N 个账号」「已导出 N 个 Key 的模型列表」等文案 */
  noun: string

  /** 顶部说明 */
  alert: string

  /** 当前档位下一条都没有时的占位文案 */
  emptyText: string

  /** 主按钮文案（不含数量），如「下载 JSON」「导出」 */
  exportLabel: string

  /** 打开条目导出弹窗时，这批条目已全部被删除的提示 */
  goneText: string

  /** 中止提示的 message key，各弹窗各用一个 */
  messageKey: string

  /** txt / xlsx 文件名前缀，如 models- */
  filePrefix: string

  /** 模型数量与模型列表前的自定义导出字段。 */
  fields: BatchModelsField<T>[]

  /** 拉一个条目的模型列表；抛错按失败处理 */
  fetchModels: (item: T) => Promise<{
    success: boolean
    data?: {
      modelId: string
    }[]
    error?: string
  }>

  /** 只留下仍然存在的 id */
  filterAlive: (ids: string[]) => string[]

  onClose: () => void
  head: (props: { item: T }) => ReactNode
  renderExport: (props: { ids: string[]; open: boolean; update: (open: boolean) => void }) => ReactNode
}

function sourceIndex(item: { index: number }): number {
  return item.index
}

function BatchModelsModalBase<T extends { id: string }>(props: Props<T>) {
  const settingsStore = getSettingsStore()
  type Row = BatchModelsRow<T> & { index: number }
  const groups = useCell(() => new Map<number, number>())
  // 每个数量档只记一份候选。完整 ID 和顺序一致才共享，所有条目仍独立请求。
  const [modelLists] = useState(() => new Map<number, readonly string[]>())

  /** 名词是英文（如 Key）时与中文之间留一个空格 */
  const nounGap = useDerived(() => (/^[A-Za-z]/.test(props.noun) ? ' ' : ''), [props.noun])
  /** 「个」接名词：「个账号」「个 Key」，作为插值参数（noun / gap）传给文案 */
  const unit = useDerived(
    () => ({
      noun: props.noun,
      gap: nounGap.value
    }),
    [props.noun]
  )

  const batch = useBatchRows<Row>(() =>
    props.items.map((item, index): Row => ({
      index,
      item,
      state: 'pending'
    }))
  )
  const { stat, setState } = batch
  const { listRef, running, aborted, started, start, abort, stopSilently } = useBatchRun({
    batch,
    messageKey: props.messageKey,
    concurrency: () => settingsStore.settings.batchConcurrency || DEFAULT_SETTINGS.batchConcurrency,
    async runOne(row) {
      const res = await props.fetchModels(row.item)
      if (res.success && res.data?.length) {
        const count = res.data.length
        let models = modelLists.get(count)
        if (!models || !res.data.every((model, i) => model.modelId === models?.[i])) {
          models = res.data.map(model => model.modelId)
          modelLists.set(count, models)
        }
        setState(row, 'ok', { models })
        groups.value.set(count, (groups.value.get(count) ?? 0) + 1)
      } else {
        setState(row, 'fail', { error: res.error || t('components.noModelsReturned') })
      }
    }
  })

  /**
   * 右下角主按钮：
   * - 有失败项 → 重试失败项（只跑失败和没跑到的）
   * - 还有没获取的 → 开始获取（中途中止后再点就是接着跑）
   * - 全部成功 → 重新获取：清空结果，所有条目从头再查一遍
   */
  const allDone = useDerived(
    () => started.value && !stat.pending && !stat.fail,
    [props.items, props.messageKey, props.fetchModels]
  )
  const actionLabel = useDerived(() => {
    if (started.value && stat.fail) return t('components.batchModelsRetryFailed')
    return allDone.value ? t('components.refetch') : t('components.batchModelsStart')
  }, [props.items, props.messageKey, props.fetchModels])
  function runAction(): void {
    if (allDone.value) {
      groups.value.clear()
      modelLists.clear()
      batch.reset(batch.rows.map(({ item, index }) => ({ item, index, state: 'pending' })))
    }
    void start()
  }

  // 按模型数量归类筛选

  // 获取成功后只更新所属档位，重试跳过成功行。切换筛选不改变导出顺序。
  const countGroups = useDerived(() => [...groups.value].sort(([a], [b]) => a - b))
  const pickedFilter = useCell<CountFilter>('all')
  const countFilter = useDerived<CountFilter>(() => {
    const value = pickedFilter.value
    if (value === 'fail') return stat.fail ? 'fail' : 'all'
    return value !== 'all' && groups.value.has(value) ? value : 'all'
  })
  const visibleRows = useDerived(() => {
    const filter = countFilter.value
    if (filter === 'all') return batch.rows
    const count = filter === 'fail' ? stat.fail : groups.value.get(filter)
    if (!count) return []
    if (count === stat.total) return batch.rows
    return batch.rows.filter((row) =>
      filter === 'fail' ? row.state === 'fail' : row.state === 'ok' && row.models?.length === filter
    )
  })
  const downloadCount = useDerived(() => {
    const filter = countFilter.value
    if (filter === 'all') return stat.ok
    return filter === 'fail' ? 0 : groups.value.get(filter) ?? 0
  })
  const noDownload = useDerived(() => running.value || !downloadCount.value)

  function downloadable(): Row[] {
    return visibleRows.value.filter((row) => row.state === 'ok')
  }

  // 条目导出（主按钮）

  /** 条目导出弹窗的范围：打开时定下来，之后筛选怎么切都不影响正在进行的导出 */
  const downloadableIds = useSnapshot<string[]>([])
  const itemExportOpen = useCell(false)
  function setItemExportOpen(open: boolean): void {
    itemExportOpen.value = open
  }

  /**
   * 只交还仍然存在的条目：导出弹窗的规则是「勾选为空就导出全部」，
   * 万一这批条目在获取期间被删光，传空数组会变成把整个库导出去。
   */
  function openItemExport(): void {
    const ids = props.filterAlive(downloadable().map((row) => row.item.id))
    if (!ids.length) return void message.warning(props.goneText)
    downloadableIds.value = ids
    itemExportOpen.value = true
  }

  // 下载：先选字段

  /** 模型数量与模型列表两个字段两边一样，排在调用方给的字段之后 */
  const MODEL_FIELDS: BatchModelsField<T>[] = [
    {
      key: 'count',
      get label() {
        return t('components.modelCount')
      },
      text: (row) => String(row.models!.length),
      column: {
        get title() {
          return t('components.modelCount')
        },
        width: 10,
        format: 'number',
        decimals: 0
      },
      cell: (row) => row.models!.length
    },
    {
      key: 'models',
      get label() {
        return t('components.modelList')
      },
      text: (row) => row.models!.join(','),
      column: {
        get title() {
          return t('components.modelList')
        },
        width: 120
      },
      cell: (row) => row.models!.join(', ')
    }
  ]

  /** 邮箱、Key 都写完整值，不做隐私打码：导出的清单是给人核对用的 */
  const EXPORT_FIELDS = [...props.fields, ...MODEL_FIELDS]

  /** 正在为哪种去向选字段；null 表示选字段弹窗没开 */
  const exportKind = useCell<ExportKind | null>(null)
  /** 勾选的字段，默认全选；下载与复制共用，下次打开还是上次的选择 */
  const exportKeys = useCell<string[]>(() => EXPORT_FIELDS.map((field) => field.key))
  const exportOptions = useDerived(
    () =>
      EXPORT_FIELDS.map((field) => ({
        label: field.label,
        value: field.key
      })),
    [props.fields]
  )
  /** 字段顺序说明，与导出顺序一致 */
  const fieldOrder = useDerived(() => EXPORT_FIELDS.map((field) => field.label).join(' → '), [props.fields])

  /** 选字段弹窗的标题、说明与确认按钮随去向变化 */
  const picker = useDerived(() => {
    const params = {
      ...unit.value,
      count: downloadCount.value
    }
    const order = fieldOrder.value
    if (exportKind.value === 'copy') {
      return {
        title: t('components.batchModelsCopyTitle', params),
        tip: t('components.batchModelsCopyTip', {
          order
        }),
        ok: t('common.copy')
      }
    }
    return {
      title: t('components.batchModelsDownloadTitle', {
        ...params,
        kind: exportKind.value ?? ''
      }),
      tip: t('components.batchModelsExportTip', {
        order
      }),
      ok: t('components.download')
    }
  }, [props.noun, props.items, props.messageKey, props.fetchModels, props.fields])
  function openExport(kind: ExportKind): void {
    if (noDownload.value) return
    exportKind.value = kind
  }

  /** 「更多」下拉的开合由本组件管 */
  const moreOpen = useCell(false)
  function onMorePick({ key }: { key: string | number }): void {
    moreOpen.value = false
    openExport(key as ExportKind)
  }

  /** txt 与剪贴板的正文：一行一个条目，字段之间用 ---- 连接，模型列表用逗号分隔 */
  function textLines(list: Row[], fields: BatchModelsField<T>[]): string {
    return list.map((row) => fields.map((field) => field.text(row)).join('----')).join('\n')
  }

  /**
   * 按勾选的字段导出当前筛选下的成功条目；字段顺序固定为 EXPORT_FIELDS 的顺序，
   * 与勾选的先后无关。
   * - txt：textLines 的内容，末尾补一个换行
   * - copy：与 txt 同样的内容直接写进剪贴板，末尾不带换行，粘贴时不会多出空行
   * - xlsx：每个字段一列
   */
  async function download(): Promise<void> {
    const kind = exportKind.value
    const list = downloadable()
    const fields = EXPORT_FIELDS.filter((field) => exportKeys.value.includes(field.key))
    if (!kind || !list.length || !fields.length) return
    if (kind === 'copy') {
      copyText(
        textLines(list, fields),
        t('components.batchModelsCopied', {
          ...unit.value,
          count: list.length
        })
      )
      exportKind.value = null
      return
    }
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
    const filename = t('components.batchModelsFilename', {
      prefix: props.filePrefix,
      count: list.length,
      stamp,
      ext: kind
    })
    const res =
      kind === 'txt'
        ? await window.api.exportToFile(`${textLines(list, fields)}\n`, filename)
        : await window.api.exportToXlsx(
            {
              name: t('components.modelList'),
              columns: fields.map((field) => field.column),
              rows: list.map((row) => fields.map((field) => field.cell(row)))
            },
            filename
          )
    if (!res.success) return void message.error(res.error || t('components.downloadFailed'))
    // 保存对话框取消时也关掉选字段弹窗：用户已经做过选择了，不必再停在这里
    exportKind.value = null
    if (res.data?.saved)
      message.success(
        t('components.batchModelsExported', {
          ...unit.value,
          count: list.length
        })
      )
  }
  function close(): void {
    stopSilently()
    props.onClose()
  }
  return (
    <Modal
      className="batch-models-modal-base-dialog kal-batch-dialog"
      open
      width="900px"
      centered
      footer={null}
      title={
        <span className="title">
          <BranchesOutlined />
          {t('components.batchModelsTitle')}
        </span>
      }
      mask={{ closable: !running.value }}
      onCancel={() => close()}
    >
      <Alert type="info" showIcon title={props.alert} style={{ marginBottom: '12px' }} />
      <BatchSummary
        stat={stat}
        total={t('components.batchModelsTotal', { ...unit.value, count: stat.total })}
        pending={t('components.batchModelsPending', { count: stat.pending })}
        progress={running.value
          ? t('components.batchModelsProgress', { current: stat.ok + stat.fail + 1, total: stat.total })
          : undefined}
      />
      {countGroups.value.length || stat.fail ? (
        <div className="filter-bar">
          <span className="filter-label">{t('components.batchModelsFilterLabel')}</span>
          <Radio.Group
            value={countFilter.value}
            size="small"
            buttonStyle="solid"
            onChange={(event) => ((v: CountFilter) => (pickedFilter.value = v))(event.target.value)}
          >
            <Radio.Button value="all">
              {t('components.batchModelsFilterAll', {
                count: stat.total
              })}
            </Radio.Button>
            {countGroups.value.map(([n, count]) => (
              <Radio.Button key={n} value={n}>
                {t('components.batchModelsFilterCount', {
                  n,
                  count
                })}
              </Radio.Button>
            ))}
            {stat.fail ? (
              <Radio.Button value="fail">
                {t('components.batchModelsFilterFail', {
                  count: stat.fail
                })}
              </Radio.Button>
            ) : null}
          </Radio.Group>
        </div>
      ) : null}
      <BatchList
        ref={listRef}
        rows={visibleRows.value}
        sourceIndex={countFilter.value === 'all' ? undefined : sourceIndex}
        empty={<div className="empty muted">{props.emptyText}</div>}
      >
        {(row) => (
          <div key={row.item.id} data-row-index={row.index} className={clsx('row', row.state)}>
            <div className="row-head">
              {props.head({ item: row.item })}
              <span className="spacer" />
              <div className="kal-batch-row-state">
                {row.state === 'pending' ? (
                  <span className="muted">{t('components.batchModelsWaiting')}</span>
                ) : row.state === 'running' ? (
                  <>
                    <Spin size="small" />
                    <span className="running-text">{t('components.batchModelsRunning')}</span>
                  </>
                ) : row.state === 'ok' ? (
                  <>
                    <CheckCircleFilled className="ok-icon" />
                    <span className="ok-text">
                      {t('components.batchModelsModelCount', {
                        count: row.models?.length ?? 0
                      })}
                    </span>
                  </>
                ) : (
                  <>
                    <CloseCircleFilled className="fail-icon" />
                    <span title={row.error} className="kal-batch-fail-text">
                      {row.error}
                    </span>
                  </>
                )}
              </div>
            </div>
            {row.models ? (
              <div className="row-models mono">
                {row.models.map((id, i, models) => (
                  <span key={id} className="model-id">
                    {id}
                    {i < models.length - 1 ? t('components.listSeparator') : ''}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </BatchList>
      <div className="kal-batch-footer">
        <Space.Compact size={settingsStore.compactSize}>
          <Button disabled={noDownload.value} icon={<UploadOutlined />} onClick={() => openItemExport()}>
            {t('components.labelCount', {
              label: props.exportLabel,
              count: downloadCount.value
            })}
          </Button>
          <Dropdown
            open={moreOpen.value}
            disabled={noDownload.value}
            placement="topRight"
            trigger={['click']}
            menu={{
              onClick: onMorePick,
              items: [
                {
                  key: 'txt',
                  label: (
                    <>
                      <FileTextOutlined />{' '}
                      {t('components.batchModelsDownloadTxt', {
                        count: downloadCount.value
                      })}
                    </>
                  )
                },
                {
                  key: 'xlsx',
                  label: (
                    <>
                      <FileExcelOutlined />{' '}
                      {t('components.batchModelsDownloadXlsx', {
                        count: downloadCount.value
                      })}
                    </>
                  )
                },
                {
                  key: 'copy',
                  label: (
                    <>
                      <CopyOutlined />{' '}
                      {t('components.batchModelsCopyToClipboard', {
                        count: downloadCount.value
                      })}
                    </>
                  )
                }
              ]
            }}
            onOpenChange={(event) => {
              moreOpen.value = event
            }}
          >
            <Button
              disabled={noDownload.value}
              aria-label={t('components.batchModelsMoreFormats')}
              icon={<DownOutlined />}
            />
          </Dropdown>
        </Space.Compact>
        <span className="spacer" />
        <BatchConcurrencyInput disabled={running.value} />
        <Button onClick={() => close()}>{t('common.close')}</Button>
        {running.value ? (
          <Button
            danger
            loading={aborted.value}
            icon={!aborted.value ? <StopOutlined /> : null}
            onClick={() => abort()}
          >
            {aborted.value ? t('components.batchModelsAborting') : t('components.batchModelsAbort')}
          </Button>
        ) : (
          <Button type="primary" icon={<ReloadOutlined />} onClick={() => runAction()}>
            {actionLabel.value}
          </Button>
        )}
      </div>
      <Modal
        className="batch-models-modal-base-dialog kal-batch-dialog"
        open={!!exportKind.value}
        title={picker.value.title}
        centered
        width="420px"
        okText={picker.value.ok}
        okButtonProps={{
          disabled: !exportKeys.value.length
        }}
        onOk={() => download()}
        onCancel={() => {
          exportKind.value = null
        }}
      >
        <p className="muted export-tip">{picker.value.tip}</p>
        <Checkbox.Group
          value={exportKeys.value}
          options={exportOptions.value}
          className="export-fields"
          onChange={(event) => {
            exportKeys.value = event
          }}
        />
      </Modal>
      {itemExportOpen.value
        ? props.renderExport({ ids: downloadableIds.value, open: itemExportOpen.value, update: setItemExportOpen })
        : null}
    </Modal>
  )
}
export default observer(BatchModelsModalBase) as typeof BatchModelsModalBase

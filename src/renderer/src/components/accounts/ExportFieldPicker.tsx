import { useGridDrag } from '@/hooks/useGridDrag'
import { Button, Checkbox } from 'antd'
import { Fragment } from 'react'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './ExportFieldPicker.css'
import { HolderOutlined } from '@ant-design/icons'
import {
  DEFAULT_EXPORT_FIELD_KEYS,
  EXPORT_FIELD_META,
  defaultExportFields,
  type ExportFieldKey,
  type ExportFieldSelection,
  type FieldExportFormat
} from '@shared/exportFields'

type Props = {
  fields: ExportFieldSelection[]
  format: FieldExportFormat

  /** 不能导回的字段（订阅、积分、状态）标灰色说明 */
  showImportHint?: boolean

  onFieldsChange: (value: ExportFieldSelection[]) => void
}

/** 分割线画在默认凭证字段数量的位置：第一排是默认那几项，第二排是其余 */
const DIVIDER_AT = DEFAULT_EXPORT_FIELD_KEYS.length

const GAP = 8
const WRAP = { gap: GAP, dividerAt: DIVIDER_AT, dividerHeight: 1 + GAP }

export default observer(function ExportFieldPicker(props: Props) {
  const labelOf = (key: ExportFieldKey): string => EXPORT_FIELD_META[key].label
  const importable = (key: ExportFieldKey): boolean => EXPORT_FIELD_META[key].importable
  const noteOf = (key: ExportFieldKey): string | undefined => EXPORT_FIELD_META[key].note
  const checkedCount = useDerived(() => props.fields.filter((f) => f.on).length, [props.fields])

  /** 与默认完全一致（顺序与勾选）时不显示「恢复默认」 */
  const isDefault = useDerived(() => {
    const def = defaultExportFields(props.format)
    return (
      props.fields.length === def.length &&
      props.fields.every((f, i) => f.key === def[i]?.key && f.on === def[i]?.on)
    )
  }, [props.format, props.fields])
  function resetDefault(): void {
    props.onFieldsChange(defaultExportFields(props.format))
  }
  function toggle(key: ExportFieldKey): void {
    props.onFieldsChange(
      props.fields.map((f) =>
        f.key === key
          ? {
              ...f,
              on: !f.on
            }
          : f
      )
    )
  }

  const { rootRef, dragId, noAnim, cellStyle, press, consumeClick } = useGridDrag({
    selector: '.field-chip',
    dataKey: 'key',
    wrap: WRAP,
    onReorder(ids) {
      const fields = new Map<string, ExportFieldSelection>(props.fields.map((field) => [field.key, field]))
      props.onFieldsChange(ids.map((id) => fields.get(id)).filter((field) => field !== undefined))
    }
  })
  return (
    <div className="field-picker">
      <div className="field-head">
        <span className="field-title">{t('accountIo.fieldsTitle')}</span>
        <span className="field-actions">
          <span className="muted">
            {t('accountIo.fieldsHint', {
              count: checkedCount.value
            })}
          </span>
          {!isDefault.value ? (
            <Button type="link" size="small" className="reset-link" onClick={() => resetDefault()}>
              {t('accountIo.restoreDefault')}
            </Button>
          ) : null}
        </span>
      </div>
      <div
        ref={rootRef}
        className={clsx('field-chips', {
          dragging: !!dragId.value,
          'no-anim': noAnim.value
        })}
      >
        {props.fields.map((field, index) => (
          <Fragment key={field.key}>
            {index === DIVIDER_AT ? <div className="field-divider" /> : null}
            <button
              type="button"
              data-key={field.key}
              title={
                noteOf(field.key) ??
                (props.showImportHint && !importable(field.key) ? t('accountIo.fieldViewOnlyTip') : undefined)
              }
              className={clsx('field-chip', {
                on: field.on,
                lifted: dragId.value === field.key
              })}
              style={cellStyle(field.key)}
              onMouseDown={(event) => {
                press(field.key, event.nativeEvent)
              }}
              onClick={() => {
                if (!consumeClick()) toggle(field.key)
              }}
            >
              <HolderOutlined className="chip-handle" />
              <Checkbox
                checked={field.on}
                tabIndex={-1}
                className="chip-check"
                onClick={(event) => {
                  event.preventDefault()
                }}
              />
              <span className="chip-label">{labelOf(field.key)}</span>
              {props.showImportHint && !importable(field.key) ? (
                <span className="chip-note">{t('accountIo.fieldViewOnly')}</span>
              ) : null}
            </button>
          </Fragment>
        ))}
      </div>
    </div>
  )
})

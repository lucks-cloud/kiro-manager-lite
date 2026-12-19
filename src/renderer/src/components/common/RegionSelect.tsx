import { Select, Input } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './RegionSelect.css'
import { AWS_REGION_GROUPS, DEFAULT_REGION, isKnownRegion } from '@shared/regions'
import { t } from '@/i18n'

type Props = {
  value?: string
  disabled?: boolean

  onValueChange: (value: string) => void
}

const CUSTOM = '__custom__'

export default observer(function RegionSelect(input: Props) {
  const props = { value: DEFAULT_REGION, disabled: false, ...input }

  /** 预设分组 + 末尾一个「自定义」占位 */
  const selectOptions = useDerived(() => [
    ...AWS_REGION_GROUPS.map((group) => ({
      label: group.label,
      options: group.options
    })),
    {
      label: t('components.regionCustom'),
      options: [
        {
          value: CUSTOM,
          label: t('components.regionCustomOption')
        }
      ]
    }
  ])

  /** 值不在预设内时，下拉停在「自定义」，实际值由右侧输入框展示 */
  const selectValue = useDerived(() => (isKnownRegion(props.value) ? props.value : CUSTOM), [props.value])
  function onSelect(value: unknown): void {
    if (value !== CUSTOM) props.onValueChange(String(value))
  }
  function onInput(value: unknown): void {
    props.onValueChange(String(value ?? '').trim())
  }
  return (
    <div className="region-select">
      <Select
        value={selectValue.value}
        options={selectOptions.value}
        disabled={props.disabled}
        className="region-preset"
        onChange={onSelect}
      />
      <Input
        value={props.value}
        disabled={props.disabled}
        placeholder={t('components.regionCustomPlaceholder')}
        className="region-custom"
        onChange={(event) => onInput(event.target.value)}
      />
    </div>
  )
})

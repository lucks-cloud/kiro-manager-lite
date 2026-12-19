import { DatePicker } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import dayjs, { type Dayjs } from 'dayjs'

type Props = {
  from?: number
  to?: number

  onChange: (from: number | undefined, to: number | undefined) => void
}

export default observer(function DateRangeFilter(props: Props) {
  /** 只有两端都设置了才回填给选择器；单边值不是它能表达的状态 */
  const range = useDerived<[Dayjs, Dayjs] | undefined>(
    () => (props.from != null && props.to != null ? [dayjs(props.from), dayjs(props.to)] : undefined),
    [props.from, props.to]
  )

  /** 只选日期时补上的默认时刻 */
  const showTime = {
    defaultValue: [dayjs().startOf('day'), dayjs().endOf('day')]
  }
  function onChange(value: unknown): void {
    const pair = value as [Dayjs | null, Dayjs | null] | null
    const start = pair?.[0]
    const end = pair?.[1]
    // 清空（点 × 或删掉内容）时两端一起置空，避免留下半个条件
    if (!start || !end) return props.onChange(undefined, undefined)
    // 用户选定的时刻原样生效，两端都含
    props.onChange(start.valueOf(), end.valueOf())
  }
  return (
    <DatePicker.RangePicker
      value={range.value}
      size="small"
      allowClear
      showTime={showTime}
      format="YYYY-MM-DD HH:mm:ss"
      placeholder={[t('components.dateStart'), t('components.dateEnd')]}
      style={{ width: '100%' }}
      onChange={onChange}
    />
  )
})

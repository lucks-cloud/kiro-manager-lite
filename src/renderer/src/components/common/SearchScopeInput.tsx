import { Input, Select, Space } from 'antd'
import { observer } from 'mobx-react-lite'
import './SearchScopeInput.css'
import { SearchOutlined } from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import { t } from '@/i18n'

export interface SearchScopeOption<T extends string> {
  value: T
  label: string
  /** 选中该范围时输入框的占位文案 */
  placeholder: string
}

type Props<T extends string> = {
  value: string
  scope: T

  /** 可选范围，第一项作为默认（智能搜索） */
  options: SearchScopeOption<T>[]

  onValueChange: (value: string) => void
  onScopeChange: (value: T) => void
}

function SearchScopeInput<T extends string>(props: Props<T>) {
  const settingsStore = getSettingsStore()
  const placeholder = props.options.find((option) => option.value === props.scope)?.placeholder ?? t('common.search')
  return (
    <Space.Compact block size={settingsStore.compactSize} className="search-group">
      <Select<T, SearchScopeOption<T>>
        aria-label={placeholder}
        className="scope-select"
        value={props.scope}
        options={props.options}
        virtual={false}
        onChange={props.onScopeChange}
      />
      <Input
        aria-label={placeholder}
        value={props.value}
        allowClear
        placeholder={placeholder}
        prefix={<SearchOutlined />}
        className="search-input"
        onChange={(event) => props.onValueChange(event.target.value)}
      />
    </Space.Compact>
  )
}
export default observer(SearchScopeInput) as typeof SearchScopeInput

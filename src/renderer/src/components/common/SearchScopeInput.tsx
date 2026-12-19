import { theme, Input } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './SearchScopeInput.css'
import { DownOutlined, SearchOutlined } from '@ant-design/icons'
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
  const { token } = theme.useToken()
  const scopeStyle = useDerived(() => {
    const large = settingsStore.compactSize === 'large'
    const colors = token
    const radius = large ? colors.borderRadiusLG : colors.borderRadius
    return {
      '--scope-border': colors.colorBorder,
      '--scope-hover': colors.colorPrimaryHover,
      '--scope-focus': colors.controlOutline,
      '--scope-arrow': colors.colorTextQuaternary,
      '--scope-bg': colors.colorBgContainer,
      color: colors.colorText,
      fontSize: (large ? colors.fontSizeLG : colors.fontSize) + 'px',
      borderRadius: radius + 'px 0 0 ' + radius + 'px'
    }
  }, [token])
  const placeholder = useDerived(
    () => props.options.find((item) => item.value === props.scope)?.placeholder ?? t('common.search'),
    [props.options, props.scope]
  )
  return (
    <div className="search-group">
      <span className="scope-control" style={scopeStyle.value}>
        <select
          value={props.scope}
          aria-label={placeholder.value}
          className="scope-select"
          onChange={(event) => {
            const option = props.options.find((item) => item.value === event.target.value)
            if (option) props.onScopeChange(option.value)
          }}
        >
          {props.options.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <DownOutlined aria-hidden="true" className="scope-arrow" />
      </span>
      <Input
        size={settingsStore.compactSize}
        value={props.value}
        allowClear
        placeholder={placeholder.value}
        prefix={<SearchOutlined />}
        className="search-input"
        onChange={(event) => props.onValueChange(event.target.value)}
      />
    </div>
  )
}
export default observer(SearchScopeInput) as typeof SearchScopeInput

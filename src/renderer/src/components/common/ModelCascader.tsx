import { Cascader } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './ModelCascader.css'
// 与两个测活弹窗共用模型结构和默认档位的选择逻辑。
import { modelLabel, withDefaultEffort, type CascaderModel } from '@/utils/models'
import { scrollCascaderToActive } from '@/utils/cascaderScroll'
import { t } from '@/i18n'
interface Option {
  value: string
  label: string
  /** 空串等于不显示原生悬停提示；选项文字本身已经完整可见，浮层只是挡视线 */
  title: string
  disabled?: boolean
  children?: Option[]
}

/** 档位列顶部的模型名，不可选，仅用来确认「我正在给哪个模型选档位」 */

type Props = {
  models: CascaderModel[]

  /** 当前选中的 [模型 id] 或 [模型 id, 档位] */
  value: string[]
  disabled?: boolean
  placeholder?: string

  onChange: (path: string[]) => void
}

const HEADER_VALUE = '__model__'

export default observer(function ModelCascader(input: Props) {
  const props = { disabled: false, ...input }

  const options = useDerived<Option[]>(
    () =>
      props.models.map((model) => {
        const label = modelLabel(model)
        const option: Option = {
          value: model.id,
          label,
          title: ''
        }
        if (model.effort?.options.length) {
          /*
           * 档位列开头插一行模型名：多个模型的档位集合完全一样，
           * 光看右列分不出正在给谁选，切换模型时很容易以为没切成功。
           */
          option.children = [
            {
              value: HEADER_VALUE,
              label: model.name || model.id,
              title: '',
              disabled: true
            },
            ...model.effort.options.map((level) => ({
              value: level,
              label:
                level === model.effort?.default
                  ? t('components.modelEffortDefaultLevel', {
                      level
                    })
                  : level,
              title: ''
            }))
          ]
        }
        return option
      }),
    [props.models]
  )

  /** 选中后输入框里显示什么：只选模型就显示模型名，选了档位再接上档位 */
  const displayText = useDerived(() => {
    const [modelId, level] = props.value
    if (!modelId) return ''
    const model = props.models.find((m) => m.id === modelId)
    const name = model ? modelLabel(model) : modelId
    return level ? `${name} · ${level}` : name
  }, [props.value, props.models])
  function onChange(value: unknown): void {
    const path = (value as (string | number)[] | undefined)?.map(String) ?? []
    props.onChange(withDefaultEffort(props.models, path))
  }

  /** 展开时把模型列滚到当前选中的模型（antd 默认常停在列表顶部） */
  function onDropdownVisibleChange(open: boolean): void {
    if (open) scrollCascaderToActive('model-cascader-dropdown', props.value[0])
  }

  /** 级联的搜索按「整条路径的 label」匹配，这样输 opus max 也能命中；表头行不参与 */
  function filter(search: string, path: Option[]): boolean {
    if (path[path.length - 1]?.disabled) return false
    const needle = search.toLowerCase()
    return path.some((node) => node.label.toLowerCase().includes(needle))
  }
  return (
    <Cascader
      value={props.value}
      options={options.value}
      disabled={props.disabled}
      placeholder={props.placeholder ?? t('components.modelSelectPlaceholder')}
      showSearch={{
        filter
      }}
      allowClear={false}
      expandTrigger="hover"
      changeOnSelect
      classNames={{ popup: { root: 'model-cascader-dropdown' } }}
      displayRender={() => displayText.value}
      style={{ flex: '1 1 auto', minWidth: '0' }}
      onChange={onChange}
      onOpenChange={onDropdownVisibleChange}
    />
  )
})

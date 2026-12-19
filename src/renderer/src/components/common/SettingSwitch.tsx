import { Switch } from 'antd'
import { observer } from 'mobx-react-lite'
/**
 * 设置项开关：把「读取设置字段 + 写回设置」这段样板收敛到一处。
 * 设置页里近十个开关都只有字段名不同，逐个手写容易漏掉 !! 归一。
 */
import { getSettingsStore } from '@/stores/settings'
import type { AppSettings } from '@shared/types'

/** 只允许绑定值为 boolean 的设置字段 */
type BooleanSettingKey = {
  [K in keyof AppSettings]: AppSettings[K] extends boolean ? K : never
}[keyof AppSettings]

// 云端开关单独校验用户确认的地址，不能通过普通开关启用。

type Props = {
  field: Exclude<BooleanSettingKey, 'cloudEnabled'>
}

export default observer(function SettingSwitch(props: Props) {
  const settingsStore = getSettingsStore()
  function change(value: unknown): void {
    void settingsStore.update({
      [props.field]: !!value
    } as Partial<AppSettings>)
  }
  return <Switch checked={settingsStore.settings[props.field]} onChange={change} />
})

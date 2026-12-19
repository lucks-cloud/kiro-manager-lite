import { derive, singleton } from '@/state/cell'
import { getSettingsStore } from '@/stores/settings'
import { getPrivacy } from '@/utils/privacy'

function cardDisplay() {
  const settings = getSettingsStore()
  const { maskAccount, maskKey } = getPrivacy()
  return {
    precision: derive(() => settings.settings.usagePrecision),
    accountMask: derive(() => ({
      email: maskAccount('email'),
      nickname: maskAccount('nickname'),
      note: maskAccount('note'),
      group: maskAccount('group')
    })),
    keyMask: derive(() => ({
      apiKey: maskKey('apiKey'),
      email: maskKey('email'),
      note: maskKey('note'),
      group: maskKey('group')
    }))
  }
}

// 两张表仅共享显示偏好，条目自身的派生状态随对应卡片释放。
export const getCardDisplay = singleton(cardDisplay)

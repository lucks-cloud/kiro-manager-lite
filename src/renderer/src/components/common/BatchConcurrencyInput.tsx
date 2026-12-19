import NumberField from '@/components/common/NumberField'
import { useCell, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './BatchConcurrencyInput.css'
import { DEFAULT_SETTINGS } from '@shared/types'
import { getSettingsStore } from '@/stores/settings'

type Props = {
  disabled?: boolean
}

const MIN = 1

const MAX = 20

export default observer(function BatchConcurrencyInput(props: Props) {
  const settingsStore = getSettingsStore()
  const stored = (): number => settingsStore.settings.batchConcurrency || DEFAULT_SETTINGS.batchConcurrency
  // 输入过程中允许暂时清空，失焦时回到已保存的值
  const draft = useCell<number | null>(stored)
  useChange(stored(), (value) => (draft.value = value))
  function onChange(value: unknown): void {
    draft.value = typeof value === 'number' ? value : null
    if (typeof value !== 'number' || !Number.isFinite(value)) return
    const next = Math.min(MAX, Math.max(MIN, Math.round(value)))
    // 保存失败时 store 会回滚，输入框随之回到原值
    if (next !== stored())
      settingsStore
        .update({
          batchConcurrency: next
        })
        .catch(() => {})
  }
  return (
    <NumberField
      value={draft.value}
      min={MIN}
      max={MAX}
      precision={0}
      disabled={props.disabled}
      before={t('components.batchConcurrency')}
      className="batch-concurrency"
      onChange={onChange}
      onBlur={() => {
        draft.value = stored()
      }}
    />
  )
})

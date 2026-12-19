import { Modal, Tag, Button, Spin, Result } from 'antd'
import { useCell, useDerived, useInitialLoad, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './ModelListModal.css'
import { BranchesOutlined, ReloadOutlined } from '@ant-design/icons'
import ModelCardGrid from './ModelCardGrid'
import { t } from '@/i18n'
import { errorMessage } from '@shared/errors'
import type { KiroModelInfo, RelayModel } from '@shared/types'

type Props = (
  | {
      subject: string
      load: () => Promise<KiroModelInfo[]>
      relayModels?: never
    }
  | {
      subject: string
      relayModels: RelayModel[]
      load?: never
    }
) & {
  onClose: () => void
}

export default observer(function ModelListModal(props: Props) {
  const fetched = useSnapshot<KiroModelInfo[]>([])
  const models = useDerived(() => props.relayModels ?? fetched.value, [props.relayModels])
  const loading = useCell(!!props.load)
  const error = useCell('')
  async function fetchModels(): Promise<void> {
    if (!props.load) return
    loading.value = true
    error.value = ''
    try {
      fetched.value = await props.load()
      if (!fetched.value.length) error.value = t('components.noModelsReturned')
    } catch (cause) {
      error.value = errorMessage(cause)
    } finally {
      loading.value = false
    }
  }
  useInitialLoad(fetchModels)

  // 供应商不足六个模型时按卡片数量收窄弹窗，搜索过程中宽度保持不变。
  const width = useDerived(
    () => (props.relayModels ? Math.min(1320, Math.max(416, props.relayModels.length * 210 + 60)) : 1320),
    [props.relayModels]
  )
  return (
    <Modal
      className="model-list-modal"
      open
      width={width.value}
      centered
      title={
        <span className="title">
          <BranchesOutlined /> {t('components.modelListTitle')}{' '}
          <span title={props.subject} className="muted subject">
            {props.subject}
          </span>
          {!loading.value && !error.value ? (
            <Tag color="blue" variant="filled">
              {t('components.modelListCount', {
                count: models.value.length
              })}
            </Tag>
          ) : null}
        </span>
      }
      footer={
        <>
          <Button
            onClick={() => {
              props.onClose()
            }}
          >
            {t('common.close')}
          </Button>
          {props.load ? (
            <Button
              type="primary"
              loading={loading.value}
              icon={!loading.value ? <ReloadOutlined /> : null}
              onClick={() => fetchModels()}
            >
              {t('components.refetch')}
            </Button>
          ) : null}
        </>
      }
      onCancel={() => {
        props.onClose()
      }}
    >
      {loading.value ? (
        <div className="stage">
          <Spin size="large" />
          <span className="muted">{t('components.modelListLoading')}</span>
        </div>
      ) : error.value ? (
        <div className="stage">
          <Result status="error" title={t('components.modelListFailed')} subTitle={error.value} />
        </div>
      ) : (
        <ModelCardGrid models={models.value} provider={!!props.relayModels} />
      )}
    </Modal>
  )
})

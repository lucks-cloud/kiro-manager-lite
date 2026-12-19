import { Input, Empty, Dropdown, Tag } from 'antd'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './ModelCardGrid.css'
import { DownOutlined } from '@ant-design/icons'
import { formatRate } from '@/utils/format'
import type { KiroModelInfo, RelayModel } from '@shared/types'

type Props = {
  models: KiroModelInfo[] | RelayModel[]
  provider?: boolean
  inDrawer?: boolean
}

export default observer(function ModelCardGrid(props: Props) {
  const query = useCell('')

  /** token 数压成 200K / 1M；上游没给就是 - */
  function tokens(n?: number): string {
    if (!n) return '-'
    if (n >= 1_000_000) return `${Number((n / 1_000_000).toFixed(2))}M`
    if (n >= 1000) return `${Number((n / 1000).toFixed(1))}K`
    return String(n)
  }

  /**
   * 倍率的档次，决定右上角徽标的配色：便宜的绿、常规的蓝、贵的橙。
   * 一眼能分出「哪些模型省积分」，不必逐个读数字。
   */
  function rateTone(rate?: number): 'none' | 'low' | 'mid' | 'high' {
    if (rate == null || Number.isNaN(rate)) return 'none'
    if (rate < 1) return 'low'
    if (rate < 2) return 'mid'
    return 'high'
  }
  const cards = useDerived(
    () =>
      props.models.map((model) => {
        const relay = 'id' in model
        const id = relay ? model.id : model.modelId
        const name = (relay ? model.name : model.modelName) || id
        return {
          id,
          name,
          input: tokens(relay ? model.contextWindow : model.maxInputTokens),
          output: tokens(model.maxOutputTokens),
          rate: relay ? undefined : formatRate(model.rate) || '—',
          tone: rateTone(relay ? undefined : model.rate),
          efforts: (relay ? model.efforts : model.effort?.options) ?? [],
          defaultEffort: relay ? undefined : model.effort?.default,
          description: relay ? undefined : model.description
        }
      }),
    [props.models]
  )
  const visibleCards = useDerived(() => {
    const text = query.value.trim().toLowerCase()
    if (!text) return cards.value
    return cards.value.filter(
      (card) => card.id.toLowerCase().includes(text) || card.name.toLowerCase().includes(text)
    )
  }, [props.models])
  return (
    <>
      {props.provider ? (
        <Input
          value={query.value}
          placeholder={t('relay.pickerSearch')}
          allowClear
          className="model-search"
          onChange={(event) => {
            query.value = event.target.value
          }}
        />
      ) : null}
      {!visibleCards.value.length ? (
        <Empty />
      ) : (
        <div
          className={clsx('model-card-grid grid', {
            'provider-models': props.provider,
            'in-drawer': props.inDrawer
          })}
        >
          {visibleCards.value.map((card) => (
            <div key={card.id} title={card.description} className="card">
              <div className="card-head">
                <div className="card-title">
                  <div title={props.provider ? card.name : undefined} className="card-name">
                    {card.name}
                  </div>
                  {!props.provider || card.name !== card.id ? (
                    <div title={props.provider ? card.id : undefined} className="card-id mono">
                      {card.id}
                    </div>
                  ) : null}
                </div>
                {card.rate ? (
                  <span title={t('components.modelRate')} className={clsx('rate', `tone-${card.tone}`)}>
                    {card.rate}
                  </span>
                ) : null}
              </div>
              <div className="specs">
                <div className="spec">
                  <span className="spec-label">{t('components.modelInput')}</span>
                  <span className="spec-value">{card.input}</span>
                </div>
                <span className="spec-sep" />
                <div className="spec">
                  <span className="spec-label">{t('components.modelOutput')}</span>
                  <span className="spec-value">{card.output}</span>
                </div>
              </div>
              <div className="efforts">
                <span className="efforts-label">{t('components.modelEfforts')}</span>
                {card.efforts.length ? (
                  <Dropdown
                    placement="bottomRight"
                    trigger={['hover']}
                    menu={{
                      selectable: false,
                      items: card.efforts.map((level) => ({
                        key: level,
                        label: (
                          <>
                            <span className="effort-item">
                              <span>{level}</span>
                              {level === card.defaultEffort ? (
                                <Tag color="processing" variant="filled" className="effort-default">
                                  {t('components.modelEffortDefault')}
                                </Tag>
                              ) : null}
                            </span>
                          </>
                        )
                      }))
                    }}
                  >
                    <span className="effort-count">
                      {t('components.modelEffortCount', {
                        count: card.efforts.length
                      })}{' '}
                      <DownOutlined className="effort-arrow" />
                    </span>
                  </Dropdown>
                ) : (
                  <span className="effort-none">{props.provider ? '—' : t('components.modelEffortNone')}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
})

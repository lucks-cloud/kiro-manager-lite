import { Modal, Select, Button, Spin } from 'antd'
import { useState } from 'react'
import { useCell, useDerived, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './ChangelogModal.css'
import { HistoryOutlined } from '@ant-design/icons'
import { handleMarkdownClick, renderMarkdown } from '@/utils/markdown'
import { bodyPopupContainer } from '@/utils/ui'

type Props = {
  repoUrl: string
  open: boolean
  onOpenChange: (value: boolean) => void
}

export default observer(function ChangelogModal(props: Props) {
  const [article, setArticle] = useState<HTMLElement | null>(null)
  const html = useCell('')
  const loading = useCell(false)
  const failed = useCell(false)
  async function loadChangelog(): Promise<void> {
    if (html.value || loading.value) return
    loading.value = true
    failed.value = false
    try {
      // 与客户端一起打包，首次打开才加载。弹窗标题已经显示了文档的一级标题。
      const { default: source } = await import('../../../../../CHANGELOG.md?raw')
      html.value = await renderMarkdown(source.replace(/^# .*\r?\n/, ''), {
        breaks: false
      })
      failed.value = !html.value
    } catch {
      failed.value = true
    } finally {
      loading.value = false
    }
  }
  useTaskEffect(() => {
    if (props.open) void loadChangelog()
  }, [props.open])

  // 读取渲染后的标题，兼容带链接的版本号。
  const headings = useDerived(() => Array.from(article?.querySelectorAll('h2') ?? []), [article])
  const versions = useDerived(
    () =>
      headings.value.map((heading, value) => ({
        value,
        label: heading.textContent.trim().replace(/^\[([^\]]+)\]/, '$1')
      })),
    [headings]
  )
  function jumpToVersion(index: number): void {
    const heading = headings.value[index]
    if (article && heading) article.scrollTop = heading.offsetTop
  }
  return (
    <Modal
      className="changelog-modal"
      open={props.open}
      width={820}
      centered
      destroyOnHidden
      footer={null}
      title={
        <div className="changelog-title">
          <HistoryOutlined /> {t('app.aboutChangelog')}{' '}
          {versions.value.length ? (
            <Select<number | null>
              size="middle"
              value={null}
              options={versions.value}
              placeholder={t('app.aboutJumpVersion')}
              aria-label={t('app.aboutJumpVersion')}
              getPopupContainer={bodyPopupContainer}
              showSearch={{ optionFilterProp: 'label' }}
              className="version-jump"
              onSelect={(index) => {
                if (index != null) jumpToVersion(index)
              }}
            />
          ) : null}
        </div>
      }
      onCancel={() => {
        props.onOpenChange(false)
      }}
    >
      {failed.value ? (
        <div role="alert" className="stage">
          {t('app.aboutChangelogFailed')} <Button onClick={() => loadChangelog()}>{t('common.retry')}</Button>
        </div>
      ) : loading.value ? (
        <div role="status" className="stage">
          <Spin />
          {t('common.loading')}
        </div>
      ) : html.value ? (
        <article
          ref={setArticle}
          tabIndex={0}
          aria-label={t('app.aboutChangelog')}
          dangerouslySetInnerHTML={{ __html: html.value }}
          className="changelog"
          onClick={(event) => {
            handleMarkdownClick(event, props.repoUrl + '/blob/main/')
          }}
        />
      ) : null}
    </Modal>
  )
})

import { Fragment, type ReactNode } from 'react'
import { observer } from 'mobx-react-lite'
import type { TranslateParams } from '@shared/i18n'
import type { MessageKey } from '@/locales/types'
import { t } from './index'

interface Props {
  keypath: MessageKey
  params?: TranslateParams
  components: Record<string, ReactNode>
  tag?: 'span' | 'div' | 'p' | 'li' | 'strong'
  className?: string
}

/** 占位符随翻译调整语序。始终作为文本和 React 节点渲染，不拼 HTML。 */
export default observer(function I18nT({ keypath, params, components, tag: Tag = 'span', className }: Props) {
  const text = t(keypath, params)
  const children: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(/\{(\w+)\}/g)) {
    const index = match.index
    if (index > last) children.push(text.slice(last, index))
    children.push(<Fragment key={index}>{components[match[1] ?? ''] ?? match[0]}</Fragment>)
    last = index + match[0].length
  }
  if (last < text.length) children.push(text.slice(last))
  return <Tag className={className}>{children}</Tag>
})

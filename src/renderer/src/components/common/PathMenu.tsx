import { Dropdown } from 'antd'
import { observer } from 'mobx-react-lite'
import './PathMenu.css'
/**
 * 可操作的文件路径：虚线下划线、悬停高亮，点击弹出「复制路径 / 打开所在目录」。
 *
 * 路径一长，后面再跟两个按钮就会被挤到下一行、和路径错开；收进下拉菜单后一行只剩路径本身。
 * 打开目录由调用方处理（各处走的 IPC 不同，主进程只认目标 + 下标，不接受渲染层传来的任意路径）。
 */
import { CopyOutlined, FolderOpenOutlined } from '@ant-design/icons'
import { copyText } from '@/utils/ui'
import { t } from '@/i18n'

type Props = {
  path: string

  onReveal: () => void
}

export default observer(function PathMenu(props: Props) {
  function onMenu({ key }: { key: string | number }): void {
    if (key === 'copy') copyText(props.path, t('components.pathCopied'))
    else props.onReveal()
  }
  return (
    <Dropdown
      trigger={['click']}
      menu={{
        onClick: onMenu,
        items: [
          { key: 'copy', icon: <CopyOutlined />, label: <>{t('components.pathCopy')}</> },
          { key: 'reveal', icon: <FolderOpenOutlined />, label: <>{t('components.pathReveal')}</> }
        ]
      }}
    >
      <a
        role="button"
        tabIndex={0}
        className="path-link mono"
        onClick={(event) => {
          event.preventDefault()
        }}
      >
        {props.path}
      </a>
    </Dropdown>
  )
})

import { observer } from 'mobx-react-lite'
import './GroupEmpty.css'
/**
 * 还没有分组时的占位：浅灰圆角底 + 分组图标 + 说明。
 * 筛选浮层、批量设置分组、管理分组三处共用，高度由 height 控制。
 */
import { AppstoreOutlined } from '@ant-design/icons'

type Props = {
  text: string

  /** 占位高度，管理与批量设置传列表的固定高度，让有无分组时弹窗一样高 */
  height?: string
}

export default observer(function GroupEmpty(props: Props) {
  return (
    <div
      className="group-empty"
      style={{
        height: props.height ?? '140px'
      }}
    >
      <AppstoreOutlined className="group-empty-icon" />
      <span className="group-empty-text">{props.text}</span>
    </div>
  )
})

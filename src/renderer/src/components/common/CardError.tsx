import { Tooltip } from 'antd'
import './CardError.css'

export default function CardError({ text }: { text: string }) {
  return (
    <Tooltip placement="topLeft" title={<span className="error-tip">{text}</span>}>
      <div className="error-line">{text}</div>
    </Tooltip>
  )
}

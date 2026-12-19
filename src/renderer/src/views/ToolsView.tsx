import { observer } from 'mobx-react-lite'
import './ToolsView.css'
/**
 * 常用工具首页：每个工具一张卡片（图标、标题、简介上下排列、居中），点击进入该工具的二级页面。
 * 工具清单与二级页面路由都在 components/tools/registry。
 */
import { useNavigate } from 'react-router'
import { TOOLS } from '@/components/tools/registry'

export default observer(function ToolsView() {
  const navigate = useNavigate()
  function open(id: string): void {
    void navigate('/tools/' + id)
  }
  return (
    <div className="tool-grid">
      {TOOLS.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className="tool-tile"
          onClick={() => {
            open(tool.id)
          }}
        >
          <span
            className="tile-icon"
            style={{
              background: tool.color
            }}
          >
            <tool.icon />
          </span>
          <span className="tile-title">{tool.title}</span>
          <span className="tile-desc">{tool.desc}</span>
        </button>
      ))}
    </div>
  )
})

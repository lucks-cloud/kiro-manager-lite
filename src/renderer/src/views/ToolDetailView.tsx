import { Button, Result } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { Outlet, useNavigate } from 'react-router'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import { usePage } from '@/router/pages'
import { findTool } from '@/components/tools/registry'
import './ToolDetailView.css'

export default observer(function ToolDetailView() {
  const route = usePage()
  const navigate = useNavigate()
  const tool = findTool(route.toolId)

  // 从协议链接直接进入时也能返回工具首页。
  function back(): void {
    void navigate('/tools')
  }
  return (
    <div className="tool-detail">
      <div className="detail-head">
        <Button type="text" size="small" icon={<ArrowLeftOutlined />} className="back-btn" onClick={back}>
          {t('tools.toolsHome')}
        </Button>
        {tool ? (
          <>
            <span className="crumb-sep">/</span>
            <span className="crumb-current">{tool.title}</span>
          </>
        ) : null}
      </div>
      {tool ? (
        <Outlet />
      ) : (
        <Result
          status="404"
          title={t('tools.notFoundTitle')}
          subTitle={t('tools.notFoundDesc')}
          extra={
            <Button type="primary" onClick={back}>
              {t('tools.backToTools')}
            </Button>
          }
        />
      )}
    </div>
  )
})

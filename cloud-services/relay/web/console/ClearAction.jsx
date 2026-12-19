import { lazy, Suspense, useEffect, useState } from 'react'
import { Alert, Button } from 'antd'
import { Trash2 } from 'lucide-react'
import { fmt } from './api'
import './clear.css'

const Clear = lazy(() => import('./Clear'))
const kinds = {
  records: {
    title: '清空连接记录', unit: '条连接记录', all: '全部记录',
    intro: '按连接开始时间清空所有域名的记录，不受当前筛选条件限制。',
    warning: '清空后无法恢复，相关统计将同步更新。现有连接不会断开。'
  },
  audit: {
    title: '清空操作日志', unit: '条操作日志', all: '全部日志',
    intro: '按操作时间清空日志，不受当前类型筛选限制。清空后会留下一条「清空操作日志」记录。',
    warning: '清空后无法恢复。'
  }
}

/** 页面顶部刷新按钮右侧的垃圾桶：打开清空弹窗，完成后提示删除数量并刷新列表 */
export function ClearAction({ kind, update, disabled }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const { title, unit, ...copy } = kinds[kind]
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 4000)
    return () => clearTimeout(timer)
  }, [message])
  return <>
    <Button danger title={title} aria-label={title} icon={<Trash2/>} disabled={disabled} onClick={() => setOpen(true)}/>
    {open && <Suspense><Clear kind={kind} title={title} {...copy} cancel={() => setOpen(false)} done={deleted => {
      setOpen(false)
      update({})
      setMessage('已清空 ' + fmt(deleted) + ' ' + unit)
    }}/></Suspense>}
    {message && <Alert className="notice" type="success" showIcon title={message}/>}
  </>
}

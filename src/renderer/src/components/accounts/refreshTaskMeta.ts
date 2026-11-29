// 任务管理与刷新结果两个弹窗共用的文案与样式
import type { RefreshTaskKind, RefreshTaskStatus } from '@shared/types'

export const REFRESH_KIND_TEXT: Record<RefreshTaskKind, string> = {
  key: '刷新密钥',
  usage: '刷新用量与积分',
  both: '刷新密钥与用量积分',
  apikey: '刷新 API Key 用量与积分'
}

export const REFRESH_STATUS_META: Record<RefreshTaskStatus, { text: string; color: string }> = {
  running: { text: '进行中', color: 'processing' },
  done: { text: '已完成', color: 'success' },
  aborted: { text: '已中止', color: 'warning' }
}

/**
 * 弹窗主体固定高度（有下限）：没有任务或只有几条时也保持同样大小，
 * 表格区域撑满剩余空间、内部滚动，不会随条数忽高忽低。
 */
export const REFRESH_TABLE_BODY_STYLE = {
  height: 'clamp(520px, calc(100dvh - 160px), 820px)',
  minHeight: '520px',
  display: 'flex',
  flexDirection: 'column',
  paddingTop: '8px',
  overflow: 'hidden',
  boxSizing: 'border-box'
} as const

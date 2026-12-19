// 任务管理与刷新结果两个弹窗共用的文案与样式
import type { RefreshTaskKind, RefreshTaskStatus } from '@shared/types'
import { t } from '@/i18n'

export const REFRESH_KIND_TEXT: Record<RefreshTaskKind, string> = {
  get key() {
    return t('accountTasks.kindKey')
  },
  get usage() {
    return t('accountTasks.kindUsage')
  },
  get both() {
    return t('accountTasks.kindBoth')
  },
  get apikey() {
    return t('accountTasks.kindApiKey')
  }
}

export const REFRESH_STATUS_META: Record<RefreshTaskStatus, { text: string; color: string }> = {
  running: {
    get text() {
      return t('accountTasks.statusRunning')
    },
    color: 'processing'
  },
  done: {
    get text() {
      return t('accountTasks.statusDone')
    },
    color: 'success'
  },
  aborted: {
    get text() {
      return t('accountTasks.statusAborted')
    },
    color: 'warning'
  }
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

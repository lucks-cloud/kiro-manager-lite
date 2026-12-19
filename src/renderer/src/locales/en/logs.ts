// English · logs：系统日志页 views/LogsView.tsx
import type { Namespace } from '../types'
export default {
  rangeAll: 'All time',
  rangeLast5Minutes: 'Last 5 minutes',
  rangeLastHour: 'Last 1 hour',
  rangeLast6Hours: 'Last 6 hours',
  rangeLast24Hours: 'Last 24 hours',
  limitRows: '{n} rows',
  limitRowsK: '{n}K rows',
  allCategories: 'All categories',
  searchPlaceholder: 'Search messages and categories…',
  allLevels: 'All {count}',

  followOff: 'Auto-follow is off, click to turn it on',
  followPaused: 'Auto-follow is on, paused while you scroll up',
  followOn: 'Auto-follow the latest logs',
  downloadFiltered: 'Download filtered results',
  openLogDir: 'Open log folder',
  clearLogs: 'Clear logs',

  meta: '{matched} matched, showing the latest {shown}',
  metaLimitHint: '(change the row limit at the top right)',
  noMatch: 'No logs match the current filter',
  empty: 'No logs yet',
  backToLatest: 'Latest',

  loadFailed: 'Failed to load logs',
  exportFailed: 'Export failed',
  exportEmpty: 'No logs to export for the current filter',
  saveFailed: 'Save failed',
  exported: 'Logs exported',
  clearTitle: 'Clear logs',
  clearContent: 'Archived log segments on disk are deleted too. This cannot be undone.',
  clearFailed: 'Failed to clear logs',
  cleared: 'Logs cleared'
} satisfies Namespace<'logs'>

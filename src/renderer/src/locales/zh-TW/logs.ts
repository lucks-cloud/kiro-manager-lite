// 繁體中文 · logs：系统日志页 views/LogsView.tsx
import type { Namespace } from '../types'
export default {
  rangeAll: '全部時間',
  rangeLast5Minutes: '最近 5 分鐘',
  rangeLastHour: '最近 1 小時',
  rangeLast6Hours: '最近 6 小時',
  rangeLast24Hours: '最近 24 小時',
  limitRows: '{n} 行',
  limitRowsK: '{n}K 行',
  allCategories: '全部分類',
  searchPlaceholder: '依訊息、分類搜尋…',
  allLevels: '全部 {count}',

  followOff: '已關閉自動跟隨，點擊開啟',
  followPaused: '自動跟隨已開啟，向上捲動查看時暫停',
  followOn: '自動跟隨最新日誌',
  downloadFiltered: '下載目前篩選結果',
  openLogDir: '開啟日誌目錄',
  clearLogs: '清空日誌',

  meta: '符合 {matched} 筆，顯示最新 {shown} 筆',
  metaLimitHint: '（可調整右上角行數上限）',
  noMatch: '目前篩選沒有符合的日誌',
  empty: '目前還沒有日誌',
  backToLatest: '回到最新',

  loadFailed: '讀取日誌失敗',
  exportFailed: '匯出失敗',
  exportEmpty: '目前篩選沒有日誌可匯出',
  saveFailed: '儲存失敗',
  exported: '日誌已匯出',
  clearTitle: '清空系統日誌',
  clearContent: '會同時刪除磁碟上已封存的日誌分片，此操作無法復原。',
  clearFailed: '清空失敗',
  cleared: '日誌已清空'
} satisfies Namespace<'logs'>

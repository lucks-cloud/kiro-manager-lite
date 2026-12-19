// 日本語 · logs：系统日志页 views/LogsView.tsx
import type { Namespace } from '../types'
export default {
  rangeAll: 'すべての期間',
  rangeLast5Minutes: '直近 5 分',
  rangeLastHour: '直近 1 時間',
  rangeLast6Hours: '直近 6 時間',
  rangeLast24Hours: '直近 24 時間',
  limitRows: '{n} 行',
  limitRowsK: '{n}K 行',
  allCategories: 'すべてのカテゴリ',
  searchPlaceholder: 'メッセージ・カテゴリで検索…',
  allLevels: 'すべて {count}',

  followOff: '自動追従はオフです。クリックでオンにします',
  followPaused: '自動追従はオンです（上にスクロール中は一時停止）',
  followOn: '最新のログに自動追従',
  downloadFiltered: '絞り込み結果をダウンロード',
  openLogDir: 'ログフォルダを開く',
  clearLogs: 'ログを消去',

  meta: '{matched} 件が一致、最新 {shown} 件を表示',
  metaLimitHint: '（右上で行数の上限を変更できます）',
  noMatch: '現在の絞り込みに一致するログはありません',
  empty: 'まだログがありません',
  backToLatest: '最新へ',

  loadFailed: 'ログの読み込みに失敗しました',
  exportFailed: 'エクスポートに失敗しました',
  exportEmpty: '現在の絞り込みではエクスポートできるログがありません',
  saveFailed: '保存に失敗しました',
  exported: 'ログをエクスポートしました',
  clearTitle: 'ログを消去',
  clearContent: 'ディスク上のアーカイブ済みログも削除されます。この操作は元に戻せません。',
  clearFailed: '消去に失敗しました',
  cleared: 'ログを消去しました'
} satisfies Namespace<'logs'>

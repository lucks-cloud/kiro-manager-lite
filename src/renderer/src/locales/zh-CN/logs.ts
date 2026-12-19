// 简体中文（源语言） · logs：系统日志页 views/LogsView.vue
export default {
  // 时间范围下拉
  rangeAll: '全部时间',
  rangeLast5Minutes: '最近 5 分钟',
  rangeLastHour: '最近 1 小时',
  rangeLast6Hours: '最近 6 小时',
  rangeLast24Hours: '最近 24 小时',
  /** 行数上限下拉，n 是行数 */
  limitRows: '{n} 行',
  /** 行数上限下拉，n 是以千为单位的行数（5 表示 5000 行） */
  limitRowsK: '{n}K 行',
  allCategories: '全部分类',
  searchPlaceholder: '按消息、分类搜索…',
  /** 级别徽章里的「全部」，count 是日志总条数 */
  allLevels: '全部 {count}',

  // 工具栏按钮的提示
  followOff: '已关闭自动跟随，点击开启',
  followPaused: '自动跟随已开启，向上翻看时暂停',
  followOn: '自动跟随最新日志',
  downloadFiltered: '下载当前筛选结果',
  openLogDir: '打开日志目录',
  clearLogs: '清空日志',

  /** matched 是命中条数，shown 是实际显示的条数 */
  meta: '命中 {matched} 条，显示最新 {shown} 条',
  metaLimitHint: '（可调整右上角行数上限）',
  noMatch: '当前筛选没有匹配的日志',
  empty: '暂时还没有日志',
  backToLatest: '回到最新',

  // 操作结果
  loadFailed: '读取日志失败',
  exportFailed: '导出失败',
  exportEmpty: '当前筛选没有日志可导出',
  saveFailed: '保存失败',
  exported: '日志已导出',
  clearTitle: '清空系统日志',
  clearContent: '会同时删除磁盘上已归档的日志分片，操作不可撤销。',
  clearFailed: '清空失败',
  cleared: '日志已清空'
}

// 简体中文（源语言） · accountTasks：账号的刷新任务日志、积分历史、测活、切号结果、批量获取模型、筛选面板
export default {
  // ============ 多个组件共用 ============
  /** error 是密钥刷新失败的原因 */
  refreshKeyFailed: '刷新密钥失败：{error}',
  /** error 是用量刷新失败的原因 */
  refreshUsageFailed: '刷新用量失败：{error}',
  /** 一个账号多步失败时，各步原因之间的分隔符 */
  failureSeparator: '；',
  unknownError: '未知错误',
  exportFailed: '导出失败',
  abort: '中止',
  triggerAuto: '自动',
  triggerManual: '手动',
  time: '时间',
  keyStep: '密钥刷新',
  usageStep: '用量积分刷新',
  /** 条目名词，拼进「清空该账号的…」「共 N 个账号」等文案 */
  nounAccount: '账号',
  clickToCopy: '点击复制',

  // ============ refreshTaskMeta：刷新类型与任务状态 ============
  kindKey: '刷新密钥',
  kindUsage: '刷新用量与积分',
  kindBoth: '刷新密钥与用量积分',
  kindApiKey: '刷新 API Key 用量与积分',
  statusRunning: '进行中',
  statusDone: '已完成',
  statusAborted: '已中止',

  // ============ RefreshTaskLogModal：任务管理 ============
  taskLogTitle: '任务管理',
  taskScopeAccount: '账号刷新任务',
  taskScopeApiKey: 'API Key 刷新任务',
  /** name 是 taskScopeAccount 或 taskScopeApiKey */
  taskLogSubtitle: '保留最近 30 次{name}',
  /** count 是任务日志条数 */
  taskLogTotal: '共 {count} 条',
  reload: '重新读取',
  clearTaskLogsConfirm: '清空全部任务日志？进行中的任务会保留。',
  /** count 是清掉的日志条数 */
  clearedTaskLogs: '已清空 {count} 条任务日志',
  aborting: '正在终止…',
  abortConfirm: '终止本轮刷新？剩下的账号本轮不再刷新。',
  abortOk: '终止',
  abortRequested: '已请求终止，等手上的请求返回后停止',
  colStartedAt: '开始时间',
  colKind: '刷新类型',
  colTrigger: '触发',
  colKeyTotal: 'Key 数',
  colAccountTotal: '账号数',
  colDuration: '耗时',
  colActions: '操作',
  /** 耗时不到 1 分钟 */
  durationSeconds: '{seconds} 秒',
  /** 耗时不到 1 小时 */
  durationMinutes: '{minutes} 分 {seconds} 秒',
  durationHours: '{hours} 小时 {minutes} 分',

  // ============ RefreshTaskDetailModal：刷新结果 ============
  refreshResultTitle: '刷新结果',
  colEmailOrApiKey: '邮箱 / API Key',
  searchEmail: '搜索邮箱',
  /** count 是本次任务计划刷新的个数 */
  plannedCount: '计划 {count} 个',
  exportFilteredTooltip: '导出当前筛选结果为 Excel',
  clickToViewFull: '点击查看完整内容',
  keyStepFailReason: '密钥刷新失败原因',
  usageStepFailReason: '用量积分刷新失败原因',
  /** count 是导出的结果条数 */
  exportedResults: '已导出 {count} 条结果',

  // ============ UsageHistoryModal：积分变化 ============
  usageHistoryTitle: '积分变化',
  /** 没传条目名词时的兜底 */
  nounSubject: '主体',
  clearFailed: '清空失败',
  /** count 是清掉的记录条数 */
  clearedRecords: '已清空 {count} 条记录',
  /** count 是导出的记录条数 */
  exportedRecords: '已导出 {count} 条记录',
  colUsedCredits: '已用积分',
  colTotalQuota: '总额度',
  colDelta: '变化',
  colPercent: '占比',
  colBreakdown: '额度构成',
  /** value 是「已用/额度」 */
  breakdownBase: '基础 {value}',
  /** value 同上 */
  breakdownTrial: '试用 {value}',
  /** value 同上 */
  breakdownBonus: '奖励 {value}',
  /** count 是记录条数（加粗显示） */
  summaryCount: '共 {count} 条记录',
  /** time 是第一条记录的时间 */
  summarySince: '{time} 起',
  /** value 是期间累计消耗的积分（加粗显示） */
  summaryConsumed: '期间累计消耗 {value}',
  /** value 是最新的「已用 / 额度」 */
  summaryLatest: '最新 {value}',
  historyEmptyHint: '还没有记录，刷新一次用量后就会开始累积',
  exportExcelTooltip: '导出为 Excel 表格',
  reloadLogs: '重新读取日志',
  /** noun 是条目名词：账号、API Key 等 */
  clearHistoryConfirm: '清空该{noun}的全部积分日志？',
  chartEmpty: '暂无积分变化记录',
  /** current 是已用积分（加粗显示），limit 是额度 */
  tooltipUsed: '已用 {current} / {limit}',
  /** value 是变化量（加粗显示） */
  tooltipDelta: '变化 {value}',

  // ============ AccountTestModal：账号测活 ============
  testTitle: '账号测活',
  /** 测活成功后结果摘要的开头 */
  testOkLabel: '账号可用',
  /** account 是账号显示名（可能已打码） */
  testCurrentAccount: '当前账号：{account}',
  testRenewingToken: '正在为该账号续期 Token…',
  testLoadingModels: '正在拉取该账号可用的模型…',
  testModelsFailed: '模型列表拉取失败',
  testNoModels: '官方没有返回任何可用模型',
  testNoTokenAfterRefresh: '刷新后仍然没有拿到 accessToken',
  testCancelled: '已取消',
  testFailed: '测试失败',
  /** count 是拉到的主模型数（不含二级档位） */
  testModelLabel: '模型（{count}个）',
  testReloadModels: '重新从 Kiro 官方拉取模型列表',
  testInputLabel: '发送内容',
  testWaiting: '等待模型返回…',
  testOutputHint: '点击「开始测试」后这里会实时显示流式回复',
  testStart: '开始测试',

  // ============ SwitchResultModal：切号结果 ============
  openDirFailed: '打开目录失败',
  switchOk: '切换成功',
  switchVerifyFailed: '已写入，但校验未通过',
  switchVerifyUnknown: '已写入，未拿到校验结果',
  /** account 是账号显示名（加粗显示，可能已打码） */
  switchLead: '账号 {account} 的凭证已写入 Kiro IDE。',
  switchVerifyOkMessage: '已用新 Token 实测通过用量接口，凭证可用',
  /** error 是校验失败的原因 */
  switchVerifyFailedMessage: '校验未通过：{error}',
  switchVerifyNoResult: '用量接口没有返回可识别的结果',
  switchVerifyFailedDesc:
    '凭证已经落盘，IDE 重启后可能仍然可用。若 IDE 报 Invalid token，请刷新该账号的用量后重试切换。',
  switchVerifyUnknownMessage: '主进程没有返回校验结果',
  switchVerifyUnknownDesc:
    '通常是应用还在运行旧版本的主进程。请完全退出应用（含托盘）后重新启动，再切换一次即可看到实测结论。',
  switchTokenFile: 'Token 文件',
  switchClientRegistration: '客户端注册',
  switchNotWritten: '(未写入)',
  switchRestartTip: '已经在运行的 IDE 仍握着上一个账号的 Token，需要重启才会重新读取凭证。',
  switchRestartLater: '稍后手动重启',
  switchRestartIde: '重启 Kiro IDE',

  // ============ BatchModelsModal：批量获取模型 ============
  modelsAlert:
    '按列表顺序逐个向 Kiro 官方查询每个账号可用的模型，单个失败不影响后续账号。不同订阅档位能用的模型可能不同。',
  modelsEmpty: '这一档下没有账号',
  modelsExportLabel: '下载 JSON',
  modelsGone: '这些账号已不在账号列表里',
  clickToCopyEmail: '点击复制邮箱',
  emailCopied: '已复制邮箱',

  // ============ AccountFilterPanel：筛选面板 ============
  /** count 是筛选命中的账号数 */
  filterMatched: '命中 {count} 个账号',
  filterSignInMethod: '登录方式',
  filterTokenState: 'Token 状态'
}

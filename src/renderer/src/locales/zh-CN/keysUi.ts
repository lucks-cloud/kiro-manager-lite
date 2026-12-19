// 简体中文（源语言） · keysUi：API Key 相关组件 components/keys/*
export default {
  // ============ 多个组件共用 ============
  region: '区域',
  currentInUse: '当前使用',
  switchToKey: '切换到该 Key',
  editNote: '修改备注',
  exportFailed: '导出失败',
  abort: '中止',
  unknownError: '未知错误',
  successRate: '成功率',
  requests: '请求',
  credits: '积分',
  requestCount: '请求数',
  creditsConsumed: '积分消耗',

  // ============ AddApiKeyModal ============
  addTitle: '添加 Kiro API Key',
  addRegionHint: '不同 Key 可能属于不同区域，选错会导致额度查询与请求失败',
  addNotePlaceholder: '例如：主力 Key',
  addSuccess: 'API Key 已添加并校验通过',
  /** error 是远端校验的错误信息 */
  addVerifyFailed: 'Key 已保存，但远端校验失败：{error}',

  // ============ ImportApiKeysModal ============
  importTitle: '批量导入 API Key',
  importRegionHint: '本批 Key 共用该区域，导入后可在卡片上逐个调整',
  importPlaceholder: '每行一个 ksk_ 开头的 API Key，自动忽略空行和重复项',

  // ============ ExportApiKeysModal ============
  exportTitle: '导出 API Key',
  /** count 是要导出的 Key 数（有勾选时是勾选数） */
  exportScopeSelected: '已选 {count} 个',
  /** count 是全部 Key 数 */
  exportScopeAll: '全部 {count} 个',
  exportFormatKeyRegion: 'APIKey-地区',
  exportFormatKeyRegionDesc: '每行 apikey----地区，可回导并还原区域',
  exportFormatKeyDesc: '每行一个完整 Key，便于直接粘贴使用',
  exportCredentialWarning: '两种格式都包含可直接使用的完整 API Key，导出后请妥善保管，不要上传到公开位置。',
  exportCopy: '复制到剪贴板',
  /** count 是要导出的 Key 数，多于 1 个时才带数量 */
  exportCopyCount: '复制到剪贴板（{count}个）',
  /** count 同上 */
  exportSaveCount: '导出（{count}个）',
  exportEmpty: '没有可导出的 API Key',
  /** count 是复制的 Key 数 */
  exportCopied: '已复制 {count} 个 API Key 到剪贴板',
  /** count 是导出的 Key 数 */
  exportDone: '已导出 {count} 个 API Key',

  // ============ BatchKeyModelsModal ============
  modelsAlert: '按列表顺序逐个查询每个 API Key 可用的模型，单个失败不影响后续。不同订阅档位能用的模型可能不同。',
  modelsEmpty: '这一档下没有 API Key',
  modelsGone: '这些 API Key 已不在列表里',
  copyFullKeyTip: '点击复制完整 API Key',
  keyCopied: '已复制 API Key',

  // ============ ApiKeyTestModal ============
  testTitle: 'API Key 在线测活',
  /** key 是当前 API Key（可能已打码） */
  testCurrentKey: '当前 API Key：{key}',
  /** 测活成功后结果摘要的开头 */
  testOkLabel: 'API Key 可用',
  testLoadingModels: '正在从 Kiro 官方拉取该 Key 可用的模型…',
  testModelsFailed: '模型列表拉取失败',
  testNoModels: '官方没有返回任何可用模型',
  /** count 是拉到的主模型数（不含二级档位） */
  testModelLabel: '模型（{count}个）',
  testReloadModels: '重新拉取模型列表',
  testInputLabel: '发送内容',
  testWaiting: '等待模型返回…',
  testOutputHint: '点击“开始测试”后，这里会实时显示流式回复',
  testStart: '开始测试',
  testFailed: '测试失败',

  // ============ ApiKeyBatchTestModal ============
  batchTestTitle: 'API Key 批量测活',
  batchTestWarning: '批量测活会对每个 Key 发起一次真实对话，可能消耗额度',
  /** 句间的空格是原模板换行渲染出来的，保持中文界面不变 */
  batchTestWarningDesc:
    '额度只会被真正可用的 Key 消耗（每个计一次请求，提示词已压到最短）； 已失效或被封禁的 Key 会被上游直接拒绝，不产生消耗。 为避免被判为异常活动，这里按列表顺序逐个测试。',
  /** count 是 Key 总数 */
  batchTestTotal: '共 {count} 个',
  /** count 是可用的 Key 数 */
  batchTestOkCount: '可用 {count}',
  /** count 是失败的 Key 数 */
  batchTestFailCount: '失败 {count}',
  /** count 是还没测的 Key 数 */
  batchTestPendingCount: '未测 {count}',
  /** done 是已测个数，total 是总数 */
  batchTestProgress: '正在测活 {done}/{total}',
  batchTestFinished: '已完成',
  batchTestWaiting: '等待测活',
  batchTestTesting: '测活中',
  batchTestOk: '可用',
  batchTestFailed: '测活失败',
  batchTestEmpty: '还没有添加 API Key',
  batchTestStart: '开始测活',
  batchTestRestart: '重新测活',

  // ============ GatewayRetryModal ============
  retryTitle: '网关错误自动续接',
  retryDesc: '开启后 API Key 网关遇到 Kiro 限流会自己等待并重发，对话不会中断，无需手动点继续。',
  /**
   * error 是上游原始报错（英文原文，等宽显示），sameKey / noSwap 是两段加粗文字（retryHintSameKey / retryHintNoSwap）。
   * 「， 」后的空格是原模板换行渲染出来的，保持中文界面不变
   */
  retryHint:
    'Kiro 风控限流时会返回 {error}， IDE 收到后就中断当前回答。网关在把响应交给 IDE 之前拦下这类错误，用 {sameKey} 重发，{noSwap}， 额度消耗仍然记在当前 Key 上。本周期额度已用尽的情况不会重试，会直接透传让你及时发现。',
  retryHintSameKey: '同一个 API Key',
  retryHintNoSwap: '不会替换成别的 Key',
  /** 后面紧跟次数输入框与 retryTimesUnit */
  retryMaxAttempts: '最多重试',
  retryTimesUnit: '次',
  /** 后面紧跟毫秒输入框 */
  retryInterval: '间隔',
  retryResetRecommended: '恢复推荐',
  retryStatusesTitle: '遇到哪些错误时自动重试',
  /** count 是已勾选的状态码个数 */
  retrySelectedCount: '已选 {count} 项',
  retryMeta: '修改即时保存，网关运行中也会立即生效',
  retryEnabled: '已开启：命中所选错误时网关会自动重试，不会更换 Key',
  retryDisabled: '已关闭：错误会直接透传给 Kiro IDE',
  retryResetDone: '已恢复为推荐的状态码',

  // ============ KiroCliConnectModal ============
  cliTitle: '用 API Key 连接 Kiro CLI',
  /** env 是环境变量名 KIRO_API_KEY（代码样式） */
  cliLead: 'Kiro CLI 读取环境变量 {env} 登录，不用浏览器，适合 CI/CD 与自动化脚本。',
  cliAutoTitle: '一键写入',
  cliAutoDescWindows: '写入 Windows 用户环境变量，PowerShell、cmd 新开的窗口都能用',
  cliAutoDescUnix: '写入终端启动文件（zsh / bash / fish），新开的终端窗口都能用',
  cliWrittenThis: '已写入这个 Key',
  /** key 是当前写着的另一个 Key（可能已打码，等宽显示） */
  cliWrittenOther: '当前写着另一个 Key：{key}',
  cliNotWritten: '尚未写入',
  cliWrite: '写入',
  cliReplace: '改为这个 Key',
  cliRemove: '移除',
  /** 「； 」后的空格是原模板换行渲染出来的，保持中文界面不变 */
  cliReopenHintWindows: '已经开着的终端不会自动生效，要新开一个； 从已运行的 VS Code 等编辑器里开的终端，要先重启编辑器。',
  /** 同上 */
  cliReopenHintUnix: '已经开着的终端不会自动生效，要新开一个； 或者在当前终端执行 source ~/.zshrc（bash 为 ~/.bashrc）。',
  cliManualTitle: '手动设置',
  cliManualDesc: '复制到终端执行一次，以后新开的终端也都生效',
  cliShellZsh: 'macOS（zsh）',
  cliShellBash: 'Linux（bash）',
  cliHintZsh: '追加到 ~/.zshrc（macOS 默认终端）。撤销：删掉 ~/.zshrc 里这一行',
  cliHintBash: '追加到 ~/.bashrc（多数 Linux 发行版默认终端）。撤销：删掉 ~/.bashrc 里这一行',
  cliHintPowershell: '写入 Windows 用户环境变量，PowerShell 与 cmd 都能读到。撤销：把第一行的 Key 换成 $null 再执行',
  /** 「编辑账户的环境变量」是 Windows 控制面板里的入口名，其他语言用该语言 Windows 里的叫法 */
  cliHintCmd: '写入 Windows 用户环境变量，cmd 与 PowerShell 都能读到。撤销：在「编辑账户的环境变量」里删掉 KIRO_API_KEY',
  /** cmd 是命令 kiro-cli chat --no-interactive（代码样式） */
  cliNoteNonInteractive: 'API Key 只支持非交互模式（{cmd}），交互对话仍需浏览器登录',
  /** login / whoami 是两条命令（代码样式）；「； 」后的空格是原模板换行渲染出来的 */
  cliNoteLoggedIn: '已经用 {login} 登录过时，CLI 优先用登录会话，不会用这个 Key； 可运行 {whoami} 查看当前生效的方式',
  cliNotePlans: '仅 Kiro Pro、Pro+、Pro Max、Power 订阅可用，消耗的是该订阅的积分',
  cliNotePlaintext: 'Key 以明文保存在上述位置，是长期有效的凭证，别提交到代码仓库；泄露后请到 Kiro 网页控制台撤销',
  cliViewDocs: '查看 Kiro 官方文档',
  /** error 是主进程返回的错误信息 */
  cliWriteFailed: '写入失败：{error}',
  /** error 同上 */
  cliRemoveFailed: '移除失败：{error}',
  cliWrittenDone: '已写入，新开一个终端即可直接使用 kiro-cli',
  cliRemoved: '已移除 KIRO_API_KEY',
  cliCommandCopied: '命令已复制（含完整 API Key）',

  // ============ KeyCard ============
  /** time 是用量的更新时间 */
  cardUpdatedAt: '用量与积分更新于 {time}',
  cardNotSynced: '尚未同步',
  cardNoGatewayRequests: '该 Key 尚未经本地网关发出过请求',
  /** requests / succeeded / failed 是对话请求的总数、成功数、失败数 */
  cardRequestTip: '对话请求 {requests} 次：成功 {succeeded} / 失败 {failed}',
  /** aux / auxFailed 是辅助请求的总数与失败数；显示在 cardRequestTip 的下一行 */
  cardAuxRequestTip: '另有辅助请求 {aux} 次（/mcp、模型列表等），失败 {auxFailed} 次，不计入成功率',
  /** amount 是累计消耗（4 位小数），unit 是带前导空格的计量单位（可能为空）；\n 处换行 */
  cardCreditTip: '经网关累计消耗 {amount}{unit}（来自服务端计费事件）\n点击查看积分消耗曲线与明细',
  /** email 是（可能已打码的）邮箱 */
  cardEmail: '邮箱：{email}',
  /** note 是（可能已打码的）备注 */
  cardNote: '备注：{note}',
  cardTierUnknown: '等级未知',
  /** name 是分组名 */
  cardGroupTitle: '分组：{name}',
  /** region 是区域名称 */
  cardRegionTip: '{region}，点击修改所属区域',
  cardUsageTip: '点击查看积分变化',
  cardUsage: '使用量',
  /** days 是距额度重置的天数 */
  cardResetRemaining: '额度重置剩余 {days} 天',
  /** date 是重置日期 */
  cardResetOn: '{date} 重置',
  cardUsedTotal: '已用 / 总额度',
  cardSuccessRateTip: '2xx 响应占全部请求的比例，点击查看成功率曲线',
  cardRpmTip: '最近一分钟经网关发出的请求数（重启后重新计算），点击查看请求量曲线',
  cardSyncTip: '刷新用量与积分',
  cardTestTip: '测活（发一次真实对话）',
  cardCopyTip: '复制完整 API Key',
  cardCliTip: '使用此 API Key 连接 Kiro CLI',

  // ============ GatewayHistoryModal ============
  historyTitle: '网关调用历史',
  /** label 是 Key 的备注，没有备注时是 Key 本身（都可能已打码） */
  historyTitleWithLabel: '网关调用历史 · {label}',
  historyColTime: '时间（按分钟）',
  historySucceeded: '成功',
  historyFailed: '失败',
  historyChatRequests: '对话请求',
  historySucceededFailed: '成功 / 失败',
  historyTotalCredits: '累计积分',
  historyAvgActive: '活跃分钟内均值',
  /** 跟在每分钟平均请求数后面的单位 */
  historyPerMinute: '次/分',
  historyLoading: '正在读取…',
  historyEmpty: '该 Key 还没有经网关产生过调用',
  /** requests / succeeded 是该分钟的请求数与成功数 */
  historyTipRequests: '请求 {requests} · 成功 {succeeded}',
  /** credits 是该分钟的积分消耗 */
  historyTipCredits: '积分 {credits}',
  historyResetTitle: '清空该 Key 的网关统计',
  historyResetContent: '会同时清掉累计的请求数、成功率与积分消耗，以及全部历史曲线。此操作不可撤销。',
  historyResetDone: '已清空该 Key 的网关统计',

  // ============ ApiKeyDetailDrawer ============
  detailTitle: 'API Key 详情',
  detailRefreshUsage: '刷新用量',
  detailTest: '在线测活',
  detailWarning: 'API Key 可直接调用 Kiro 官方服务，请勿分享给他人。',
  detailFullCredential: '完整凭证',
  detailBasicInfo: '基本信息',
  detailStatusError: '异常',
  detailStatusNormal: '正常',
  detailStatusUnchecked: '未检查',
  detailEdit: '修改',
  detailCreatedAt: '添加时间',
  detailLastSynced: '最后同步',
  detailSubscription: '订阅',
  detailPlan: '套餐',
  detailNextReset: '下次重置',
  /** days 是距下次重置的天数，跟在重置日期后面 */
  detailResetInDays: '（{days} 天后）',
  detailCreditsUsage: '积分与用量',
  /** credits 是「已用 / 总额」 */
  detailTotalCredits: '总计 {credits} Credits',
  detailBaseQuota: '基础额度',
  detailQuota: '额度',
  detailBonusQuota: '奖励额度',
  /** date 是奖励额度的到期日期 */
  detailBonusExpires: '（{date} 到期）',
  detailRegionTitle: '修改所属区域',
  detailRegionWarning: '换区后该 Key 已缓存的订阅、额度与积分历史会被清空，需要重新同步。',
  detailRegionRequired: '请选择或填写区域',
  /** region 是新的区域代码 */
  detailRegionChanged: '区域已改为 {region}，已重新同步额度',
  detailSynced: '订阅与额度已更新',
  detailKeyCopied: '完整 API Key 已复制',
  detailEmailCopied: '邮箱已复制',
  detailExported: '已导出',

  // ============ ApiKeyFilterPanel ============
  /** count 是当前条件命中的 Key 数 */
  filterMatched: '命中 {count} 个 API Key'
}

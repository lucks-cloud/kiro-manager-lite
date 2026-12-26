// 简体中文（源语言） · app：应用外壳与杂项：导航、标题栏、路由标题、主页、关于页、App.tsx、utils/、hooks/、stores/update 与 refreshLog
export default {
  // 导航与路由标题（useAppNav、router）
  navHome: '主页',
  navAccounts: '账户管理',
  /** count 是账号数 */
  navAccountsCount: '账户管理（{count}个）',
  navKeys: 'API Key 管理',
  /** count 是 API Key 数 */
  navKeysCount: 'API Key 管理（{count}个）',
  navProxy: '大模型网关',
  /** 大模型网关下的两个二级菜单，也是这两页的标题 */
  navProxyLocal: '本地反代',
  navProxyRelay: 'API反代',
  navTools: '常用工具',
  navLogs: '系统日志',
  navSettings: '设置',
  navAbout: '关于',
  themeLightMode: '浅色模式',
  themeDarkMode: '深色模式',
  backHome: '回到主页',
  newVersionBadge: '新版本',
  sidebarExpand: '展开侧栏',
  sidebarCollapse: '收起侧栏',

  // 标题栏：后台任务进度
  taskImportValidation: '批量导入校验中',
  taskKeyRefresh: '正在刷新账户密钥',
  taskUsageRefresh: '正在刷新账户用量与积分',
  taskFullRefresh: '正在刷新账户密钥与积分',
  taskApiKeyUsageRefresh: '正在刷新API Key用量',
  taskViewResult: '查看本轮刷新结果',
  taskAborting: '正在终止…',
  taskAbort: '终止',
  abortRefreshTitle: '终止本轮刷新？',
  /** task 是任务名（如「正在刷新账户密钥」），done / total 是进度 */
  abortRefreshContent: '{task}，已完成 {done}/{total}。终止后剩下的账号本轮不再刷新，已刷新的结果会保留。',
  abortKeyRefreshTitle: '终止本轮 API Key 刷新？',
  /** done / total 是进度 */
  abortKeyRefreshContent: '已完成 {done}/{total}。终止后剩下的 API Key 本轮不再刷新，已刷新的结果会保留。',

  // 标题栏：当前账号 / API Key 状态
  viewAccountDetail: '点击查看该账号详情',
  /** account 是账号展示名 */
  ideAccount: 'IDE：{account}',
  ideNoMatch: 'IDE 未匹配到账号',
  /** account 是账号展示名 */
  cliAccount: 'Kiro CLI：{account}',
  cliNoMatch: 'Kiro CLI 未匹配到账号',
  crewDetecting: '正在检测 Kiro Crew 登录状态…',
  crewNoMatch: 'Kiro Crew 未匹配到账号',
  crewDetectionUnavailable: '无法检测 Kiro Crew 登录状态',
  crewAccount: 'Kiro Crew：{account}',
  crewCliAccount: 'Kiro Crew（复用 CLI）：{account}',
  redetect: '重新检测',
  /** key 是 API Key 展示名（已按隐私设置打码） */
  currentApiKey: '当前 API Key：{key}',
  gatewayDetecting: '正在检测 API Key 网关',
  /** key 是 API Key 展示名 */
  currentApiKeyPending: '当前 API Key：{key}（等待 IDE 请求确认）',
  gatewayNoKey: '网关已接管 IDE，但尚未选择 API Key',
  /** key 是 API Key 展示名 */
  selectedKeyTakeoverError: '已选择 API Key：{key}；IDE 接管状态异常',
  gatewayNotTakenOver: 'API Key 网关已开启，但 IDE 端点未接管',
  gatewayOff: 'API Key 网关未开启',

  // App.tsx：退出确认
  quitTitle: '退出 Kiro Manager Lite',
  quitContent: '退出后自动刷新与 IDE 主动续期都会停止，托盘图标也会一起关闭。',
  quitOk: '退出',

  // utils/format：状态与时间
  never: '从未',
  statusNormal: '正常',
  statusExpired: '已过期',
  statusError: '异常',
  statusBanned: '已封禁',
  statusUnchecked: '未检查',

  // utils/ui：通用提示与确认框
  /** 「名称：内容」的写法，如「刷新失败：原因」 */
  labelValue: '{label}：{value}',
  confirmDeleteOk: '确认删除',
  moveToTrash: '放入回收站',
  useApiKeyTitle: '使用此 API Key（设为当前）',
  /** label 是 API Key 展示名 */
  useApiKeyContent: '确认使用 {label} 并设为当前 API Key？',
  useApiKeyOk: '设为当前',

  // utils/tray：托盘
  /** count 是剩余分钟数 */
  tokenMinutesLeft: '剩 {count} 分钟',
  /** count 是剩余小时数 */
  tokenHoursLeft: '剩 {count} 小时',
  trayNoActive: '当前没有登录中的账号',
  trayRefreshed: '当前账号信息已刷新',
  refreshFailed: '刷新失败',
  trayNoUsable: '没有可切换的正常账号',
  trayNoOther: '没有其它可切换的账号',
  /** email 是切换到的账号邮箱 */
  traySwitched: '已切换到 {email}，重启 Kiro IDE 后生效',
  switchFailed: '切换失败',

  // utils/groups、batchRun、batchQuery、freshAccount
  groupNameEmpty: '分组名称不能为空',
  /** name 是分组名 */
  groupNameExists: '分组「{name}」已存在',
  batchAborted: '已中止',
  batchAborting: '正在中止，等待进行中的请求返回…',
  /** count 是关键字个数，hits 是有结果的个数 */
  batchQueryResult: '批量查询 {count} 个关键字：{hits} 个有结果',
  /** count 是关键字个数，hits 是有结果的个数，missing 是未找到的个数 */
  batchQueryResultMissing: '批量查询 {count} 个关键字：{hits} 个有结果，{missing} 个未找到',
  /** error 是失败原因 */
  refreshTokenFailed: '刷新密钥失败：{error}',

  // utils/appInfo：主页横幅简介
  appTagline:
    'Kiro 多账号 / APIKey管理 · 快捷登录 Kiro IDE / CLI / Crew · 本地反代与客户端接入 · 本地网关与调用统计 · 自动刷新密钥/积分 · 常用工具 · 内置隐私浏览器 · 托盘常驻',

  // utils/listSort：列表排序
  sortCreatedAt: '添加时间',
  sortEmail: '邮箱字母',
  sortUsage: '用量占比',
  sortUsedCredits: '使用积分',
  sortRemainingCredits: '剩余积分',
  sortRecent30: '近半小时积分用量',
  sortRecent60: '近1小时积分用量',
  sortRecentDay: '近1天积分用量',
  sortReset: '剩余重置天数',
  sortToken: 'Token 有效期',
  sortDesc: '降序',
  sortAsc: '升序',
  /** 排序按钮上的文字，field 是排序字段、dir 是升序 / 降序，如「用量占比降序」 */
  sortLabel: '{field}{dir}',

  // hooks/useChatTest：在线测活
  chatTestDefaultPrompt: '你的具体模型名称，以及当前具体时间，打印出来！',
  chatTestInputRequired: '请输入要发送的内容',
  chatTestModelRequired: '请选择模型',
  /** ms 是毫秒数 */
  chatTestFirstByte: '首字 {ms} ms',
  /** ms 是毫秒数 */
  chatTestTotalTime: '总耗时 {ms} ms',
  /** count 是回复字数 */
  chatTestChars: '共 {count} 字',
  /** count 是思考内容字数 */
  chatTestThinkingChars: '思考 {count} 字',

  // hooks/useListSelection
  /** 接在批量操作按钮文字后面，count 是勾选数 */
  batchScopeSuffix: '（{count}个）',

  // 主页
  /** greeting 是按时段的问候语 */
  homeWelcome: '{greeting}，欢迎使用 Kiro Manager Lite',
  greetNight: '夜深了',
  greetMorning: '早上好',
  greetForenoon: '上午好',
  greetNoon: '中午好',
  greetAfternoon: '下午好',
  greetEvening: '晚上好',
  homeStatTotal: '凭据总数',
  homeStatAccounts: '账号数',
  homeStatKeys: 'API Key 数',
  homeAccountQuota: '账户额度统计',
  homeKeyQuota: 'API Key 额度统计',
  /** 额度统计卡里的名词，填进 quotaBasedOn / quotaOverWarning / quotaEmpty 的 {noun} */
  quotaNounAccount: '账号',
  quotaNounKey: 'API Key',
  homeInUse: '当前使用',
  homeCardKeyTitle: 'Kiro API Key 网关',
  homeIdeEmpty: 'Kiro IDE 当前登录的不是已管理的账号',
  homeCliEmpty: 'Kiro CLI 未登录已管理的账号',
  homeCrewEmpty: 'Kiro Crew 未登录已管理的账号',
  homeKeyEmpty: '本地网关未开启，或还没有选中 API Key',
  goAccounts: '去账户管理',
  goKeys: '去 API Key 管理',
  tokenUnknown: 'Token 未知',
  tokenExpired: 'Token 已过期',
  /** count 是剩余分钟数 */
  tokenMinutes: 'Token {count} 分钟',
  /** count 是剩余小时数 */
  tokenHours: 'Token {count} 小时',
  /** name 是分组名 */
  groupTagTitle: '分组：{name}',
  ideInUse: 'IDE 使用中',
  cliInUse: 'CLI 使用中',
  crewInUse: 'Crew 使用中',
  crewViaCli: 'Crew 复用 CLI',
  gatewayInUse: '网关使用中',
  /** time 是更新时间 */
  usageUpdatedAt: '用量与积分更新于 {time}',
  /** days 是订阅剩余天数 */
  subscriptionDaysLeft: '订阅剩 {days} 天',
  tierUnknown: '等级未知',
  notSynced: '尚未同步',
  /** days 是距额度重置的天数 */
  quotaResetInDays: '额度 {days} 天后重置',
  quotaResetUnknown: '重置时间未知',
  /** name 是卡片来源，如 Kiro IDE */
  homeCardViewDetail: '查看{name}详情',
  /** note 是备注，没有时为 - */
  homeCardNote: '备注：{note}',
  /** count 是参与统计的条目数，noun 见 quotaNounAccount / quotaNounKey */
  quotaBasedOn: '基于 {count} 个有效{noun}',
  quotaTotal: '总额度',
  quotaUsed: '已使用',
  quotaAvailable: '可用额度',
  quotaUsageRate: '使用率',
  quotaProgress: '总体使用进度',
  /** count 是超额条目数，noun 同上，excess 是超出部分合计 */
  quotaOverWarning:
    '{count} 个{noun}的已用积分超过当前额度（合计 {excess}），多为订阅降档所致，其可用额度按 0 计算',
  /** noun 同上 */
  quotaEmpty: '暂无有额度的{noun}',

  // 关于页
  /** version 是版本号 */
  aboutVersion: '版本 {version}',
  aboutCheckUpdate: '检查更新',
  aboutChangelog: '更新日志',
  aboutJumpVersion: '跳转到版本',
  aboutChangelogFailed: '更新日志加载失败',
  aboutJoinGroup: '加入交流群',
  aboutVersionInfo: '版本信息',
  aboutAppVersion: '应用版本',
  aboutPlatform: '平台',
  aboutTechStack: '技术栈',
  aboutIntroTitle: '关于本应用',
  aboutSummary: 'Kiro Manager Lite 可集中管理多个 Kiro 账号和 API Key。你可以在 Kiro IDE、CLI 和 Crew 中快速切换账号，查看积分用量和模型调用记录。',
  aboutIntroText: '桌面应用基于 Electron 构建，界面使用 React、TypeScript 和 Ant Design 开发，支持 Windows、macOS 和 Linux。',
  aboutDataPrivacy: '账号凭据和 API Key 在本机加密保存。启用云端转发后，请求均加密传输：中继采用双层 TLS，直连用服务器公钥协商 AES-256-GCM 会话密钥。',
  aboutFeatures: '主要功能',
  /** 功能名与说明之间的分隔符 */
  colon: '：',
  featureAccountsName: '多账号管理',
  featureAccountsDesc:
    'Google / GitHub / Builder ID / Enterprise SSO 在线登录、OIDC 凭证、读取本机登录态五种添加方式；搜索、多维筛选（含总积分与剩余积分）、排序与批量操作，上千账号依然流畅',
  featureKeysName: 'API Key 管理',
  featureKeysDesc:
    '管理 ksk_ 开头的 Kiro API Key，按区域同步额度、测活、查看积分历史；也可用账号凭证直接申请 API Key，支持批量生成',
  featureGroupsName: '分组与展示',
  featureGroupsDesc: '账号与 API Key 共用一套自定义分组，卡片、卡片紧凑、列表三种形态可切换并记住选择',
  featureQuickLoginName: '快捷登录',
  featureQuickLoginDesc:
    '一键把账号写入 Kiro IDE（落盘前实测 profileArn，可自动重启 IDE），也可一键登录 Kiro CLI 与 Kiro Crew，登录前先检测本机安装情况',
  featureRefreshName: '刷新与续期',
  featureRefreshDesc: '密钥与积分各自定时自动刷新，IDE 当前账号的 Token 即将过期前主动续期写盘，避免被登出',
  featureChatTestName: '流式测活',
  featureChatTestDesc: '真实对话测活，模型可搜索、二级可选推理档位，可查看发给官方的每次请求与原始返回',
  featureSubscriptionName: '订阅与官网',
  featureSubscriptionDesc:
    '查看订阅状态与可开通档位、打开 Stripe 账单页、批量生成订阅链接；内置私密浏览器免登录进 Kiro 官网后台',
  featureProxyName: '本地反代',
  featureProxyDesc:
    '账号池或 API Key 池转成 OpenAI / Anthropic / Gemini 兼容接口，轮询选号、失败重试换号、托管联网搜索，带请求日志与按 Key 用量统计',
  featureClientsName: '客户端接入',
  featureClientsDesc:
    'Claude Code、Codex、Cursor、VS Code 等 12 个命令行与桌面客户端一键写入配置，写入前完整备份、可一键还原',
  featureGatewayName: '本地网关',
  featureGatewayDesc:
    '把 Kiro IDE 的 AI 请求接管到指定 API Key，运行中可随时换 Key，按真实请求统计请求数、成功率与积分，调用历史可回看；可选错误自动续接，按状态码、次数与间隔重试',
  featureUsageName: '用量与历史',
  featureUsageDesc: '记录每次刷新的积分变化，趋势曲线、明细表与 Excel 导出',
  featureImportExportName: '导入导出',
  featureImportExportDesc: '卡密、JSON、CSV、TXT 互通，可批量导入多个文件、分割导出为压缩包',
  featureToolsName: '常用工具',
  featureToolsDesc:
    '自动同意 AI 操作、机器码重置与恢复、Kiro UA 请求头版本号（按官方真实组合切换 Kiro IDE / AWS SDK 版本）、出站域名统计、出口 IP 与网站连通性检测',
  featurePrivacyName: '隐私打码',
  featurePrivacyDesc:
    '一键遮住邮箱、昵称、API Key、备注与分组标签，账号与 API Key 可分别勾选打码内容，截图录屏更安心',
  featureLogsName: '系统日志',
  featureLogsDesc: '主进程与界面日志同一时间线，按级别、分类、关键字与时间筛选并可导出',
  featureSettingsName: '个性化设置',
  featureSettingsDesc:
    '主题风格与主题色、左右 / 上下布局、控件尺寸、网络代理（HTTP / SOCKS5）、内置浏览器地区、定时备份与初始化',
  featureUpdateName: '应用内更新',
  featureUpdateDesc: '发现新版本后直接在应用里下载、校验 SHA-256 并安装，显示下载进度，可随时取消',
  featureDesktopName: '桌面端体验',
  featureDesktopDesc: '系统托盘常驻（查看当前账号、刷新、切号）、关闭行为可配、自定义协议唤起、单实例锁',
  aboutAuthor: '作者',
  aboutAuthorAvatar: '作者头像',
  aboutGithubHome: 'GitHub 主页',
  aboutSponsor: '赞助支持',
  aboutSponsorText: '本项目免费开源，如果它帮你省了力气，可以请作者喝杯咖啡，完全自愿。',
  sponsorWechat: '微信',
  sponsorAlipay: '支付宝',
  /** name 是支付方式，如「微信」 */
  aboutSponsorQrAlt: '{name}收款码',
  aboutCredits: '致谢与许可',
  aboutCreditsText:
    '本项目以 AGPL-3.0 许可开源。感谢以下开源项目的先行探索，本项目在它们的基础上学习、借鉴与重新实现：',
  creditAccountManager: 'Kiro 多账号管理器，本项目账户管理接口实现的来源（AGPL-3.0）',
  creditKiroGo: '把 Kiro 账号转换为 OpenAI / Anthropic 兼容 API 的 Go 服务',
  creditKiroRs: 'Rust 编写的 Anthropic Claude API 兼容代理，将请求转换为 Kiro API',
  creditNewApi: '连接模型、应用与 Agent 的 AI 网关',
  creditSub2api: 'AI API 网关平台，订阅配额分发管理',
  creditKiro: 'Kiro 官方仓库',
  aboutCheckEmpty: '没有收到有效的版本检查结果，请稍后重试',
  aboutChecking: '正在检查更新',
  aboutCheckingDetail: '正在连接 GitHub 并获取最新版本，请稍候…',
  aboutCheckFailed: '检查更新失败',
  aboutCheckFailedDetail: '可以稍后重试，或前往项目主页手动下载最新版本。',
  aboutUpToDate: '已是最新版本',
  /** version 是当前版本号 */
  aboutCurrentVersion: '当前版本 v{version}',
  aboutCheckingFooter: '正在检查，请勿关闭…',
  aboutRecheck: '重新检查',
  aboutManualUpdate: '手动更新',
  aboutGotIt: '好的',
  aboutGroupTitle: '用户交流群',
  aboutGroupQrAlt: 'QQ 交流群二维码',
  aboutGroupTip: '用 QQ 扫码加入交流群'
}

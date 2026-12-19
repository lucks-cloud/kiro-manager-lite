// 简体中文（源语言） · tools：常用工具 components/tools/* 与 views/ToolDetailView.vue、views/ToolsView.vue
export default {
  // ============ 工具首页与二级页面 ============
  toolsHome: '常用工具',
  notFoundTitle: '没有这个工具',
  notFoundDesc: '它可能已被移除或改名',
  backToTools: '返回常用工具',
  openDirFailed: '打开目录失败',

  // ============ 工具清单：卡片标题与简介（registry.ts） ============
  autoApproveTitle: '自动同意 AI 操作',
  autoApproveDesc: 'Kiro 执行终端命令、读写文件、联网请求与搜索不再逐条弹确认框，关闭即还原原配置',
  machineIdTitle: '机器码重置与恢复',
  machineIdDesc: '为 Kiro IDE 生成一整套新的设备标识，或写回备份的原始机器码',
  kiroVersionTitle: 'Kiro UA 请求头版本号',
  kiroVersionDesc: '自定义请求 UA 里上报的 Kiro IDE 与 AWS SDK 版本，反代、测活、用量与网关共用',
  outboundTitle: '出站域名统计',
  outboundDesc: '记录本应用对外访问过的所有域名，按完整主机名去重，可查看每个域名的出站明细',
  networkTitle: '网络检测',
  networkDesc: '查看当前出口 IP，并测试常用网站的连通性与延迟',
  creditsTitle: '套餐积分计算器',
  creditsDesc: '按 UTC 本月剩余时间，算出从 Free 升级各套餐的本月费用与可获积分，支持指定时间',

  // ============ 自动同意 AI 操作 ============
  autoApproveCardTitle: '自动同意 AI 操作（命令 / 文件 / 网络）',
  autoApprovePartial: '部分生效',
  autoApproveCardDesc:
    '开启后 Kiro 执行终端命令、读写文件、发起网络请求与网络搜索都不再逐条弹出确认框，直接放行。',
  /** trusted、wildcard、denylist、permissions、tools 是等宽显示的配置项名 */
  autoApproveHint:
    'Kiro 不同版本用了两套机制，本工具同时写入以覆盖两者：0.x 走 IDE 设置 {trusted}（加入通配项 {wildcard}， 并临时清空优先级更高的 {denylist}，仅对终端命令生效）；1.0+ 走 {permissions}（追加不带 match 的 {tools} allow 规则）。 你原有的配置会被完整备份，关闭开关即还原。',
  autoApproveDenyConflict: '存在优先级更高的拒绝规则，命令仍可能被拦下',
  autoApproveExternalAllow:
    '检测到你自己已配置了放行规则（shell、文件读写、网络请求与搜索均为不带 match 的 allow），这些操作本来就不会弹窗。这些规则不属于本应用，关闭开关时不会改动它们。',
  autoApproveUnavailable: '不可用',
  autoApproveApplied: '已生效',
  autoApproveNotWritten: '未写入',
  autoApproveNoRestartTip: '修改后 Kiro 立即生效，无需重启',
  autoApproveRecheck: '重新检测',
  autoApproveReadFailed: '读取权限配置失败',
  autoApproveRechecked: '已重新检测权限配置',
  autoApproveFileMissing: '该文件还不存在，已打开它所在的目录',
  autoApproveEnableFailed: '开启失败',
  autoApproveEnabled: '已开启，Kiro 会立即生效，无需重启',
  autoApproveDisableFailed: '关闭失败',
  autoApproveDisabledRestored: '已关闭并还原开启前的配置',
  autoApproveDisabledRemoved: '已关闭，已移除本应用写入的放行项',
  autoApproveConfirmTitle: '开启前请确认风险',
  autoApproveConfirmLead:
    '开启后，Kiro 执行终端命令、读写文件、发起网络请求与网络搜索都不再需要你逐条确认。',
  autoApproveRiskTitle: '这等于把终端、文件系统和网络访问都交给 AI',
  autoApproveRiskDesc:
    '包括 rm -rf、del、Remove-Item 等破坏性命令，以及任意文件的读写、任意网址的请求都会直接执行，并且开启期间会临时清空你的命令拒绝名单。若 AI 被网页等外部内容里的指令误导，也没有人工关卡。',
  /** trusted 是等宽显示的设置项名，permissions 是等宽显示的文件路径 */
  autoApprovePointWrite:
    '写入 Kiro IDE 设置的 {trusted} 与 {permissions}（放行 shell、文件读写、网络请求与搜索）， 均为追加方式，你原有条目保持不变。',
  autoApprovePointBackup: '开启前的原值会被完整备份，关闭开关时原样还原（原本没有的键或文件会被删除）。',
  /** noRestart 是加粗显示的 autoApproveNoRestart */
  autoApprovePointHotReload: 'Kiro 实时读取设置并监听权限文件，{noRestart}。',
  autoApproveNoRestart: '无需重启',
  autoApprovePointTrust: '建议只在自己信任的项目里临时开启，用完及时关闭。',
  autoApproveConfirmOk: '我已了解风险，仍要开启',

  // ============ 机器码重置与恢复 ============
  machineIdStateLoading: '读取中',
  machineIdStateNoBackup: '未备份',
  machineIdStateOriginal: '原始机器码',
  machineIdStateReset: '已重置',
  machineIdReadFailed: '读取机器码失败',
  machineIdReread: '已重新读取机器码',
  /** done 是 machineIdResetDone 或 machineIdRestoreDone */
  machineIdIdeRestarted: '{done}，Kiro IDE 已重启',
  /** done 是 machineIdResetDone 或 machineIdRestoreDone */
  machineIdIdeClosed: '{done}，Kiro IDE 已关闭，请手动打开',
  /** done 是 machineIdResetDone 或 machineIdRestoreDone */
  machineIdIdeNextStart: '{done}，下次启动 Kiro IDE 时生效',
  /** result 是上面三条之一，warnings 是用 machineIdWarningSep 连起来的未写入项 */
  machineIdPartialWritten: '{result}；部分位置未写入：{warnings}',
  machineIdWarningSep: '；',
  machineIdResetConfirmTitle: '重置 Kiro 机器码？',
  machineIdResetConfirmBackedUp:
    '将生成一整套新的设备标识，原始备份保持不变，可随时恢复。Kiro IDE 正在运行时会先关闭它，写入后再重新打开。',
  machineIdResetConfirmFirst:
    '将生成一整套新的设备标识。首次重置前会自动备份当前机器码，之后可随时恢复。Kiro IDE 正在运行时会先关闭它，写入后再重新打开。',
  machineIdResetOk: '重置',
  machineIdResetFailed: '重置失败',
  machineIdResetDone: '机器码已重置',
  machineIdRestoreConfirmTitle: '恢复原始机器码？',
  /** time 是备份时间 */
  machineIdRestoreConfirmContent:
    '将写回 {time} 备份的机器码。Kiro IDE 正在运行时会先关闭它，写入后再重新打开。',
  machineIdRestoreOk: '恢复',
  machineIdRestoreFailed: '恢复失败',
  machineIdRestoreDone: '已恢复原始机器码',
  machineIdRereadBtn: '重新读取',
  machineIdRestoreBtn: '恢复原始',
  machineIdResetBtn: '重置机器码',
  machineIdCardDesc: '为 Kiro IDE 生成一整套新的设备标识，或写回备份的原始机器码。',
  /** time 是备份时间 */
  machineIdBackupAt: '原始备份：{time}',
  machineIdNoBackup: '暂无备份，首次重置前会自动备份',
  /** storage、machineid、state、deviceid 是等宽显示的文件名 / 标识名 */
  machineIdHint:
    'Kiro 的设备标识分散在 {storage}、{machineid} 文件、 {state} 与 Microsoft DeveloperTools 的共享 {deviceid} 四处，只改一处 IDE 启动时会从别处读回来，所以这里一起改。共享 deviceid 同时被 VS Code 等工具使用， 重置后它们的设备标识也会跟着变。IDE 退出时会把内存里的值写回磁盘，因此写入前会先关闭正在运行的 Kiro IDE。',
  machineIdKiroMissing: '没有找到 Kiro 数据目录，请先安装并启动一次 Kiro IDE',
  machineIdValueEmpty: '（空）',
  machineIdValueMissing: '（不存在）',
  machineIdChanged: '与原始备份不同',
  machineIdRegistry: '注册表',

  // ============ Kiro UA 请求头版本号 ============
  /** version 是版本号（或「IDE 版本 / SDK 版本」组合） */
  versionRecommended: '{version}（推荐）',
  versionIdeLabel: 'Kiro IDE 版本',
  versionSdkLabel: 'AWS SDK 版本',
  versionSelectSdk: '请选择到 AWS SDK 版本',
  /** ide、sdk 是版本号 */
  versionChanged: '已更换为 KiroIDE {ide} / aws-sdk-js {sdk}，后续请求立即生效',
  /** UA 示例里机器码位置的占位文字，显示为 <机器码> */
  versionUaMachineId: '机器码',
  versionResetDone: '已恢复默认版本号，后续请求立即生效',
  versionCardDesc:
    '自定义对外请求 UA 里上报的 Kiro IDE 版本与 AWS SDK 版本，反代、测活、用量、令牌刷新与网关共用。',
  /** pkg 是等宽显示的 npm 包名 */
  versionHint:
    '先选 IDE 版本，再选该版本官方安装包里实际打包的 {pkg} 版本，保证两者始终成对， 不会拼出官方从未发布过的组合。服务端会按 UA 版本号做准入，过旧的版本对 Builder ID / IdC 账号会返回 403。',
  versionAlreadyDefault: '当前已是默认版本号',
  versionResetDefault: '恢复默认',
  versionPlaceholder: '选择 IDE 版本 / AWS SDK 版本',
  versionEdit: '修改',
  versionEditAria: '修改Kiro UA 请求头版本号',
  versionSaveAria: '保存Kiro UA 请求头版本号',
  versionCancelAria: '取消修改Kiro UA 请求头版本号',
  /** ua 是等宽显示的 UA 字符串 */
  versionCurrent: '当前生效：{ua}',
  versionConfirmTitle: '确认更换Kiro UA 请求头版本号',
  versionDowngrade: '降级',
  versionNotRecommended: '非推荐',
  /** ua 是等宽显示的 UA 字符串 */
  versionUaAfterChange: '更换后 UA：{ua}',
  versionRiskTitle: '修改Kiro UA 请求头版本号可能导致账号请求失败',
  versionRiskDesc:
    '该值会写入反代、账号测活、模型列表、用量查询、令牌刷新与 API Key 网关的全部请求头，保存后立即对后续请求生效。',
  versionPoint403:
    '服务端按 UA 版本号做准入：版本过旧时 Builder ID / IdC 账号会被拒绝，返回 403 "User is not authorized to make this call."。',
  versionPointDowngrade: '本次是降级操作，触发上述 403 的可能性更高。',
  versionPointNotRecommended: '该 IDE 版本同时打包了多份 SDK，你选的不是推荐的最高版本。',
  /** version 是等宽显示的默认组合「IDE 版本 / SDK 版本」；「恢复默认」与 versionResetDefault 一致 */
  versionPointRestore: '若出现异常，可随时点「恢复默认」回到 {version}。',
  versionAck: '我已了解上述风险，确认更换',
  versionConfirmChange: '确认更换',
  versionResetConfirmTitle: '确认恢复默认版本号',
  /** ua 是等宽显示的 UA 字符串 */
  versionUaAfterReset: '恢复后 UA：{ua}',
  /** ide、sdk 是默认版本号 */
  versionDefaultPair: '默认组合 {ide} / {sdk} 是官方安装包里实际打包的搭配。',
  /** ide、sdk 是默认版本号，count 是下拉对照表里的 IDE 版本数 */
  versionDefaultPairUnlisted:
    '默认组合 {ide} / {sdk} 是官方安装包里实际打包的搭配（不在下拉对照表的 {count} 个版本里，恢复后选择框按原值显示）。',
  versionResetPointApply: '保存后立即作用于反代、测活、用量、令牌刷新与网关的后续请求。',
  versionResetPointDiscard: '若有正在编辑但未保存的修改，会一并丢弃。',
  versionConfirmReset: '确认恢复',

  // ============ 出站域名统计 ============
  outboundClearFailed: '清空失败',
  outboundCleared: '已清空出站域名统计',
  /** host 是域名 */
  outboundDetailTitleHost: '出站明细 · {host}',
  outboundDetailTitleAll: '出站明细 · 全部域名',
  /** 导出 xlsx 的工作表名 */
  outboundSheetName: '出站明细',
  outboundColTime: '时间',
  outboundColHost: '域名',
  outboundColUrl: '完整地址',
  outboundExportFailed: '导出失败',
  outboundExported: '明细已导出',
  /** count 是域名数 */
  outboundHostCount: '{count} 个域名',
  outboundCardDesc:
    '记录本应用对外访问过的所有域名，按完整主机名去重。涵盖账号 / 密钥的令牌刷新、积分与用量查询、 在线登录、对话转发，以及内置浏览器打开的页面（如 Stripe 账单、Kiro 官网后台）。',
  outboundHint:
    '只要本应用对外发起请求、或内置浏览器打开某个页面，其目标域名就会登记在这里（含二 / 三 / 四级子域各自去重）。 只记录域名、地址与时间，不记录请求内容与查询参数；统计保存在内存中，重启应用后清零。',
  outboundDetail: '明细',
  /** hosts 是域名数，requests 是请求次数 */
  outboundSummary: '共 {hosts} 个域名、{requests} 次出站请求',
  /** 悬停提示：sample 是该域名的一个示例地址，换行后是操作说明 */
  outboundHostTip: '{sample}\n（点击查看该域名的出站明细）',
  outboundEmpty: '暂无出站记录。应用对外发起请求或内置浏览器打开页面后就会显示在这里。',
  /** count 是记录条数 */
  outboundDetailCount: '共 {count} 条记录（最近在前）',
  /** 悬停提示：url 是完整地址，换行后是操作说明 */
  outboundUrlTip: '{url}\n（点击复制）',
  outboundUrlCopied: '地址已复制',
  outboundNoDetail: '没有明细记录。',
  outboundDownload: '下载明细',

  // ============ 网络检测 ============
  networkIpFailed: '查询 IP 失败',
  networkTestFailed: '测试失败',
  networkNoIpYet: '还没有查询到 IP',
  networkCardDesc: '查看当前出口 IP，并测试常用网站的连通性与延迟。',
  networkHint:
    '检测使用本机网络或设置中的代理。云端连接请在设置页单独测试。延迟包含 DNS、TCP 和 TLS 握手，收到任意 HTTP 响应即视为连通。',
  networkRetestAll: '全部重测',
  /** source 是查询 IP 用的服务名 */
  networkIpSource: '来源 {source}',
  networkNoIp: '还没有查询出口 IP',
  /** host 是站点域名 */
  networkRetestSite: '点击重新测试 {host}',
  networkUnreachable: '不可达',

  // ============ 套餐积分计算器 ============
  creditsCurrencyUsd: '美元',
  /** rate 是 1 美元折合的人民币 */
  creditsCurrencyCny: '人民币 · 汇率 {rate}',
  /** offset 是 UTC+8 这样的本机时区偏移 */
  creditsZoneLocal: '本机时间（{offset}）',
  creditsBeforeEffective: '本表规则从 2026-11-01 00:00 UTC 起生效，已调整为生效时间',
  /** time 是所选时刻的 UTC 时间 */
  creditsStatusCustom: '按指定时间估算：UTC {time}',
  creditsStatusLive: '按本机时钟换算为 UTC 估算，每秒更新',
  /** status 是 creditsStatusCustom 或 creditsStatusLive，rate 是 1 美元折合的人民币 */
  creditsStatusWithRate: '{status}；金额按 1 美元 = {rate} 人民币换算',
  creditsColPlan: '套餐',
  creditsColFullMonth: '整月',
  creditsColPrice: '原价',
  creditsColPlanCredits: '套餐积分',
  creditsColUpgradeFee: '本月升级费用',
  creditsColFee: '折算费',
  creditsColDiscount: '首次订阅减免',
  creditsColDue: '预计实付',
  creditsColMonthCredits: '本月可获积分',
  creditsColTrial: '试用积分',
  creditsColTotal: '合计',
  creditsColHourlyDrop: '每小时减少',
  creditsColCredits: '积分',
  creditsColRenew: '下月续费',
  /** price 是 Pro 月价（如 $20） */
  creditsRuleProrate:
    '本月费用和套餐积分都按 UTC 自然月的剩余秒数折算；首次升级的减免也按 Pro 月价 {price} 的同一比例折算。下月 1 日按整月价续费，套餐积分每月重置。',
  /** trial 是试用积分数，months 是有效期月数 */
  creditsRuleTrial:
    '首次升级另送的 {trial} 试用积分单独计算，有效期 {months} 个月，不随本月剩余时间折算；Kiro 先扣套餐积分，再扣试用积分。Free 固定 50 积分，没有付费升级优惠。',
  /** 「每小时减少」与 creditsColHourlyDrop 一致 */
  creditsRuleHourly:
    '「每小时减少」指升级能拿到的本月套餐积分和折算费每过一小时减少的量。已到账的套餐积分在下次月度重置前按实际使用扣减，账号可用余额以 Kiro 账户页为准。',
  creditsRuleLegacy:
    '11 月 1 日前已升级的账户保留原有的 $20 优惠和未用积分，按原规则处理，不适用本表的估算；指定时间也只能选 2026-11-01 00:00 UTC 之后。',
  creditsRuleEstimate:
    '金额与积分都是浮点估算，积分保留 4 位小数；实时模式用的是本机时钟，时钟不准时结果会有偏差。税费、资格和实际到账以 Kiro 为准。',
  creditsSourceBilling: 'Kiro 计费文档',
  creditsSourceTrial: '500 试用积分公告',
  creditsOverviewTitle: 'Kiro 实时价格与积分',
  creditsOverviewDesc:
    '适用于社交登录（GitHub / Google）或 AWS Builder ID 的个人账户：从 Free 升级，各套餐本月的费用与可获积分参考（官方按美元计价）。',
  creditsModeLive: '实时',
  creditsModeCustom: '指定时间',
  creditsPickedTime: '指定时间（UTC）',
  creditsNowTime: '当前时间（UTC）',
  creditsMonthLeft: 'UTC 本月剩余',
  creditsLeftRatio: '剩余时间比例',
  creditsNextRenew: '下次整月续费（UTC）',
  creditsTableTitleCustom: '指定时间升级的费用与积分',
  creditsTableTitleLive: '现在升级的费用与积分',
  creditsFirstUpgrade: '首次升级',
  creditsNotFirstUpgrade: '非首次升级',
  creditsMenuUsd: '美元（USD）',
  creditsMenuCny: '人民币（CNY）',
  creditsNoteFirstTitle: '首次从 Free 升级',
  /** title 是加粗显示的 creditsNoteFirstTitle，trial 是试用积分数 */
  creditsNoteFirst: '{title}：减免本月 Pro 的折算费用，另送 {trial} 试用积分。',
  /** title 是加粗显示的 creditsNotFirstUpgrade */
  creditsNoteNotFirst: '{title}：按剩余时间折算全价，没有减免和试用积分。',
  creditsFree: '免费',
  creditsRulesTitle: '2026 年 11 月 1 日起的升级规则',
  /** 来源链接列表前的标签，后面跟各来源链接 */
  creditsSources: '来源：',
  /** 来源链接之间的分隔符 */
  creditsSourceSep: '、',
  creditsRateModalTitle: '设置人民币汇率',
  creditsRateUsd: '1 美元 =',
  creditsCny: '人民币',
  /** rate 是默认汇率 */
  creditsRateTip:
    '表格里的美元金额按这个汇率换算成人民币，仅用于估算。Kiro 通过 Stripe 收款，Stripe 结算用的汇率比市场上的美元汇率高， 所以默认按 {rate} 估算；实际扣款以 Stripe 或银行当时的汇率为准。',
  creditsFillDefault: '填充默认',
  /** 本月剩余时长：days 是天数，time 是「时:分:秒」 */
  creditsLeftText: '{days} 天 {time}'
}

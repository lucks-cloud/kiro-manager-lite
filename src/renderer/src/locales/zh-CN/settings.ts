// 简体中文（源语言） · settings：设置页 views/SettingsView.tsx
export default {
  appearanceTitle: '界面与显示',
  language: '界面语言',
  /** name 是系统语言对应的语言名（用该语言自己的写法） */
  languageSystem: '跟随系统（{name}）',
  languageHint: '切换后立即生效；「跟随系统」按操作系统的首选语言选择，系统语言不在列表里时使用 English',

  // 界面与显示
  themeMode: '主题风格',
  themeAuto: '自动',
  themeLight: '浅色',
  themeDark: '深色',
  themeModeHint: '选择界面主题风格，「自动」跟随系统的浅色 / 深色切换',
  primaryColor: '主题色',
  colorViolet: '紫罗兰',
  colorSkyBlue: '天空蓝',
  colorCyan: '青碧色',
  colorEmerald: '翡翠绿',
  colorAmber: '琥珀橙',
  colorSakura: '樱花粉',
  colorVermilion: '朱砂红',
  primaryColorHint: '选择界面的强调色，用于按钮、链接与选中态',
  layoutMode: '布局风格',
  layoutSide: '左右布局',
  layoutTop: '上下布局',
  layoutModeHint: '左右布局把导航放在左侧，上下布局把导航放到窗口顶部，内容区更宽',
  fontMode: '字体',
  fontSans: '无衬线',
  fontSerif: '衬线',
  radiusMode: '圆角',
  componentSize: '控件尺寸',
  sizeDefault: '默认尺寸',
  sizeLarge: '大尺寸',
  privacyMode: '隐私打码',
  privacyModeHint: '列表与详情中隐藏邮箱、昵称、API Key 等隐私信息',
  usagePrecision: '积分两位小数',

  // 自动刷新的下次执行时间
  nextRefreshOff: '未开启，不会自动执行',
  nextRefreshRunning: '本轮正在执行…',
  /** minutes、seconds 是距下次刷新的分钟数与秒数 */
  countdownMinutes: '{minutes} 分 {seconds} 秒后',
  /** seconds 是距下次刷新的秒数 */
  countdownSeconds: '{seconds} 秒后',
  /** time 是下次刷新的时间，countdown 是 countdownMinutes / countdownSeconds 的结果 */
  nextRefreshAt: '下次刷新 {time}（{countdown}）',

  // 账号刷新与 API Key 刷新共用
  taskManager: '任务管理',
  autoRefreshUsage: '自动刷新用量',
  skipExhausted: '用完不再刷新',
  autoRefreshTrashed: '回收站自动刷新',
  autoRefreshTrashedHint: '需同时开启上方对应的自动刷新开关，不影响手动刷新',
  creditUsageLabel: '积分用量',
  usageApi: '用量接口',
  usageApiRest: 'REST（q.*.amazonaws.com）',
  usageApiRestRecommended: 'REST（q.*.amazonaws.com，推荐）',
  usageApiCbor: 'CBOR（app.kiro.dev 门户）',
  usageApiManagementRecommended: '管理接口（management.*.kiro.dev，推荐）',
  usageRefreshInterval: '用量刷新间隔',
  concurrency: '批量并发',
  throttle: '频率限制',
  /** count、wait 是两个数字输入框：每批刷新的个数、等待的秒数 */
  throttleRule: '每刷新 {count} 等待 {wait} 再继续',
  /** 「每刷新 N 个」输入框后面的单位 */
  throttleCountUnit: '个',
  throttleHint: '等待填 0 表示不限制',
  confirmBeforeDelete: '删除前确认',

  // 账号刷新
  accountRefreshTitle: '账号刷新',
  autoRefreshKey: '自动刷新密钥',
  autoRefreshKeyHint: '只刷新 30 分钟内即将过期的账号，避免无谓轮换 Refresh Token',
  proactiveRenewal: 'IDE 主动续期',
  proactiveRenewalHint: '在 IDE 激活账号的 token 剩 ~15 分钟时抢先 refresh，让 Kiro IDE 永远不自己 refresh',
  autoRefreshUsageHint: '按下面的用量刷新间隔与批量并发，定期拉取账号的积分用量与订阅信息',
  refreshKeyLabel: '密钥',
  skipExhaustedCredits: '积分余量',
  skipExhaustedHint: '积分已用完的账号不再刷新开启的项，到额度重置时间自动恢复；IDE 当前账号的密钥照常刷新',
  keyRefreshInterval: '密钥刷新间隔',
  keyRefreshIntervalHint: '多久检查一次即将过期的密钥',
  usageRefreshIntervalHint: '多久拉取一次积分用量与订阅信息',
  concurrencyHint: '并发过高容易被限流',
  accountTipScope:
    '自动刷新密钥只处理 30 分钟内即将过期的账号，自动刷新用量会跳过已封禁或凭证已失效的账号。两者都从最久未检查的账号开始，刷新节奏由批量并发与上面的频率限制决定。',
  accountTipSkipExhausted:
    '「用完不再刷新」的「密钥」「积分余量」两个开关对自动刷新和未勾选账号时的全量刷新生效，只针对已用积分达到总额度、且还没到重置时间的账号；开了超额付费的账号不算用完。两个都开时这类账号整个跳过；「密钥与积分」一起刷时只开了一个，就只刷另一项。勾选刷新和卡片上的单个刷新不受影响，升级订阅或补充额度后可手动刷新一次。',
  accountTipIdeAccount:
    'IDE 当前登录的账号不受「用完不再刷新」中「密钥」开关的影响，照常刷新，避免 IDE 自己轮换 Refresh Token 后这里存的凭证失效。即使只刷新积分用量，查询时若密钥已过期，系统也可能自动续期一次。',
  accountTipLanes: '密钥刷新与用量刷新各走一条通道、各自计时，可以同时进行；同一个账号不会同时被两边刷新。',
  accountTipManyAccounts: '账号很多时建议把用量刷新间隔调大一些，全量拉取用量的请求量随账号数线性增长。',
  accountTipStartup:
    '启动时若距上次刷新已超过间隔，会立刻开始刷新；进度与频率限制的等待倒计时显示在顶部进度条上，可随时终止。',
  accountTipOverlap:
    '用量刷新到期时上一轮用量刷新（自动或手动）还没结束，这一轮直接跳过、顺延到下一个间隔，两轮不会重叠；密钥刷新到期时上一轮密钥刷新还没结束，则等它结束后立即补跑。',
  accountTipThrottle:
    '频率限制对手动和自动的密钥、用量刷新都生效，与批量并发无关：累计刷满设定个数后，等手上的请求全部返回再暂停。每轮任务单独计数。',
  accountTipMissedRounds: '窗口最小化到托盘、电脑睡眠唤醒后错过的轮次都会自动补跑，不需要重开窗口。',
  accountTipProactiveRenewal:
    '主动续期只对 IDE 当前激活的那一个账号维护定时器，续期成功后写回磁盘并刷新界面；该账号一旦不再是 IDE 当前账号就自动停止，交给 IDE 自身兜底。',

  // API Key 刷新
  apiKeyRefreshTitle: 'API Key 刷新',
  apiKeyAutoRefreshUsageHint: '定期同步 API Key 的订阅类型与积分用量，默认开启',
  apiKeySkipExhaustedHint: '积分已用完的 API Key 不再刷新用量，到额度重置时间自动恢复',
  apiKeyUsageRefreshIntervalHint: '默认每 5 分钟同步一次',
  apiKeyConcurrencyHint: '每批同时同步的 API Key 数量，并发过高容易被限流',
  apiKeyConfirmBeforeDeleteHint: '删除 API Key 前弹出二次确认',
  apiKeyTipStartup:
    '首次开启或距离上次同步已超过间隔时，会在应用启动后自动补跑一轮；进度与等待倒计时显示在顶部进度条上，可随时终止。',
  apiKeyTipOrder: '自动同步从最久未检查的 Key 开始往下刷，凭证失效的会跳过。',
  apiKeyTipUsageApi:
    '三个用量接口返回的是同一份额度：管理接口是 Kiro IDE 用 API Key 时走的接口，默认用它；REST 只能查 Key 所在区域，CBOR 走网页门户。选 REST 或 CBOR 时，接口拒绝（400 / 401 / 403）会自动改用管理接口再查一次。',
  apiKeyTipSkipExhausted:
    '「用完不再刷新」对自动同步和未勾选时的全量刷新生效：已用积分达到总额度、且还没到重置时间的 Key 跳过；勾选刷新和卡片上的单个刷新不受影响，升级订阅或补充额度后可手动刷新一次。',
  apiKeyTipThrottle:
    '频率限制对手动和自动同步都生效，与批量并发无关：累计刷满设定个数后，等手上的请求全部返回再暂停。到期时上一轮还没结束，这一轮直接跳过，顺延到下一个间隔。',
  apiKeyTipMissedRounds: '窗口最小化到托盘、电脑睡眠唤醒后，错过的轮次会自动补跑。',
  apiKeyTipFailure: '同步失败会保留上次成功的订阅与额度，仅更新错误状态。',

  // 网络代理
  proxyTitle: '网络代理',
  proxyEnabled: '启用代理',
  proxyUrl: '代理地址',
  proxySaved: '代理地址已保存',
  testConnection: '测试连接',
  proxySaveFailed: '代理地址保存失败，请重试。',
  proxyTestTitle: '代理连接测试',
  proxyTestHint: '本次检测仅使用已保存的代理，不会更改代理开关。',
  proxyTimeout: '连接超时，自动重试 1 次后仍未成功',
  proxyIpRateLimited: '检测站限制了请求频率',
  proxyIpForbidden: '检测站拒绝访问',
  proxyTipFormat:
    '支持 http / https / socks5 / socks5h，可带账号密码，如 socks5h://用户名:密码@主机:端口；不写协议按 http 处理，如 127.0.0.1:7890。',
  proxyTipProxied:
    '走代理的请求：账号的令牌刷新、积分用量与订阅查询、在线登录、账号与 API Key 的测活对话、API Key 的用量同步、申请 API Key、本地反代转发到上游、联网搜索、网络检测，以及检查与下载应用更新。',
  proxyTipDirect: 'API Key 网关的对话直连上游，模型列表跟随云端开关。内置浏览器使用系统代理。',
  proxyTipFallback: '关闭开关或地址留空时，应用的接口请求会尝试使用环境变量 HTTPS_PROXY / HTTP_PROXY，都没有则直连。',
  proxyTipSocks:
    'socks5 与 socks5h 效果相同：目标域名都交给代理解析，本机不做 DNS 查询。账号密码里有 @ : / 等特殊字符时，需要先做 URL 编码（如 @ 写成 %40）。',
  proxyTipApply: '保存后立即生效，无需重启；可在「常用工具 → 网络检测」查看当前实际的出口 IP。',

  cloudTitle: '云端查询可用模型与测活对话',
  cloudEnabled: '启用云端功能',
  cloudConfirmTitle: '温馨提示',
  cloudAcknowledge: '确认启用',
  cloudScope: '仅获取可用模型和应用内测活弹窗的对话使用下方云端地址。账号和 API Key 在本机通过校验后，会自动查询可用模型。',
  cloudReconfirm: '编辑或删除当前地址会关闭云端功能。重新启用时请核对地址和模式。',
  cloudToggleFailed: '未能更改云端设置，请检查当前地址后重试。',
  cloudUrl: '云端地址',
  cloudInvalid: '请输入 HTTPS 地址，可带端口，请勿包含账号、密码、路径或参数。',
  cloudSaved: '云端地址已保存',
  cloudSaveFailed: '无法保存云端地址',
  cloudConnected: '已连通云端和 Kiro，耗时 {ms} 毫秒',
  cloudFailed: '无法通过该地址连接 Kiro，请检查网络或更换云端地址。',
  cloudAddressCheckFailed: '地址验证失败，请确认该地址已正确部署云端中继或直连服务。',
  cloudOfficial: '官方',
  cloudRelay: '中继',
  cloudDirect: '直连',
  cloudRelayHint: '中继采用双层 TLS。客户端通过 HTTPS 连接中继，再在隧道内与 Kiro 或 AWS 直接建立 TLS 连接，中继只转发加密数据。',
  cloudDirectHint: '直连服务通过 HTTPS 和 AES-256-GCM 加密传输，可以解密请求并读取令牌、API Key 和测活对话。请只选择可信的服务。',
  cloudCustom: '自定义',
  cloudAdd: '添加云端地址',
  cloudEdit: '编辑云端地址',
  cloudEditHint: '新地址通过连接测试后才会替换原地址。',
  cloudDelete: '删除云端地址',
  cloudDeleteConfirm: '确定删除自定义地址 {url} 吗？',
  cloudDeleteActive: '此地址正在使用。删除后将关闭云端功能，并恢复系统默认地址 {url}。',
  cloudDeleted: '已删除云端地址',
  cloudDeleteFailed: '无法删除云端地址',
  cloudDuplicate: '该地址已在列表中，请直接选择。',
  cloudTesting: '正在测试连接',
  cloudAddHint: '通过连接测试后仅将地址添加到列表。请在列表中选择并确认启用。',
  /** 云端卡片说明的第一条；guide 是打开 GitHub 上云端说明的链接，文案为 cloudGuide */
  cloudPurpose:
    '获取可用模型和应用内测活对话可通过云端转发。添加或导入账号和 API Key 后，会按此设置查询模型。{guide}',
  cloudGuide: '查看两种模式的说明与部署指南',
  cloudHint: '选择地址并确认后，将同时保存地址和启用云端功能。可点击「自定义」旁的「添加」接入自建中继。',
  cloudPrivacy: '在线登录、凭据校验、日常令牌刷新和用量查询均使用本机网络。反代和 API Key 网关的模型查询跟随此开关，外部客户端的对话始终走本机。',

  // 内置浏览器
  browserTitle: '内置浏览器',
  browserLocale: '浏览器地区',
  /** 地区下拉末尾的「自定义」入口 */
  browserLocaleCustom: '自定义…',
  browserLocaleApplyHint: '无需重启应用，已打开的页面刷新后生效',
  customLocaleTag: '自定义标签',
  customLocalePlaceholder: '例如 zh-Hant-HK',
  /** locale 是已保存的语言标签，如 zh-Hant-HK */
  customLocaleCurrent: '已保存：{locale}',
  browserTipScope:
    '适用于内置浏览器及其弹窗。地区设置决定浏览器的首选语言，网站自行决定显示的币种。',
  browserTipSearch: '下拉支持搜索，可按地区名或语言标签筛选；选「自定义」后可填任意 BCP 47 标签。',
  browserTipApply:
    '保存后，新请求的 Accept-Language 请求头和新页面读取的浏览器语言都会使用所选地区。',
  browserTipIndependent: '不改变本应用自身的界面语言，也不影响账号所属的 AWS 区域。',
  browserTimeZone: '浏览器时区',
  browserZoneSystem: '跟随系统',
  browserZoneFixed: '自定义时区',
  browserZoneSearch: '可搜索常用城市或 IANA 时区名称，也可选择「自定义」手动输入。',
  browserZoneInvalid: '请输入有效的 IANA 时区名称，例如 Asia/Shanghai。',
  browserZoneSaveFailed: '浏览器时区保存失败，请重试。',
  browserZoneTip: '浏览器时区默认跟随系统。选择其他时区只影响内置浏览器及其弹窗，不会更改电脑时间。',
  zoneShanghai: '上海',
  zoneHongKong: '香港',
  zoneTaipei: '台北',
  zoneTokyo: '东京',
  zoneSeoul: '首尔',
  zoneSingapore: '新加坡',
  zoneHoChiMinh: '胡志明市',
  zoneLosAngeles: '洛杉矶',
  zoneDenver: '丹佛',
  zoneChicago: '芝加哥',
  zoneNewYork: '纽约',
  zoneLondon: '伦敦',
  zoneParis: '巴黎',
  zoneBerlin: '柏林',
  zoneSydney: '悉尼',

  // 批量导入
  importTitle: '批量导入',
  importConcurrency: '并发数',
  importConcurrencyHint: '同时验证的账号数量，过大可能导致 API 限流',
  importTipRange: '建议范围 10-100。设置过大可能导致大量「验证失败」，设置过小则导入速度较慢。',
  importTipBatches: '导入几千条时会按这个并发分批校验，不会一次性发起全部请求。',
  importTipIndependent: '与「账号刷新」里的批量并发相互独立，互不影响。',

  // 系统托盘
  trayTitle: '系统托盘',
  trayEnabled: '启用系统托盘',
  trayEnabledHint: '在系统托盘显示图标',
  closeAction: '关闭按钮行为',
  closeActionHint: '点击关闭按钮时的行为',
  closeAsk: '每次询问',
  closeMinimize: '最小化到托盘',
  closeQuit: '退出程序',
  trayTipClick: '单击托盘图标打开快捷面板，双击显示主窗口',
  trayTipRightClick: '右键点击托盘图标可刷新账户、切换账号、复制邮箱或退出程序',
  trayTipMenu: '快捷面板仅显示已登录的 IDE、CLI 和 Crew 账号，点击账号即可查看详情',

  // 数据管理
  dataTitle: '数据管理',
  dataDir: '数据目录',
  importExport: '导入导出',
  exportData: '导出数据',
  importData: '导入数据',
  resetData: '初始化',
  /** 备份范围说明，和主进程 dataBackup 里实际打包的内容一致 */
  backupScope: '账号、Kiro API Key、账号与 API Key 的用量记录、本地反代的 API Key',
  /** scope 是 backupScope */
  dataTipExportScope: '导出内容：{scope}。设置项、反代监听配置等不在其中。',
  dataTipPlaintext: '导出为明文 .json 文件，包含账号凭证与各类 API Key，请妥善保管，不要发给他人。',
  dataTipImport:
    '导入只接受本应用导出的 .json 文件，替换本机对应的账号、API Key、用量记录与反代 API Key，其余数据保持不变；完成后应用自动重启。备份目录里的文件也可以直接导入。',
  dataTipReset:
    '初始化会先还原本应用改过的外部配置（机器码、Kiro IDE 端点、自动同意 AI 操作、已写入的桌面 agent），再清掉全部数据、日志、历史记录和备份目录，和初次安装时一样，完成后应用自动重启。',
  exportFailed: '导出失败',
  exported: '已导出数据',
  readBackupFailed: '读取备份失败',
  /** 导入确认框「包含」后面的各项；count 是数量 */
  importAccounts: '{count} 个账号',
  /** count 是数量 */
  importApiKeys: '{count} 个 Kiro API Key',
  /** count 是数量 */
  importProxyKeys: '{count} 个反代 API Key',
  importUsageHistory: '用量记录',
  /** 把「包含」的各项连成一串时用的分隔符 */
  listSeparator: '、',
  /** time 是导出时间 */
  importExportedAt: '导出时间：{time}',
  /** time 是导出时间，version 是导出时的应用版本号（不带 v） */
  importExportedAtVersion: '导出时间：{time}（v{version}）',
  /** items 是用 listSeparator 连起来的各项 */
  importIncludes: '包含：{items}',
  importNothing: '无可导入的内容',
  importReplaceNote:
    '文件里带了的部分会替换本机对应的数据，没带的部分和设置等其他数据保持不变；完成后应用自动重启。',
  importNewerSchema: '该文件来自更新版本的应用，本版本认识的部分会照常导入，其余部分会被忽略。',
  importOk: '导入并重启',
  importFailed: '导入失败',
  resetContent:
    '删除全部账号、API Key、设置、本地反代配置与反代 API Key、日志、历史记录和备份目录里的所有备份，和初次安装时一样。',
  resetIrreversible: '该操作不可撤销，完成后应用自动重启。',
  resetOk: '确认初始化',
  resetFailed: '初始化失败',

  // 备份计划
  backupTitle: '备份计划',
  backupEnabledHint: '开启后按下面的周期静默备份，内容与「导出数据」完全一致',
  backupCycle: '执行周期',
  /** 执行周期里「几时」输入框后面的单位 */
  backupHourUnit: '时',
  /** 执行周期里「几分」输入框后面的单位 */
  backupMinuteUnit: '分',
  /** 每月几号的下拉选项，day 是 1-31 */
  monthDay: '{day} 号',
  /** 跟在周期说明后面；time 是下次执行时间 */
  backupNextRun: '· 下次执行 {time}',
  backupKeep: '保留份数',
  /** 保留份数输入框前面的文字 */
  backupKeepPrefix: '最新',
  /** 保留份数输入框后面的单位 */
  backupKeepSuffix: '份',
  backupKeepHint: '超出的旧备份在下次备份后自动删除',
  backupDir: '备份目录',
  /** last 是上次备份时间（或 backupNever），count 是现有备份份数 */
  backupStatus: '上次备份：{last} · 现有 {count} 份',
  /** 跟在 backupStatus 后面，error 是上次备份的错误信息 */
  backupLastError: '（{error}）',
  backupNever: '还没有备份过',
  /** time 是上次备份时间 */
  backupLastFailed: '{time}（失败）',
  backupNow: '立即备份',
  openBackupDir: '打开备份目录',
  backupFailed: '备份失败',
  /** error 是错误信息 */
  backupFailedReason: '备份失败：{error}',
  backupDone: '已备份到备份目录',
  backupTipContent: '备份文件与「导出数据」完全一致（明文 .json），同样包含凭证，请妥善保管。',
  backupTipMissed: '应用没开或电脑睡眠时错过的备份，下次启动或唤醒后补一次，不按错过的次数重复补。'
}

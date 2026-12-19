// 简体中文（源语言） · proxy：本地反代页 views/ProxyView.vue
export default {
  // ---- 通用 ----
  /**
   * 当前账号来源的叫法，拼进下面带 {noun} / {nouns} 的文案。
   * noun 是单数形式，nouns 是复数形式（中文两者相同，给区分单复数的语言用）
   */
  nounAccount: '账号',
  nounApiKey: 'API Key',
  nounAccounts: '账号',
  nounApiKeys: 'API Key',
  /** 把一段文字括起来，text 是括号里的内容（端点 URL、首字耗时分解等） */
  inParens: '（{text}）',
  /** 列举多个客户端名时的分隔符 */
  listSeparator: '、',
  saved: '已保存',
  operationFailed: '操作失败',
  copyTip: '点击复制',
  keyCopied: 'API Key 已复制',
  commandCopied: '命令已复制',
  streaming: '流式',
  nonStreaming: '非流式',

  // ---- 风险提示 ----
  riskTitle: '反代有风险，使用需谨慎',
  collapse: '收起',
  expand: '展开',
  riskAccountTitle: '账号风险',
  /** title 是加粗的「账号风险」（插槽） */
  riskAccount:
    '{title}：反代把 Kiro 的内部对话接口包装成 Anthropic / OpenAI 协议给第三方客户端用， 属于非官方用法，可能违反服务条款。请求量、并发、模型全由客户端决定， 异常流量容易触发风控，账号有被限流甚至封禁的可能，账号池里的其他账号也会被连带牵扯。',
  riskQuotaTitle: '额度风险',
  /** title 是加粗的「额度风险」（插槽） */
  riskQuota:
    '{title}：调用消耗的是你自己账号的积分。agent 类客户端会自动多轮调用、 反复读写文件与联网搜索，一次任务就可能烧掉大量额度。',
  riskExposureTitle: '暴露风险',
  /** title 是加粗的「暴露风险」（插槽） */
  riskExposure:
    '{title}：服务默认只监听本机。关掉 API Key 校验后本机任何程序都能白用你的额度； 把监听地址改成 0.0.0.0 后，同一网络下的任意设备都能直接调用，务必保持校验开启。',
  riskDataTitle: '数据风险',
  /** title 是加粗的「数据风险」（插槽） */
  riskData:
    '{title}：客户端发出的全部内容（源码、配置、密钥等敏感信息）都会原样转发给上游， 请求元信息（模型、账号、token 数、内容类型）会留在本地日志里。',
  riskConfigTitle: '配置风险',
  /** title 是加粗的「配置风险」（插槽） */
  riskConfig:
    '{title}：一键接入会改写客户端的本地配置文件。本应用会先完整备份、支持一键还原， 但仍建议你自己也留一份。',

  // ---- 状态与开关 ----
  proxyTitle: '本地反代',
  statusRunning: '运行中',
  statusStopped: '未启动',
  proxyDesc:
    '把账号池转成 OpenAI / Anthropic / Gemini 兼容的模型接口，自动选号与失败换号、托管联网搜索，流式、工具调用、图片与推理完整转换，Claude Code、Codex、Cursor 等客户端可一键接入。',
  stopProxy: '关闭反代',
  startProxy: '启动反代',
  proxyUrl: '本地反代 URL',
  lanAccessible: '局域网可访问',
  apiEndpoints: 'API 端点',
  editAddress: '修改地址',
  anthropicUrl: 'Anthropic 客户端 URL：',
  openAiUrl: 'OpenAI 客户端 URL：',
  addressCopied: '地址已复制',
  /** count 是自定义 Key 的个数 */
  extraKeys: '另有 {count} 个自定义 Key',
  regenerate: '重新生成',
  manageKeys: '管理 Key',
  copyFullKeyTip: '点击复制完整 API Key',
  keyNotSet: '未设置，点右上角「重新生成」生成一个',

  // ---- 监听地址与端口 ----
  portRequired: '请填写端口',
  savedRestarted: '已保存，服务已按新地址重启',
  listenAddress: '监听地址',
  listenLocalOnly: '只有本机能连（推荐）',
  listenLan: '同一局域网的设备也能连',
  port: '端口',
  lanNoKeyWarn: '局域网可访问但没开 API Key 校验，同网络的任何设备都能直接用你的额度',
  portChangedWarn: '改端口后，已一键写入的客户端里还是旧地址，需要对它们重新写入',

  // ---- API Key ----
  generateFailed: '生成失败',
  keyRegenerated: 'API Key 已重新生成',
  regenerateConfirmTitle: '重新生成 API Key？',
  /** clients 是已写入过的客户端名，用 listSeparator 连起来 */
  regenerateConfirmApplied: '旧 Key 会立即失效。{clients} 里写的是旧 Key，生成后需要对它们重新「一键写入」。',
  regenerateConfirmContent: '旧 Key 会立即失效，用它连接的客户端需要换成新 Key。',

  // ---- 启动前的风险确认 ----
  startRiskAccount: '属于非官方用法，异常流量可能触发风控，账号有被限流甚至封禁的可能。',
  startRiskCredits: '调用消耗的是你自己账号的积分，agent 自动多轮调用时消耗很快。',
  startRiskData: '客户端发出的内容（源码、密钥等）会原样转发给上游，请保持 API Key 校验开启。',
  startConfirm: '我已知晓，确认启用',

  // ---- 参数 ----
  paramsTitle: '参数',
  accountSource: '账号来源',
  sourceAccount: '账户',
  sourceApiKeyHint: '从「API Key」里取 Kiro API Key（ksk_）发请求',
  sourceAccountHint: '从「账号管理」里取账号发请求',
  accountMode: '使用策略',
  modeRoundRobin: '轮询',
  modeGroup: '指定分组',
  modeSelectedAccounts: '指定账号',
  modeSelectedKeys: '指定API Key',
  /** noun 见 nounAccount / nounApiKey */
  selectGroupsPlaceholder: '选择{noun}分组',
  /** noun 见 nounAccount / nounApiKey */
  noGroups: '还没有{noun}分组',
  /** nouns 见 nounAccounts / nounApiKeys */
  selectMembersPlaceholder: '选择一个或多个{nouns}',
  /** count 是参与轮询的账号数 */
  scopeHintAccount: '当前参与轮询 {count} 个账号，请求依次分给它们；封禁与凭证失效的账号会自动跳过',
  /** count 是参与轮询的 API Key 数 */
  scopeHintApiKey: '当前参与轮询 {count} 个API Key，请求依次分给它们；额度用尽的 Key 会排到最后',
  /** name 是分组名，count 是分组里的成员数 */
  groupOptionLabel: '{name}（{count}）',
  model: '模型',
  /** model 是当前选中、但新拉取的列表里没有的模型 ID */
  modelUnavailable: '{model}（当前账号不可用）',
  modelPlaceholder: '选择模型与推理档位',
  refreshModelsTip: '用当前选中的账号重新拉取模型列表',
  refreshModels: '刷新模型',
  /** source 是 modelSourceFrom 或 modelSourceNone（插槽） */
  modelListHint:
    '模型列表：{source}。客户端点名的模型在列表里就直接用； claude-sonnet-4-5-20250929 这类带日期或短横的写法会自动对上；认不出来的回落到上面选的模型',
  /** count 是模型数，owner 是可点击复制的来源账号（插槽），at 是拉取时间 */
  modelSourceFrom: '{count} 个，来自 {owner} · {at}',
  modelSourceNone: '还没有从账号拉取过，暂用内置的常用模型',
  copyFullEmailTip: '点击复制完整邮箱',
  emailCopied: '邮箱已复制',
  /** effort 是 effortOptions 或 effortNone */
  effortHint:
    '推理档位：{effort}。客户端自己点名档位时以客户端为准（Codex 的 /model、Claude Code 的 thinking 预算）， 模型不支持该档位时就近取值',
  /** options 是用「 / 」连起来的档位，default 是上游默认档位或 effortUnlabeled */
  effortOptions: '该模型可选 {options}，悬停模型在右侧选择；只选模型即用上游默认（{default}）',
  effortUnlabeled: '未标注',
  effortNone: '该模型没有可调的推理档位',
  upstreamEndpoint: '上游端点',
  endpointAuto: '自动',
  endpointHint: '推荐自动 = 先 Amazon Q，失败再试 CodeWhisperer（与 Kiro IDE 一致）',
  autoRetry: '自动重试',
  /** noun 见 nounAccount / nounApiKey，nouns 见 nounAccounts / nounApiKeys */
  retryTip:
    '开：失败后先在同一个{noun}上按间隔重试，仍失败就静默换下一个{noun}继续重试，直到都试过。关：失败直接报给客户端，不重发。额度耗尽、被封、凭证失效的{noun}不管开关都会直接跳过。',
  retryLabel: '失败自动重试',
  sessionAffinity: '会话粘连',
  /** noun 见 nounAccount / nounApiKey */
  sessionAffinityLabel: '同一段对话固定用同一个{noun}',
  /** noun 见 nounAccount / nounApiKey */
  sessionAffinityHint:
    '上游的提示缓存按{noun}隔离，重复的前缀约按一成计费。开启后同一段对话一小时内优先用上次成功的{noun}，新对话分给当前对话最少的{noun}；这个{noun}用不了时自动换一个。',
  logSession: '会话',
  sessionSourceClient: '客户端会话标识',
  sessionSourceHeader: '请求头会话标识',
  sessionSourceFingerprint: '按对话内容识别',
  stickyHit: '沿用上次的号',
  stickyNew: '新会话',
  stickyRebound: '原来的号用不了，已换号',
  stickyOff: '未开启会话粘连',
  /** 后面接次数输入框与 retryTimes；noun 见 nounAccount / nounApiKey */
  retryPerMember: '每个{noun}重试',
  /** 重试次数输入框后面的单位 */
  retryTimes: '次',
  retryInterval: '间隔',
  /** detail 是 retryHintOn 或 retryHintOff */
  retryHint: '{detail}。已经开始输出就不会重发，避免出现两段拼接的回复',
  /** count 是每个账号 / Key 的重试次数；noun 见 nounAccount / nounApiKey */
  retryHintOn: '失败后在同一个{noun}上重试 {count} 次，仍失败就换下一个{noun}再重试 {count} 次，直到都试过',
  /** noun 见 nounAccount / nounApiKey，nouns 见 nounAccounts / nounApiKeys */
  retryHintOff: '失败直接报给客户端；额度耗尽、被封的{noun}仍会跳到下一个',
  keepAlive: '连接保持',
  /** 秒数输入框前面的文字 */
  keepAliveBefore: '上游连接空闲',
  /** 秒数输入框后面的文字 */
  keepAliveAfter: '秒后断开',
  /** seconds 是默认秒数 */
  keepAliveHint:
    '两次请求间隔在这个时间内会复用已有连接，省掉重新握手（实测约 0.6 秒）。网络库默认只保持 4 秒， agent 两轮之间通常更久；服务端要求更短时以服务端为准。留空按默认 {seconds} 秒',
  heartbeat: '心跳保活',
  heartbeatTip:
    '流式回复开始后，如果长时间没有新内容（写大文件、模型在思考、托管搜索），就补一条不带内容的保活消息，避免客户端当成断线。Anthropic 协议用官方 ping 事件，其余协议用 SSE 注释，客户端都会忽略。',
  heartbeatLabel: '流式心跳',
  /** 秒数输入框前面的文字 */
  heartbeatBefore: '静默超过',
  /** 秒数输入框后面的文字 */
  heartbeatAfter: '秒发一次',
  /** detail 是 heartbeatHintOn 或 heartbeatHintOff */
  heartbeatHint: '{detail}。回复开始前不发：那时发了就只能回 200，限流、鉴权失败的真实状态码就传不出去了',
  /** seconds 是当前间隔，default 是默认间隔 */
  heartbeatHintOn: '回复开始后静默超过 {seconds} 秒就发一次保活，留空按默认 {default} 秒',
  heartbeatHintOff: '关闭后长时间无输出时不发保活，带空闲超时的客户端可能会断开重连',
  tools: '工具',
  /** 开关悬停提示里加粗的前缀 */
  whenOn: '开启时：',
  /** 开关悬停提示里加粗的前缀 */
  whenOff: '关闭时：',
  /** label 是加粗的 whenOn（插槽） */
  toolExecOn:
    '{label}给模型挂上联网搜索，模型要搜时由反代调用 Kiro 自带的搜索并把结果交回（Codex 等客户端联网靠它）',
  /** label 是加粗的 whenOff（插槽） */
  toolExecOff: '{label}反代不注入也不代执行任何工具，全部交给客户端',
  toolExecLabel: '工具执行模式',
  /** label 是加粗的 whenOn（插槽） */
  disableToolsOn: '{label}去掉请求里的全部工具，历史里的工具调用也改写成文字，模型只能纯文本作答，适合纯聊天',
  /** label 是加粗的 whenOff（插槽） */
  disableToolsOff: '{label}客户端声明的工具原样交给模型',
  disableToolsLabel: '禁用工具调用',
  toolsDisabledWarn: '已禁用工具：Claude Code、Codex 这类 agent 将无法读写文件或执行命令',
  logs: '日志',
  logRequestsTip:
    '关掉后请求照常处理、统计照常累计，但不再进下面的请求日志，也不写逐条请求的应用日志（失败告警仍会写）',
  logRequestsLabel: '记录日志',
  logStreamTip:
    '每个请求结束后往应用日志写一行流式摘要：文本块、推理块、工具调用、托管搜索各多少，首字耗时与请求体大小。排查问题时再开',
  logStreamLabel: '流式日志',
  payload: '载荷 (KB)',
  payloadHint:
    '发往 Kiro 的请求体上限，默认 153600（150MB）。超了先截断最旧的超长历史消息（通常是大段工具输出）， 还不够再丢最旧的历史；系统提示和最近 4 条始终保留。遇到上游因请求体过大报 400 时调小，900 是稳定值',
  other: '其它',
  autoStart: '应用启动时自动启动反代',
  requireApiKey: '强制校验 API Key',
  requireApiKeyWarn: '关掉校验等于本机任何程序都能白用你的账号额度',

  // ---- 客户端接入：卡片 ----
  clientsTitle: '一键接入桌面 agent',
  groupCli: '命令行 Agent',
  groupCliHint: '终端运行',
  groupDesktop: '桌面应用',
  groupDesktopHint: '可视化图形界面客户端',
  notInstalled: '未安装',
  connected: '已接入',
  notConfigured: '未配置',
  /** vendor 是厂商名，如 Anthropic */
  vendor: '提供商：{vendor}',
  /** url 是 OpenAI 兼容地址（插槽，等宽显示） */
  clientsHint:
    '点卡片查看配置文件位置与写入 / 还原操作。其它 OpenAI 兼容客户端（Cherry Studio、Cline、Continue 等） 手动填上面的 {url} 与 API Key 即可。',

  // ---- 客户端详情弹窗 ----
  pointedHere: '已指向本反代',
  /** link 是 clickToSet 链接（插槽） */
  installedPickHint: '如您已安装，请{link}',
  clickToSet: '点击此处设置',
  installLocation: '安装位置',
  customPathTag: '手动指定',
  reselect: '重新选择',
  change: '更改',
  restoreAutoDetect: '恢复自动检测',
  launchCommand: '启动命令',
  configFiles: '配置文件',
  recheck: '重新检测',
  oneClickApply: '一键写入',
  restore: '还原',
  /** 命令行客户端的启动按钮 */
  openInTerminal: '打开终端运行',
  /** 图形界面客户端正在运行时的启动按钮 */
  restartApp: '重启',
  /** 图形界面客户端没在运行时的启动按钮 */
  openApp: '打开',
  generateKeyFirst: '请先生成 API Key，客户端要靠它连上反代',
  /** name 是客户端名 */
  clientLaunched: '{name} 已启动',
  launchFailed: '启动失败',
  setFailed: '设置失败',
  /** name 是客户端名 */
  installPathSet: '已设置 {name} 的安装位置',
  /** name 是客户端名 */
  installDetected: '已检测到 {name}',
  /** name 是客户端名 */
  installStillMissing: '仍未检测到 {name}，装在其它位置可手动设置',
  autoDetectRestored: '已恢复自动检测',
  revealFailed: '打开目录失败',

  // ---- 写入 / 还原弹窗 ----
  // 以下 name 都是客户端名
  promptTitleApplyConfirm: '写入 {name} 配置',
  promptTitleRestoreConfirm: '还原 {name} 配置',
  promptTitleApplyRunning: '正在写入 {name} 配置',
  promptTitleRestoreRunning: '正在还原 {name} 配置',
  promptTitleApplyFailed: '{name} 配置写入失败',
  promptTitleRestoreFailed: '{name} 配置还原失败',
  promptTitleApplyDone: '{name} 配置写入完成',
  promptTitleRestoreDone: '{name} 配置还原完成',
  resultApplied: '{name} 配置已写入',
  resultRestored: '{name} 配置已还原',
  confirmRestore: '把 {name} 的配置恢复成写入前的样子，本应用写入的内容将被撤销。',
  confirmRestoreCodexApp: '桌面版如果开着，会先让它退出，还原完可以在最后一步启回来。',
  confirmRestoreCursor: '还原会移除本应用写入的供应商并恢复 HTTP/2 设置，保留 Cursor++ 和其他供应商。',
  confirmApply: '修改 {name} 的本地配置文件，原文会完整备份，随时可以还原。',
  confirmApplyCodexAppProvider:
    '桌面版只认全局默认 provider，所以会改 ~/.codex/config.toml 的 model / model_provider，不带 --profile 的 codex 命令也会跟着走反代。',
  confirmApplyCodexAppQuit: '它运行时会自己回写这个文件，所以会先让它退出。',
  confirmApplyCursor: '首次接入会离线安装内置的 Cursor++ 并修改 Cursor 程序文件，无需 npx。写入配置时会关闭 Cursor 的 HTTP/2。',
  restartHintCursor: '请完全退出并重新打开 Cursor，然后在模型选择器中选择已接入的模型。',
  confirmApplyClaudeApp: '打开 Claude 桌面版的 3P 模式，推理端点从 api.anthropic.com 换成本地反代。',
  confirmApplyVscodeEndpoints:
    '在 chatLanguageModels.json 里加一组「Kiro Manager Lite」自定义端点，你已有的其它分组原样保留。',
  /** 「管理语言模型」是 VS Code 里的菜单名 */
  confirmApplyVscodeKey: 'API Key 一并写好，不用再去「管理语言模型」里手动填。',
  confirmApplyDeepseekAppProfile: '桌面版读的是它自己的 desktop profile，和命令行版不共享，需要单独写一次。',
  confirmApplyDeepseekAppModel: '同时把默认模型指到 Kiro，否则它仍走内置路由、发消息会报缺少 API Key。',
  confirmApplyDeepseekAppReload: '这份文件桌面版会热重载，通常不用重启。',
  confirmApplyQoderProviders:
    '在 settings.json 里加入一组「Kiro Manager Lite」自定义提供方（带 API Key），插件开关和你自己加的提供方原样保留。',
  confirmApplyQoderVisible: 'Qoder 只在登录且账号允许自定义模型时才会显示它们。',
  confirmApplyKimi:
    '在 config.toml 里加入「kiro-manager-lite」供应商（带 API Key）和各模型的档位配置，Kimi 自己的供应商和默认模型原样保留。',
  confirmApplyZcode:
    '在 provider_config.json 里加入「Kiro Manager Lite」自定义供应商（带 API Key）和各模型的档位配置，你自己加的供应商原样保留。',
  confirmApplyWorkbuddy: '在 models.json 里加入 Kiro 模型（带 API Key），你在设置页加的自定义模型原样保留。',
  stepConfirm: '确认改动',
  stepApply: '写入配置',
  stepRestore: '还原配置',
  filesToModify: '将要修改的文件：{name}',
  startApply: '开始写入',
  startRestore: '开始还原',
  writingConfig: '正在写入配置文件…',
  copyLog: '复制日志',
  runInTerminal: '终端执行：',
  later: '稍后自己来',
  // 写入成功后的启动按钮，name 是客户端名
  openNowTerminal: '立即打开终端运行 {name}',
  openNowRestart: '立即重启 {name}',
  openNowOpen: '立即打开 {name}',
  gotIt: '我知道了',
  // 以下是「复制日志」复制出去的失败报告
  copyLogTitleApply: '[{name}] 配置写入失败',
  copyLogTitleRestore: '[{name}] 配置还原失败',
  copyLogTime: '时间：{time}',
  /** platform 是浏览器 UA */
  copyLogPlatform: '平台：{platform}',
  copyLogError: '错误：{error}',
  copyLogDetails: '--- 详细日志 ---',
  logCopied: '日志已复制',
  // 写入 / 还原成功后的「重启才生效」提示
  restartHintClaudeCode: '退出当前会话后重新运行 claude 即可生效。',
  restartHintCodex: '退出当前 codex 会话后重新启动即可生效。',
  restartHintFullQuit: '配置只在启动时读取，需要完全退出后重新打开。',
  restartHintClaudeApp: '3P 配置只在启动时读取，需要完全退出后重新打开。',
  restartHintKiroIde: '重启 Kiro IDE 后，模型名称会带有 Kiro 前缀。登录和用量仍由 Kiro 提供。请保持本地反代运行，切换或还原后重启 IDE。',
  restartHintVscode: '在 Chat 的模型选择器里选带 Kiro 前缀的模型即可；没出现就重启一下 VS Code。',
  restartHintDeepseek: '退出正在运行的 dsh web 后用下面这条命令重新启动即可生效，或直接点下方按钮打开终端运行。',
  restartHintDeepseekApp: '桌面版会自动热重载这份配置，一般无需重启；没生效再用下面的按钮重启。',
  restartHintWorkbuddy: 'WorkBuddy 会自动重新加载，在模型选择器里选带 Kiro 前缀的模型即可；没出现就重启一下。',
  restartHintQoder: '重启 Qoder CN 后，在模型选择器里选带 Kiro 前缀的模型即可；需要已登录且账号允许使用自定义模型。',
  restartHintZcode:
    'ZCode 会自动重新加载，在模型选择器的「Kiro Manager Lite」供应商下选模型即可；没出现就重启一下。',
  restartHintKimi: '配置只在启动时读取，重启 Kimi Code 后在模型选择器里选带 Kiro 前缀的模型即可。',

  // ---- 请求日志 ----
  logTitle: '请求日志',
  /** count 是日志条数 */
  logCount: '（{count} 条，实时更新）',
  clearLogs: '清空日志',
  resetStats: '清零统计',
  statRequests: '请求',
  successRate: '成功率',
  tokensUsed: '消耗 Tokens',
  creditsUsed: '消耗积分',
  noRequests: '还没有请求。启动反代并在客户端里发一条消息就能看到这里的记录。',
  stateQueued: '排队',
  stateStreaming: '输出中',
  time: '时间',
  protocol: '协议',
  account: '账号',
  colInputTokens: '输入 Tokens',
  colOutputTokens: '输出 Tokens',
  colCacheRead: '缓存读取',
  colCacheWrite: '缓存写入',
  cacheHitRate: '缓存命中率',
  cacheEstimatedHint:
    'Kiro 目前不返回缓存用量，这里是本地估算：同一账号、同一模型 5 分钟内再次发来的相同提示前缀算缓存读取，其余算写入，不足 1024 token 的不计。用来看会话粘连与只追加的历史省下了多少，不是 Kiro 的计费数。Kiro 若返回了真实值则用真实值。',
  cacheSourceUpstream: 'Kiro 返回',
  cacheSourceEstimated: '本地估算',
  duration: '耗时',
  credits: '积分',
  typeText: '文本',
  typeImage: '图片',
  typeToolResult: '工具结果',
  typeThinking: '推理',
  typeToolUse: '工具调用',
  typeWebSearch: '联网搜索',
  /**
   * 1 万以上的 token 数。n 是以万为单位的数（1 位小数）；
   * short 是按当前语言的紧凑写法（如 15K、12.3M），不用万作单位的语言改用它
   */
  compactTenThousand: '{n}万',
  /** 1 亿以上的 token 数。n 是以亿为单位的数（2 位小数）；short 同上 */
  compactHundredMillion: '{n}亿',
  /** 日志表耗时列里的首字耗时，ms 是毫秒数 */
  firstTokenInline: '（首字 {ms}ms）',
  // 首字耗时拆成的三段，ms 是毫秒数
  segmentPrepare: '准备账号 {ms}ms',
  segmentUpstream: '上游接收 {ms}ms',
  segmentModel: '模型出字 {ms}ms',
  // 流详情里的各项，count 是块数 / 次数
  streamText: '文本块 {count}',
  streamThinking: '推理块 {count}',
  streamToolCalls: '工具调用 {count}',
  streamSearchCalls: '托管搜索 {count}',
  /** size 是带单位的大小，如 12KB */
  streamRequestBody: '请求体 {size}',

  // ---- 按账号消耗 ----
  usageByAccount: '按账号消耗',
  /** count 是请求数 */
  usageRequests: '{count} 次请求',
  /** count 是失败次数 */
  usageFailed: '{count} 次失败',
  /** credits 是已格式化的积分 */
  usageCredits: '{credits} 积分',

  // ---- 单条日志详情 ----
  logDetailTitle: '请求详情',
  colClient: '客户端',
  clientUnknown: '未识别',
  clientUnknownHint: '手动配置的客户端，或在本版本之前一键写入的客户端，用的是不带客户端后缀的 Key，认不出是谁。对它重新「一键写入」一次即可。',
  logSectionOverview: '概览',
  logSectionRequest: '请求与模型',
  logSectionTiming: '耗时',
  logSectionUsage: '用量',
  logSectionSession: '会话与 Key',
  logUpstreamUrl: '上游地址',
  cacheSourceLabel: '缓存数据来源',
  path: '路径',
  clientModel: '客户端模型',
  actualModel: '实际模型',
  upstreamDefaultEffort: '上游默认档位',
  attempts: '尝试次数',
  firstToken: '首字',
  inputType: '输入类型',
  outputType: '输出类型',
  upstreamModel: '上游回报模型',
  autoRoutedModel: '（auto 实际路由到的模型）',
  upstreamOnlyAuto: '上游只回报了 auto，没有给出具体模型',
  upstreamNoModel: '上游没有回报具体模型',
  streamDetail: '流详情',
  usedKey: '使用 Key',
  noKey: '未带 Key（未开启强制校验时允许）',
  retryProcess: '重试过程'
}

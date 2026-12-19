// 简体中文（源语言） · proxy：本地反代：proxyServer / proxyUpstream / proxyClients / proxyClientInstall / proxyKeys / proxyConvert 等
export default {
  // ---- proxyServer.ts：回给第三方客户端与界面的错误 ----
  requestBodyTooLarge: '请求体过大',
  noAvailableAccount: '没有可用账号',
  /** 请求日志里客户端没带 model 时显示 */
  modelUnspecified: '(未指定)',
  apiKeyInvalid: 'API Key 不正确',
  /** name 是查询参数名，如 q */
  missingQueryParam: '缺少查询参数 {name}',
  /** name 是字段名，如 text_query */
  missingField: '缺少 {name}',
  onlyPost: '只接受 POST',
  onlyGet: '只接受 GET',
  bodyNotJson: '请求体不是 JSON',
  bodyInvalidJson: '请求体不是合法 JSON',
  /** error 是失败原因 */
  kiroWebSearchFailed: 'Kiro 联网搜索失败：{error}',
  adminApiKeyRequired: '管理 API 需要有效的 API Key',
  /** path 是请求路径 */
  unsupportedAdminRoute: '不支持的管理接口：{path}',
  /** path 是请求路径 */
  unsupportedPath: '不支持的路径：{path}',
  /** field 是字段名：contents / messages */
  fieldEmpty: '{field} 不能为空',
  proxyNotRunning: '本地反代还没启动，先打开上面的开关',
  invalidPath: '路径不合法',
  /** seconds 是超时秒数 */
  requestTimeout: '请求超时（{seconds} 秒）',
  /** port 是端口号 */
  portInUse: '端口 {port} 已被占用，换一个端口再试',

  // ---- proxyUpstream.ts：选号、拉模型、上游调用 ----
  // 「指定分组」「指定账号」「指定API Key」是本地反代页「使用策略」里的选项名
  poolPickAccountGroup: '请先在「指定分组」里选择账号分组',
  poolPickKeyGroup: '请先在「指定分组」里选择API Key分组',
  poolPickAccounts: '请先在「指定账号」里选择账号',
  poolPickKeys: '请先在「指定API Key」里选择API Key',
  poolGroupNoAccount: '所选分组里没有可用的账号',
  poolGroupNoKey: '所选分组里没有可用的API Key',
  poolSelectedAccountMissing: '指定的账号不存在或已被删除',
  poolSelectedKeyMissing: '指定的API Key不存在或已被删除',
  poolNoAccount: '没有可用账号，请先添加账号',
  poolNoKey: '没有可用API Key，请先添加API Key',
  modelListEmpty: '上游返回了空的模型列表',
  /** error 是最后一次失败的原因 */
  fetchModelsFailed: '拉取模型列表失败：{error}',
  noAvailableEndpoint: '没有可用端点',
  clientDisconnected: '客户端已断开',
  /** 接在「HTTP 状态码: 」后面，上游没返回响应体时显示 */
  noResponseBody: '没有响应体',
  upstreamEmptyResponse: '上游返回了空响应，账号可能没有该模型的权限或额度已用尽',
  /** error 是刷新失败的原因 */
  refreshCredentialsFailed: '刷新凭证失败：{error}',
  // 以下是请求日志详情里的重试记录；email 是账号邮箱或 Key 名称，reason 是简短的错误信息
  retryRefreshFailed: '{email}：刷新凭证失败，换下一个账号',
  retryNextMember: '{email}：{reason}，换下一个账号',
  /** round 是第几次重试，total 是每个账号最多重试几次 */
  retryRound: '{email}：{reason}，第 {round}/{total} 次重试',
  /** count 是重试次数 */
  retryExhausted: '{email}：重试 {count} 次仍失败，换下一个账号',

  // ---- proxyKeys.ts：多 API Key ----
  /** 默认 Key 没起名时显示的名字 */
  defaultKeyName: '默认',
  /** 自定义 Key 被设为默认后，原默认 Key 转成自定义 Key 时的名字 */
  demotedKeyName: '原默认 Key',
  defaultKeyCannotDisable: '当前使用的 Key 不能停用，可以先使用别的 Key',
  keyNotFound: '这个 Key 不存在，可能已被删除',
  defaultKeyCannotDelete: '默认 Key 不能删除，可以重新生成',
  disabledKeyCannotBeDefault: '已停用的 Key 不能设为默认，请先启用',
  apiKeyNotConfigured: '本地反代要求 API Key，但还没设置，请在「本地反代」页面生成一个',
  /** name 是 Key 的名称 */
  keyDisabled: 'API Key「{name}」已停用',
  /** name 是 Key 的名称，used 是已用积分，limit 是积分上限 */
  keyQuotaExhausted: 'API Key「{name}」额度已用完（{used} / {limit}）',

  // ---- localPorts.ts：释放本地端口 ----
  /** port 是端口号 */
  portNotOccupied: '端口 {port} 没有其它进程占用',
  /** pids 是用 listSeparator 连起来的 PID 列表 */
  portReleased: '端口 {port} 已释放（原进程 PID {pids}）',
  /** pids 是用 listSeparator 连起来的 PID 列表 */
  portStillOccupied: '端口 {port} 仍被 PID {pids} 占用，可能需要手动关闭该程序',
  /** 列举多个 PID 时的分隔符 */
  listSeparator: '、',

  // ---- proxyLogStore.ts ----
  requestUnfinishedOnExit: '应用退出时请求尚未完成',

  // ---- proxyClientInstall.ts：安装检测与手动指定位置 ----
  /** 命令行客户端在提示里的叫法，binary 是命令名；拼进 appNotFound 的 {name} */
  installLabelCommand: '{binary} 命令',
  /** 选择文件对话框标题，binary 是命令名 */
  pickExecutableTitle: '选择 {binary} 可执行文件',
  /** 选择文件对话框的文件类型筛选名 */
  executableFilter: '可执行文件',
  /** 选择文件对话框标题，name 是 .app 名 */
  pickAppTitle: '选择 {name}',
  /** 选择文件对话框的文件类型筛选名 */
  appFilter: '应用程序',
  /** 选择目录对话框标题，exe 是主程序文件名 */
  pickInstallDirTitle: '选择 {exe} 所在的安装目录',
  pickedPathMissing: '选择的位置不存在',
  /** binary 是命令名 */
  binaryNotFoundInPicked: '没有在所选位置找到 {binary} 可执行文件',
  pickAppBundle: '请选择一个 .app 应用',
  /** name 是应用名，id 是所选应用的 bundle id */
  wrongAppPicked: '选择的不是 {name}（bundle id 为 {id}）',
  /** exe 是主程序文件名 */
  exeNotFoundInDir: '没有在所选目录里找到 {exe}',

  // ---- proxyClients.ts：一键写入、还原、代为启动 ----
  /** name 是应用名或 installLabelCommand */
  appNotFound: '没有找到 {name}',
  /** file 是配置文件路径 */
  invalidJsonFile: '{file} 不是合法的 JSON，请先手动检查',
  /** name 是应用名 */
  restartUnsupported: '代为重启目前只支持 macOS 和 Windows，请手动退出 {name} 后重新打开',
  restartUnsupportedDeepseek: '代为重启目前只支持 macOS 和 Windows，请手动退出后重新打开 DeepSeek Harness',
  restartUnsupportedClaude: '代为重启目前只支持 macOS 和 Windows，请手动完全退出后重新打开 Claude',
  restartUnsupportedCursor: '代为重启目前只支持 macOS 和 Windows，请手动完全退出 Cursor 后重新打开',
  /** name 是应用名 */
  quitFailed: '{name} 没能自动退出，请手动退出后再打开',
  /** Windows 上缩到托盘退不掉时，name 是应用名 */
  quitFailedTray: '{name} 没能自动退出，请手动完全退出（含托盘图标）后再打开',
  /** name 是应用名 */
  quitFailedUnsaved: '{name} 没能自动退出（可能有未保存的文件在等你确认），请手动退出后再打开',
  /** name 是应用或命令名，error 是系统给的原因 */
  launchFailed: '无法启动 {name}：{error}',
  /** file 是 WorkBuddy 的 models.json 路径 */
  workbuddyInvalidJson: '{file} 不是标准 JSON，为了不覆盖你的自定义模型已停止写入，请先检查这个文件',
  /** file 是 WorkBuddy 的 models.json 路径 */
  workbuddyUnknownFormat: '{file} 的格式不认识（应为数组或 { models: [...] }）',
  /** file 是 VS Code 的 chatLanguageModels.json 路径 */
  vscodeInvalidJson:
    '{file} 不是标准 JSON（可能手动加了注释或尾逗号），为了不覆盖你的配置已停止写入，请先检查这个文件',
  /** file 是 VS Code 的 chatLanguageModels.json 路径 */
  vscodeNotArray: '{file} 应该是一个数组',
  cursorInstalling: '正在离线安装内置的 Cursor++…',
  cursorInstallFailed: 'Cursor++ 离线安装失败，请检查 Cursor 安装路径和写入权限。',
  cursorApplyDone: '已写入 Cursor++ 供应商配置。',
  cursorRestoreDone: '已还原 Cursor++ 连接设置。',
  codexAppQuitFailed: 'Codex 桌面版没能自动退出，请手动完全退出（Cmd+Q）后重试',
  codexAppNotFound: '没有找到 ChatGPT.app（Codex 桌面版），请确认它安装在「应用程序」里',
  codexAppLaunchUnsupported: '代为启动目前只支持 macOS，请手动完全退出后重新打开 Codex 桌面版',
  /** host / port 是系统代理的地址与端口 */
  systemProxyLoopback:
    '系统代理（{host}:{port}）把本机请求转发到了远端，客户端会连不上反代。请在代理工具的规则里把 127.0.0.1/8 设为 DIRECT（直连）后重试。',
  /** command 是启动命令 */
  runInTerminalManually: '请手动在终端运行：{command}',
  launchNotSupported: '这个客户端不支持代为启动',
  // 以下是客户端卡片上「没装」时的安装指引
  /** binary 是命令名，command 是安装命令 */
  installHintCli: '没有找到 {binary} 命令。安装：{command}。',
  /** name 是应用名 */
  installHintApp: '没有找到 {name}，可点击上方链接快捷安装。',
  installHintClaudeApp: '没有找到 Claude 桌面版，可点击上方链接快捷安装。',
  installHintCodexApp: '没有找到 Codex 桌面版（ChatGPT），可点击上方链接快捷安装。',
  installHintDeepseek: '没有找到 dsh。安装：npm i -g @deepseek-ai/dsh，或先跑一次 npx @deepseek-ai/dsh web。',
  installHintDeepseekApp: '没有找到 DeepSeek Harness 桌面版，可点击上方链接快捷安装。',
  deepseekAppNotLaunched: '请先把 DeepSeek Harness 桌面版打开一次，让它生成 profile 目录',
  /** target 是客户端 id */
  installNotDetected: '没有检测到 {target} 的安装',
  apiKeyRequiredForApply: '请先设置反代的 API Key，再写入客户端配置',
  noBackup: '没有备份，无法还原',
  clientBackupMoved: '客户端配置路径已更改。已保留原文件和备份，请切回原配置目录后再试。',
  /** provider 是 config.toml 里全局 model_provider 的值 */
  codexGlobalProvider: 'config.toml 里全局 model_provider = "{provider}"，不带 --profile 时会走它而不是本反代。'
}

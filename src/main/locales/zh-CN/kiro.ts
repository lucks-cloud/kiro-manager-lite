// 简体中文（源语言） · kiro：Kiro 相关能力：权限、对话、CLI 登录、进程控制、联网搜索、API Key、订阅、模型能力、网关统计等
export default {
  // ============ 通用 ============
  /** 把能力名、拒绝规则等并列项连起来的分隔符 */
  listSeparator: '、',
  /** 把几条失败原因连起来的分隔符 */
  errorSeparator: '；',
  unknownError: '未知错误',
  /** 测活被用户中止 */
  cancelled: '已取消',
  /** 接在「HTTP 状态码: 」后面，上游没返回响应体时显示 */
  noResponseBody: '没有响应体',

  // ============ 自动同意命令：settings.json 与 permissions.yaml（kiroPermissions.ts） ============
  permissionsTrustedLabel: 'Kiro IDE 设置：kiroAgent.trustedCommands',
  /** count 是 kiroAgent.commandDenylist 里的条目数 */
  permissionsDenylistNote: '命令拒绝名单里还有 {count} 项，它的优先级高于放行',
  permissionsIdeNotFound: '未检测到 Kiro IDE 的用户数据目录，跳过该项',
  /** file 是 settings.json 的路径 */
  permissionsSettingsVerifyFailed: 'Kiro 设置写入后校验失败：{file}',
  permissionsJsonActive:
    '当前生效的是 permissions.json；YAML 一旦创建会覆盖它的优先级，请先手动把规则迁移到 permissions.yaml',
  permissionsYamlNoRules: 'permissions.yaml 缺少 rules 顶层键，格式无法识别，已跳过自动修改',
  permissionsYamlLabel: 'Kiro Agent 权限规则：permissions.yaml',
  /** caps 是用 listSeparator 连起来的能力名（shell、fs_read 等） */
  permissionsYamlDenyNote: '同一份配置里存在 {caps} 的 deny 规则，它的优先级高于放行',
  /** count 是拒绝规则条数，items 是用 listSeparator 连起来的前几条（超过 3 条时末尾带…） */
  permissionsDenylistReason: 'kiroAgent.commandDenylist 中有 {count} 项拒绝规则（{items}）',
  /** caps 是用 listSeparator 连起来的能力名 */
  permissionsYamlDenyReason: 'permissions.yaml 中存在 {caps} 的 deny 规则',
  permissionsNothingWritable: '没有可写入的 Kiro 配置',
  /** error 是失败原因 */
  permissionsWriteSettingsFailed: '写入 Kiro 设置失败：{error}',
  /** error 是失败原因 */
  permissionsWriteYamlFailed: '写入 permissions.yaml 失败：{error}',
  permissionsWriteNothing: '未能写入任何 Kiro 配置',

  // ============ 对话测活与模型列表（kiroChat.ts） ============
  chatAllArnRejected: '所有 profileArn 候选都被拒',
  /** body 是截取后的响应体原文 */
  rawBodyTruncated: '{body}…（已截断）',
  /** count 是思考内容的字数 */
  chatThinkingOnly: '只返回了 {count} 字思考内容，没有正文',
  chatEmptyResponse: '接口返回了空响应，账号可能没有该模型的调用权限',
  chatKeyEmptyResponse: '接口返回了空响应，Key 可能没有该模型的调用权限或额度已用尽',
  chatTestFailed: '对话测试失败',
  chatApiKeyInvalid: 'API Key 格式无效',

  // ============ 打开 / 关闭 / 重启 Kiro IDE（kiroProcess.ts） ============
  ideBroughtToFront: 'Kiro IDE 已切换到前台',
  ideStarted: 'Kiro IDE 已启动',
  ideExecutableNotFound: '没找到 Kiro IDE 可执行文件，请手动打开',
  ideNotRunning: 'Kiro IDE 当前没有在运行',
  ideClosed: 'Kiro IDE 已关闭',
  ideCloseFailed: '未能关闭 Kiro IDE，请手动退出',
  /** 重启时退出失败；凭证指切号时已写入的 Kiro IDE 凭证 */
  ideQuitFailed: '未能退出 Kiro IDE，请手动关闭后再打开，凭证已经写入磁盘',
  ideClosedButNotFound: '已关闭 Kiro IDE，但没找到可执行文件，请手动打开',
  ideRestarted: 'Kiro IDE 已重启',

  // ============ 写入 Kiro CLI 凭证（kiroCliAuth.ts） ============
  cliDbNotFound: '未找到 kiro-cli 数据库，请先安装并至少运行 / 登录过一次 kiro-cli',
  /** service 是钥匙串条目名，error 是 security 命令的报错 */
  cliKeychainWriteFailed: '写入钥匙串 {service} 失败：{error}',
  cliBinaryNotFound: '未找到 kiro-cli 可执行文件，跳过校验',
  cliWhoamiFailed: 'whoami 执行失败',
  /** provider 是账号的登录方式标识 */
  cliSocialProviderUnsupported: '社交登录只支持 Github / Google，收到：{provider}',
  cliClientRequired: 'IdC / BuilderId 账号需要 clientId 与 clientSecret 才能写入 kiro-cli',
  cliNoKeychain: '当前平台不写钥匙串，仅写入 data.sqlite3（kiro-cli 会从中读取）',
  /** type 是 kiro-cli whoami 返回的 accountType */
  cliRecognizedAs: 'kiro-cli 识别为：{type}',
  /** error 是 whoami 校验失败的原因 */
  cliVerifyFailed: '校验未通过：{error}',

  // ============ KIRO_API_KEY 环境变量（kiroCliEnv.ts） ============
  cliEnvKeyInvalid: 'API Key 格式不对，没有写入',
  cliEnvPathChanged: '终端配置目录已变更，旧目录的配置和记录已保留。请恢复原目录设置后再移除。',
  /** 写入位置的说明，与 macOS / Linux 上显示的文件路径并列 */
  cliEnvWindowsLocation: 'Windows 用户环境变量（PowerShell / cmd 通用）',

  // ============ 联网搜索（kiroWebSearch.ts） ============
  searchQueryEmpty: '搜索词为空',
  /** body 是响应原文（截取前 200 字） */
  mcpNotJson: 'MCP 返回的不是 JSON：{body}',
  mcpToolFailed: 'MCP 返回 web_search 执行失败',
  mcpEmptyContent: 'MCP 返回内容为空',
  /** body 是搜索结果原文（截取前 200 字） */
  mcpResultNotJson: 'MCP 返回的搜索结果不是合法 JSON：{body}',
  /** error 是上游给出的原因 */
  searchFailed: '搜索失败：{error}',

  // ============ 订阅（kiroSubscription.ts） ============
  subscriptionNoAccessToken: '账号缺少 AccessToken，无法查询订阅',
  /** status 是 HTTP 状态码 */
  portalHomeFailed: '打开门户首页失败：HTTP {status}',
  portalNoCsrf: '门户首页没有返回 CSRF token，凭证可能已失效',
  portalNoUserId: '门户首页没有下发 UserId，凭证可能已失效',
  subscriptionTypeMissing: '缺少订阅类型',
  subscriptionAlreadyActive: '该账号已有订阅，不能再生成新的订阅链接',
  subscriptionNoPaymentUrl: '接口没有返回支付链接',

  // ============ Kiro 版本能力检查（kiroCapability.ts） ============
  capabilityNoInstallDir: '未找到 Kiro 安装目录，跳过版本能力检查',
  capabilityNoExtension: '未找到 kiro-agent 扩展文件，跳过版本能力检查',
  capabilityNoOverride: '当前 Kiro 不读取 krsEndpoints / cpsEndpoints 端点覆盖',
  /** version 是 Kiro IDE 版本号 */
  capabilityNoOverrideVersion: '当前 Kiro {version} 不读取 krsEndpoints / cpsEndpoints 端点覆盖',

  // ============ 用账号凭证管理 API Key（kiroApiKey.ts） ============
  accountNoCredentials: '账号缺少凭证',
  controlPlaneFailed: '调用 Kiro 控制面失败',
  apiKeyNameRequired: '密钥名称不能为空',
  apiKeyNameTooLong: '密钥名称不能超过 64 个字符',
  apiKeyNoRawKey: '上游返回成功但没有可识别的完整 API Key，请稍后重试',
  apiKeyPrefixOnly: '上游只返回了 Key 前缀，没有完整明文，请稍后重试',
  apiKeyIdMissing: '缺少要删除的 keyId',

  // ============ API Key 网关与 IDE 端点（keyGateway.ts / kiroSettings.ts） ============
  /** 网关返回给 Kiro IDE 的 401 响应里的 message */
  gatewayNoApiKey: 'Key 网关：未配置 API Key',
  /** label 是 KRS 或 CPS，error 是系统给出的原因 */
  gatewayListenFailed: '{label} 监听失败：{error}',
  portsMustDiffer: 'KRS 与 CPS 端口不能相同',
  /** file 是 settings.json 的路径 */
  endpointVerifyFailed: 'Kiro 端点写入后校验失败，已恢复原配置：{file}',
  /** endpoints 是用 listSeparator 连起来的其它网关端点 */
  gatewayTakenOver: 'Kiro IDE 已被其它本地网关接管（{endpoints}）。请先关闭其它本地网关或同类工具。',
  /** port 是端口号 */
  gatewayPortInUse: '端口 {port} 已被其它程序或本地网关占用',
  /** 没读到 Kiro 版本号时，填进 gatewayUnsupported 的 {label} */
  gatewayCurrentKiro: '当前 Kiro 版本',
  /** label 是「Kiro 版本号」或 gatewayCurrentKiro */
  gatewayUnsupported: '检测到 {label}，当前版本不支持本地网关。请升级 Kiro 到 0.12.xxx 及以上版本后再使用。',

  // ============ 读取本地 Kiro IDE 凭证（kiroAuth.ts） ============
  localTokenMissing: '找不到 kiro-auth-token.json 或缺少 refreshToken，请先在 Kiro IDE 中登录',
  localRegistrationMissing: '找不到客户端注册文件，请确认已在 Kiro IDE 中完成登录'
}

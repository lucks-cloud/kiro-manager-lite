// 简体中文（源语言） · service：账号与 API Key 服务、IPC 处理、表格导出、机器码、数据备份、网络检测
export default {
  // ============ 通用 ============
  /** 把几个端口号等并列项连起来的分隔符 */
  listSeparator: '、',
  /** 把几条失败原因连起来的分隔符 */
  errorSeparator: '；',
  unknownError: '未知错误',

  // ============ API Key 与网关（keyService.ts） ============
  regionInvalid: 'Region 格式无效，仅支持小写字母、数字和连字符',
  regionRequired: 'Region 不能为空',
  apiKeyPrefixInvalid: 'API Key 必须以 ksk_ 开头',
  apiKeyFormatInvalid: 'API Key 格式不正确',
  /** name 是端口名 KRS 或 CPS */
  portInvalid: '{name} 端口必须是 1024–65535 的整数',
  portsMustDiffer: 'KRS 与 CPS 端口不能相同',
  endpointRepaired: '检测到 Kiro IDE 端点被改写，已自动恢复为本地网关',
  apiKeyExists: '该 API Key 已存在',
  apiKeyNotFound: '未找到该 API Key',
  groupNotFound: '未找到该分组',
  activeKeyCannotTrash: '当前接管中使用的 Key 不能放入回收站，请先选择其它 Key 或关闭接管',
  /** region 是新的区域代码，如 us-east-1 */
  activeKeyRegionChanged: '当前 Key 区域已改为 {region}，后续网关请求立即生效，请重新同步额度',
  /** region 是新的区域代码，如 us-east-1 */
  keyRegionChanged: '区域已改为 {region}，请重新同步该 Key 的额度',
  activeKeyCannotDelete: '该 Key 已被选为接管 Key，请先选择其它 Key 或关闭接管',
  gatewayNotEnabled: 'API Key 网关未开启，请开启网关后再切换',
  activeKeyUpdated: '接管 Key 已更新，下一次网关请求使用新 Key',
  apiKeyReplaced: 'API Key 已被删除或替换',
  /** ports 是用 listSeparator 连起来的端口号 */
  forcedPortsStillBusy: '已强制接管 Kiro IDE 端点，但 {ports} 端口仍被占用，请手动关闭对应程序',
  /** ports 是用 listSeparator 连起来的端口号 */
  forcedStoppedGateways: '已关闭其它本地网关（端口 {ports}）并强制接管 Kiro IDE 端点',
  forcedNoOtherGateway: '已强制接管 Kiro IDE 端点，未发现仍在运行的其它本地网关进程',
  addKeyBeforeEnable: '请先添加 API Key，再开启网关',
  selectKeyBeforeEnable: '请先选择一个 API Key，再开启网关',
  kiroIdeNotInstalled: '未找到 Kiro IDE 用户数据目录，请先安装并启动一次 Kiro IDE',
  selectedKeyReplaced: '所选 API Key 已被删除或替换，请重新选择',
  takeoverEnabled: 'API Key 接管已开启，请重启 Kiro IDE 使端点生效',
  /** 强制接管后开启：note 是上面三条 forced* 之一，opened 是 takeoverEnabled */
  forcedNoteWithEnabled: '{note}；{opened}',
  takeoverDisabled: 'API Key 接管已关闭，当前 Key 已清除；请重启 Kiro IDE 恢复官方服务',
  disableBeforePortChange: '请先关闭接管，再修改端口',
  gatewayConfigSaved: '网关配置已保存',
  /** error 是失败原因 */
  takeoverRestoreFailed: '上次的 API Key 接管恢复失败：{error}',

  // ============ 账号：校验、刷新、切号、写入 Kiro CLI（accountService.ts） ============
  refreshTokenMissing: '缺少 Refresh Token',
  idcClientRequired: 'IdC 账号需要同时提供 Client ID 与 Client Secret',
  oidcCredentialsMissing: '缺少 OIDC 刷新凭证（clientId / clientSecret）',
  accountNoCredentials: '账号缺少凭证',
  tokenRefreshFailed: 'Token 刷新失败',
  /** error 是上游给出的失败原因 */
  tokenRefreshFailedWithReason: 'Token 刷新失败：{error}',
  /** error 是上游给出的失败原因 */
  tokenExpiredRefreshFailed: 'Token 过期且刷新失败：{error}',
  syncSkipNotActive: '该账号不是 Kiro IDE 当前激活账号，已跳过磁盘同步',
  syncSkipNoToken: '本地未找到 kiro-auth-token.json（IDE 未登录），已跳过磁盘同步',
  /** error 是失败原因 */
  syncFailed: '磁盘同步失败：{error}',
  /** error 是刷新失败的原因 */
  switchRefreshFailed: '刷新 Token 失败，已中止切换以避免 Kiro IDE 被强制登出。原因：{error}',
  /** arn 是查到的 profileArn */
  enterpriseArnFound: '已获取企业账号的真实 profileArn：{arn}',
  usageNoResult: '用量接口没有返回可识别的结果',
  /** arn 是这次校验的 profileArn，不写 ARN 时为 arnOmitted */
  arnCandidateFailed: 'profileArn {arn} 校验失败，换下一个候选',
  /** arn 是写入的 profileArn，不写 ARN 时为 arnOmitted */
  arnDefaultWritten: '未能实测通过，按默认规则写入 profileArn：{arn}',
  /** 不写 profileArn 时在上面两条里的占位 */
  arnOmitted: '(不写)',
  /** count 是删掉的文件数 */
  staleRegistrationsPruned: '清理了 {count} 个陈旧的客户端注册文件',
  cliClientRequired: 'IdC / BuilderId 账号需要 clientId 与 clientSecret 才能写入 kiro-cli',
  /** error 是刷新失败的原因 */
  cliRefreshFailed: '刷新 Token 失败，已中止写入以避免 kiro-cli 存入作废凭证。原因：{error}',

  // ============ 机器码（kiroMachineId.ts） ============
  sharedDeviceIdLabel: '共享 deviceid',
  machineIdFileLabel: 'machineid 文件',
  /** label 是写入位置的名称（machineid 文件、state.vscdb、共享 deviceid），error 是失败原因 */
  machineIdWriteFailed: '{label}写入失败：{error}',
  storageJsonInvalid: 'storage.json 不是合法的 JSON，已停止写入，请先检查该文件',
  sqliteUnsupported: '当前运行环境不支持 SQLite，无法处理 state.vscdb',
  registryWriteFailed: '写入注册表失败',
  closeIdeFailed: '未能关闭 Kiro IDE，请手动退出后再试',
  kiroDataDirMissing: '没有找到 Kiro 数据目录，请先安装并启动一次 Kiro IDE',
  noMachineIdBackup: '还没有备份，无法恢复',

  // ============ 网络检测（networkCheck.ts） ============
  /** source 是 IP 查询服务名，如 ipinfo.io */
  ipResponseUnrecognized: '{source} 返回内容无法识别',
  /** errors 是用 errorSeparator 连起来的各服务失败原因 */
  ipQueryFailed: '查询 IP 失败：{errors}',
  unknownSiteTarget: '未知的测试目标',
  /** seconds 是超时秒数 */
  siteTimeout: '连接超时（{seconds}s）',

  // ============ 数据导入（dataBackup.ts） ============
  backupUnreadable: '无法读取该文件：不是有效的 JSON，或文件已损坏',
  backupNotOurs: '该文件不是 Kiro Manager Lite 导出的数据文件',

  // ============ IPC：对话框与错误（ipc.ts） ============
  userCancelled: '用户取消',
  noLocalKiroLogin: '本地没有 Kiro 登录状态',
  cliRevealOutOfScope: '只能定位 kiro-cli 数据目录下的文件',
  ssoRevealOutOfScope: '只能定位 Kiro SSO 缓存目录下的凭证文件',
  machineIdInRegistry: '该项存放在注册表中，没有对应的文件',
  unknownConfigFile: '未知的配置文件',
  httpOnly: '仅支持 http/https 链接',
  nothingToZip: '没有可打包的内容',
  importJsonOnly: '只支持导入 .json 数据文件',
  pickImportFirst: '请先选择要导入的备份文件',
  // 保存 / 打开对话框的标题
  exportLogTitle: '导出日志',
  exportAccountsTitle: '导出账号数据',
  exportZipTitle: '导出压缩包',
  exportSheetTitle: '导出表格',
  exportDataTitle: '导出数据',
  importDataTitle: '导入数据',
  // 对话框的文件类型筛选
  filterLog: '日志',
  filterText: '文本',
  filterExcel: 'Excel 工作簿',
  filterZip: '压缩包',
  filterAllFiles: '全部文件',
  filterAppData: 'Kiro Manager Lite 数据',
  // 导入 / 清除数据后，开发模式下无法自动重启时的提示
  dataProcessed: '数据已处理完成',
  devRelaunchUnsupported: '开发模式下无法自动重启（dev server 会随应用一起退出），请重新运行 npm run dev。'
}

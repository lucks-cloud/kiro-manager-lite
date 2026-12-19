// 简体中文（源语言） · accountIo：账号的导入 / 导出 / 字段选择 / Kiro 工具检测 / 批量生成 API Key
export default {
  // ============ 两个导入弹窗共用（ImportAccountsFileModal / ImportAccountsTextModal） ============
  kindFullBackup: '完整备份',
  kindCredentialItems: '凭证条目',
  noValidCredentials: '没有解析出有效凭证，请检查格式',
  exportFailed: '导出失败',
  /** count 是导出的失败账号数 */
  failedExported: '已导出 {count} 个失败账号',
  /** 失败账号导出的文件名：stamp 是时间戳，count 是账号数 */
  failedFilename: 'kiro-failed-{stamp}-{count}个.json',
  retryFailed: '重试失败',
  exportFailedJson: '导出失败 JSON',
  rowWaiting: '等待导入',
  rowImporting: '导入中',
  rowImported: '已导入',
  rowSkipped: '已跳过',
  importFinished: '导入完成',
  importEmpty: '暂无符合条件的条目',
  noEmail: '未提供邮箱',
  startImport: '开始导入',

  // ============ ImportAccountsFileModal：从文件导入 ============
  importFileTitle: '从文件导入账号',
  kindUnparsable: '无法解析',
  /** name 是文件名 */
  fileAlreadyAdded: '{name} 已在列表中',
  fileEmpty: '文件内容为空',
  filesStillReading: '还有文件正在读取，请稍候',
  addFilesFirst: '请先添加可导入的文件',
  /** files 是可导入的文件数，count 是其中的条目总数 */
  fileCountTag: '{files} 个文件 · 共 {count} 条',
  dropTitle: '点击选择，或把文件拖到这里',
  dropHint: '支持一次选择多个文件，按列表顺序依次导入。 可用格式：完整备份 JSON、精简 JSON、卡密 TXT、CSV',
  /** kind 是 kindFullBackup / kindCredentialItems，count 是条目数，size 是文件大小 */
  fileMeta: '{kind} · {count} 条 · {size}',
  reading: '正在读取…',
  skipTag: '跳过',
  /** concurrency 是导入并发数 */
  fileCredentialHint: '凭证条目会在导入时联网校验并拉取用量，并发 {concurrency}（可在设置里调整）',
  /** count 是可导入的文件数 */
  startImportFiles: '开始导入（{count} 个文件）',

  // ============ ImportAccountsTextModal：粘贴文本导入 ============
  importTextTitle: '粘贴文本导入账号',
  textPlaceholder:
    '支持以下任意一种格式：\n\n' +
    '1) 卡密：邮箱----密码----RefreshToken----ClientId----ClientSecret----登录方式\n' +
    '2) 精简 JSON 数组：[{ "email": "a@b.c", "refreshToken": "...", "provider": "BuilderId" }]\n' +
    '3) 本应用导出的完整 JSON（含用量、订阅快照）\n' +
    '4) CSV（带表头）/ TXT（邮箱,RefreshToken,昵称,登录方式）',
  pasteFirst: '请先粘贴要导入的内容',
  /** kind 是 kindFullBackup / kindCredentialItems */
  detectedAs: '识别为 {kind}',
  /** count 是识别出的条目数 */
  itemCount: '共 {count} 条',
  /** concurrency 是导入并发数 */
  textCredentialHint: '· 导入时会联网校验并拉取用量，并发 {concurrency}（可在设置里调整）',

  // ============ ExportAccountsModal：导出账号 ============
  exportTitle: '导出账号',
  /** count 是要导出的账号数（有勾选时是勾选数） */
  scopeSelected: '已选 {count} 个',
  /** count 是全部账号数 */
  scopeAll: '全部 {count} 个',
  noFieldsChecked: '未勾选任何字段',
  formatJsonDesc: '完整数据，可用于导入，完美适配Kiro Manager Lite。',
  formatOidc: '精简 JSON（兼容性高）',
  formatOidcDesc: '兼容各大主流 Kiro 账号管理器，也可粘贴到批量添加。',
  formatKami: '卡密',
  /** fields 是按当前字段配置拼出的示例行 */
  formatCsvDesc: '{fields}，Excel 兼容',
  formatClipboard: '剪贴板',
  checkAtLeastOneField: '请至少勾选一个导出字段',
  noAccountsToExport: '没有可导出的账号',
  /** count 是复制的账号数 */
  copiedAccounts: '已复制 {count} 个账号到剪贴板',
  /** count 是导出的账号数 */
  exportedAccounts: '已导出 {count} 个账号',
  /** count 同上 */
  zipExported: '已打包导出 {count} 个账号',
  /** count 同上 */
  splitExported: '已分割导出 {count} 个账号',
  /** text 是 zipExported / splitExported 的结果，count 是压缩包里的文件数 */
  zipDoneWithFiles: '{text}（共 {count} 个文件）',
  includeCredentials: '包含凭证信息',
  includeCredentialsHint: '包含 Token 等敏感数据，可用于完整导入',
  fixedCredentialsWarning: '该格式固定包含 Token 等凭证，导出后请妥善保管，不要上传到公开位置。',
  copyToClipboard: '复制到剪贴板',
  /** count 是要导出的账号数，多于 1 个时才带数量 */
  copyToClipboardCount: '复制到剪贴板（{count}个）',
  /** count 同上 */
  exportCount: '导出（{count}个）',
  exportAsZip: '导出为压缩包',
  splitExport: '逐个分割导出',

  // ============ ExportFieldPicker：导出字段选择 ============
  fieldsTitle: '导出字段',
  /** count 是已勾选的字段数 */
  fieldsHint: '已选 {count} 项 · 点击勾选，长按拖动排序',
  restoreDefault: '恢复默认',
  fieldViewOnlyTip: '仅用于查看，导入时不会读取',
  fieldViewOnly: '查看',

  // ============ KiroToolsCheckModal / utils/kiroToolsCheck：登录 Kiro CLI 前的安装检测 ============
  /** 安装命令在哪个终端里跑；拼进 runIn */
  shellTerminal: '终端',
  cliWinNote: '官网首页的 curl … | bash 是 macOS / Linux 用的，Windows 请用上面这条。',
  crewWinNote: '在官网下载页下载 Kiro Crew 的 Windows 安装器并安装。',
  detectFailed: '检测 kiro-cli 安装情况失败',
  titleLoginAll: '全部登录（Kiro IDE + Kiro CLI）',
  titleLoginCli: '登录 Kiro CLI（含 KiroCrew）',
  cliLoginFailed: '登录 Kiro CLI 失败',
  initNote: '按提示在浏览器里登录任意一个账号即可，登录完回来点「重新检测」，再写入要用的账号。',
  guideInstallCli: '安装 kiro-cli',
  guideInstallCliAfter: '装好后回来点「重新检测」。',
  guideInitCli: '初始化 kiro-cli',
  guideInstallCrew: '安装 Kiro Crew（可选）',
  commandCopied: '已复制命令',
  openDirFailed: '打开目录失败',
  loggingInAll: '正在登录 Kiro IDE 并写入 kiro-cli 凭证…',
  loggingInCli: '正在刷新 Token 并写入 kiro-cli 凭证…',
  detecting: '正在检测本机是否已安装 kiro-cli 与 Kiro Crew…',
  detectFailedTitle: '安装检测失败',
  skipDetectContinue: '跳过检测，继续登录',
  tipCliMissing: '登录 Kiro CLI 需要先在本机安装 kiro-cli。KiroCrew 也通过 kiro-cli 登录。',
  tipNeedsInit: 'kiro-cli 已安装，但还没有运行过，本机还没有它的凭证库。先按下面的方法登录一次完成初始化。',
  tipReady: 'kiro-cli 已安装，可以直接登录。Kiro Crew 是可选的，装好后会自动使用同一个登录账号。',
  statusNotInstalled: '未安装',
  statusNotInitialized: '未初始化',
  statusInstalled: '已安装',
  cliRequired: 'kiro-cli（必需）',
  crewOptional: 'Kiro Crew（可选）',
  /** shell 是 shellTerminal 或 PowerShell */
  runIn: '在{shell}中运行：',
  copyCommand: '复制命令',
  openWebsite: '打开官网',
  recheckInstalled: '我已安装，重新检测',
  recheckInitialized: '已完成初始化，重新检测',
  continueLoginAll: '继续全部登录',
  continueLoginCli: '继续登录 Kiro CLI',

  // ============ BatchCreateApiKeyModal：批量生成 API Key ============
  batchApiKeyTitle: '批量生成 API Key',
  batchApiKeyAlert:
    '按列表顺序逐个为账号生成一个 API Key，单个失败不影响后续账号。完整 Key 只显示这一次，生成后请复制或添加到 API Key 管理。',
  apiKeyNamePlaceholder: '密钥名称（留空则每个随机生成）',
  apiKeyCreateFailed: '生成失败',
  apiKeyCopied: '已复制 API Key',
  /** count 是复制的 Key 数 */
  apiKeysCopied: '已复制 {count} 个 API Key',
  unsavedCloseTitle: '还没有保存生成的 API Key，确认关闭？',
  unsavedCloseContent: '完整 API Key 关闭后无法再次获取。可以先复制全部，或添加到 API Key 管理。',
  closeAnyway: '仍然关闭',
  /** count 是账号数 */
  totalAccounts: '共 {count} 个账号',
  /** count 是成功数 */
  statOk: '成功 {count}',
  /** count 是失败数 */
  statFail: '失败 {count}',
  /** count 是未生成数 */
  statPending: '未生成 {count}',
  /** current 是正在生成的序号，total 是总数 */
  generatingProgress: '正在生成 {current}/{total}',
  rowPending: '等待生成',
  rowRunning: '生成中',
  rowDone: '已生成',
  copyApiKey: '复制 API Key',
  /** count 是已生成的 Key 数 */
  copyAllCount: '复制全部（{count}）',
  addToApiKeys: '添加到 API Key 管理',
  aborting: '正在中止',
  abort: '中止',
  retryFailedItems: '重试失败项',
  startGenerate: '开始生成'
}

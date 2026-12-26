// 简体中文（源语言） · accounts：账户管理页 views/AccountsView.tsx、stores/accounts.ts、components/accounts/AccountCard.tsx
export default {
  // stores/accounts.ts
  tokenValid: '有效',
  tokenExpired: '已过期',
  verifyFailed: '校验失败',
  /** email 是已存在账号的邮箱 */
  accountExists: '{email} 已存在',
  activeCannotTrash: 'IDE 当前正在使用的账号不能放入回收站，请先切换到其它账号',
  deleteFailed: '删除账号失败',
  noValidRefreshToken: '没有解析到有效的 refreshToken',
  taskImportValidating: '批量导入校验中',
  accountNotFound: '账号不存在',
  tokenRefreshFailed: 'Token 刷新失败',
  usageRefreshFailed: '用量刷新失败',
  loadFailed: '读取账号列表失败',
  unknownError: '未知错误',
  taskKeyRefresh: '批量刷新密钥',
  taskUsageRefresh: '批量刷新用量',
  taskFullRefresh: '批量刷新密钥与积分',
  restartIdeFailed: '重启 Kiro IDE 失败',
  restartCrewFailed: '重启 Kiro Crew 失败',

  // 工具栏刷新按钮
  refreshingFull: '正在刷新密钥与积分...',
  refreshingKeyAndUsage: '正在刷新密钥、用量/积分...',
  refreshingKey: '正在刷新密钥...',
  /** count 是勾选的账号数 */
  refreshingUsageCount: '正在刷新{count}个账户用量/积分...',
  refreshingUsage: '正在刷新用量/积分...',
  /** suffix 是勾选范围后缀，如「（3个）」，没有勾选时为空；下面三个菜单项同 */
  refreshAll: '刷新密钥/用量/积分{suffix}',
  refreshKeyMenu: '刷新密钥{suffix}',
  refreshUsageMenu: '刷新用量与积分{suffix}',
  refreshBothMenu: '刷新密钥与用量积分{suffix}',

  // 搜索范围
  searchSmart: '智能搜索',
  searchAllPlaceholder: '搜索邮箱 / 昵称 / 备注',
  searchEmailPlaceholder: '只搜邮箱',
  nickname: '昵称',
  searchNicknamePlaceholder: '只搜昵称',
  searchNotePlaceholder: '只搜备注',

  // 工具栏与统计条
  batchQuery: '批量查询',
  addAccount: '添加账号',
  importFromFile: '从文件导入',
  importFromJson: '输入 JSON 导入',
  /** count 是当前列表里的账号数 */
  totalCount: '共 {count} 个账号',
  /** 以下 count 是对应状态的账号数 */
  normalCount: '正常 {count}',
  errorCount: '异常 {count}',
  resetSoonCount: '7 天内重置 {count}',
  /** count 是生效的筛选条件数 */
  filteringCount: '筛选中 {count} 项',
  filterTitle: '筛选条件',
  filter: '筛选',
  group: '分组',
  /** 传给分组、备注等通用组件的条目名词，拼进「命中 N 个账号」这类句子 */
  entity: '账号',
  /** 同上，只用在分组选择弹窗的标题里 */
  titleEntity: '账户',
  /** 以下 count 都是勾选的账号数 */
  restoreCount: '移出回收站（{count}个）',
  batchActions: '批量操作（{count}个）',
  batchNote: '批量设置备注',
  batchGroup: '批量设置分组',
  batchApiKey: '批量生成 API Key',
  batchSubscription: '批量生成订阅链接',
  batchModels: '批量查询可用模型',
  removePermanentCount: '彻底删除（{count}个）',
  removeCount: '删除（{count}个）',
  selectedCount: '已选 {count}',

  // 空状态
  emptyHint: '还没有账号，先添加或导入吧',
  trashNoMatch: '回收站里没有符合条件的账号',
  trashEmpty: '回收站是空的',
  backToList: '返回账号列表',
  addCardSub: '在线登录或粘贴凭证',
  noMatch: '没有匹配筛选条件的账号',

  // 批量查询弹窗
  batchQueryFields: '邮箱、昵称、备注',
  batchQueryPlaceholder: 'a@gmail.com\n@outlook.com\n备注里的关键字',

  // 备注、单账号操作
  /** count 是设置了备注的账号数 */
  noteSet: '已为 {count} 个账号设置备注',
  noteCleared: '已清空 {count} 个账号的备注',
  keyRefreshedSynced: '密钥已刷新并同步到 Kiro IDE',
  keyRefreshed: '密钥已刷新',
  keyRefreshFailed: '刷新密钥失败',
  usageRefreshed: '用量与积分已更新',
  usageRefreshFailedPrefix: '刷新用量失败',
  openPortalFailed: '打开官网失败',
  noCredentialsToCopy: '该账号没有可复制的凭证',
  credentialsCopied: '凭证 JSON 已复制到剪贴板',
  /** error 是失败原因 */
  switchFailed: '切换失败：{error}',
  /** 账号的展示名：nickname 是昵称，email 是（按隐私设置打码后的）邮箱 */
  accountLabelWithNickname: '{nickname}（{email}）',

  // 登录 Kiro CLI / 全部登录
  noAccountToLogin: '没有要登录的账号',
  cliLoginFailed: '登录 Kiro CLI 失败',
  /**
   * 以下 *Lead 是弹窗标题下的那句话，{account} 处显示加粗的账号名。
   * 代码按 {account} 把整句拆成前后两段，每句里必须恰好有一个 {account}。
   */
  cliLoginFailedLead: '账号 {account} 未写入 kiro-cli，原凭证没有改动。',
  ideLoginFailed: '登录 Kiro IDE 失败',
  ideLoginFailedLead: '账号 {account} 未写入 Kiro IDE，Kiro CLI 也未改动。',
  ideOkCliFailed: 'Kiro IDE 已登录，Kiro CLI 失败',
  ideOkCliFailedLead: '账号 {account} 已写入 Kiro IDE，写入 kiro-cli 时失败。',
  /** error 是 Kiro CLI 写入失败的原因 */
  cliFailedReason: 'Kiro CLI 失败原因：{error}',
  cliCredentialStore: '凭证库',
  cliCredentialBackup: '原凭证备份',
  loginSucceeded: '登录成功',
  writtenButUnverified: '已写入，但校验未通过',
  cliWrittenLeadBoth: '账号 {account} 的凭证已写入 Kiro IDE 与 kiro-cli。',
  cliWrittenLead: '账号 {account} 的凭证已写入 kiro-cli。',
  /** type 是 kiro-cli whoami 识别出的账号类型 */
  cliVerifiedWithType: '已用 kiro-cli whoami 实测，凭证可用，识别为 {type}',
  cliVerified: '已用 kiro-cli whoami 实测，凭证可用',
  /** error 是校验失败的原因，没有时为 cliWhoamiNoResult */
  cliVerifyFailed: '校验未通过：{error}',
  cliWhoamiNoResult: 'whoami 没有返回可识别的结果',
  cliVerifyFailedHint: '凭证已经写入，可在终端运行 kiro-cli whoami 自行确认；不行就刷新该账号后重试。',
  crewSyncing: '正在验证 Kiro Crew 并同步登录，首次校验可能需要几十秒…',
  crewPending: 'Kiro CLI 已登录，Kiro Crew 尚未同步登录',
  crewWrittenLead: '账号 {account} 的凭证已写入 Kiro Crew。',
  allWrittenLead: '账号 {account} 的凭证已写入 Kiro IDE、kiro-cli 和 Kiro Crew。',
  crewSynced: '已验证 Kiro Crew 本地凭证，登录账号与所选账号一致（{type}）。',
  crewEffectiveTip: '请新建会话使用该账号。Kiro Crew 通常会在 30 秒内自动同步账号信息，也可以重启 Kiro Crew 使切换生效。',
  crewLegacy: '此版本的 Kiro Crew 与 Kiro CLI 共用登录，请通过 Kiro CLI 登录或退出。',
  crewChanged: 'Kiro Crew 登录状态已变化，请重新检测后再试。',
  crewUnavailable: '未找到受支持的 Kiro Crew 登录接口。请检查桌面版安装，或在 Crew 的账号设置中登录。',
  crewUnverified: '无法验证 Kiro Crew 安装包的完整性，未写入账号。请检查官方安装包后重试。',
  crewInvalid: '账号凭据已过期或不完整。请刷新账号密钥后重新同步。',
  crewFailed: '未能验证 Kiro Crew 的登录。请检查 Crew 登录状态后重试。',
  cliEffectiveTip: '正在运行的 kiro-cli 会在下次读取凭据时生效。',
  // 回收站与删除
  /** count 是账号数 */
  movedToTrash: '已将 {count} 个账号放入回收站',
  restoredFromTrash: '已将 {count} 个账号移出回收站',
  accountGone: '账号已不存在',
  deleted: '已删除',
  /** count 是删除成功的账号数 */
  deletedCount: '已删除 {count} 个账号',
  deletePermanentTitle: '彻底删除账号',
  deleteTitle: '删除账号',
  /** name 是（按隐私设置打码后的）账号邮箱 */
  deletePermanentContent: '确认彻底删除 {name}？删除后无法恢复。',
  deleteContent: '确认删除 {name}？该操作不可撤销；也可以先放入回收站。',
  selectAccountFirst: '请先选择账号',
  /** count 是要删除的账号数 */
  deleteManyPermanentTitle: '彻底删除 {count} 个账号',
  deleteManyTitle: '删除 {count} 个账号',
  deleteManyPermanentContent: '删除后无法恢复，建议先导出备份。',
  deleteManyContent: '删除后无法恢复，建议先导出备份；也可以先放入回收站。',

  // 右键菜单
  menuSetNote: '设置备注',
  menuSetGroup: '设置分组',
  menuCreateApiKey: '生成 API Key',
  menuSubscription: '获取订阅链接',
  menuListModels: '查询可用模型',
  menuTrash: '放入回收站',
  menuRemove: '删除该账号',
  listModelsFailed: '查询可用模型失败',
  menuRestore: '移出回收站',
  menuRemovePermanent: '彻底删除',
  /** count 是右键作用的账号数 */
  menuRemoveSelectedPermanent: '彻底删除所选账号（{count}个）',
  menuRemoveSelected: '删除所选账号（{count}个）',
  /** label 是菜单项原文案，count 是右键作用的账号数 */
  menuWithCount: '{label}（{count}个）',

  // 批量刷新
  /** 批量刷新结束提示的标题，填进 batchResult / batchResultWithFailed 的 {title} */
  batchKeyDone: '密钥刷新完成',
  batchKeyAborted: '密钥刷新已终止',
  batchUsageDone: '用量刷新完成',
  batchUsageAborted: '用量刷新已终止',
  batchFullDone: '密钥与积分刷新完成',
  batchFullAborted: '密钥与积分刷新已终止',
  /** 全部跳过时的原因片段，count 是账号数；多段之间用 clauseSeparator 连接 */
  skipInvalidCount: '{count} 个账号处于封禁或凭证失效状态',
  skipExhaustedCount: '{count} 个账号额度已用完',
  clauseSeparator: '，',
  /** reasons 是 skipInvalidCount / skipExhaustedCount 连起来的原因 */
  allSkipped: '{reasons}，已全部跳过',
  nothingToRun: '没有可操作的账号',
  /** 以下三个是接在结果后面的后缀，count 是对应的账号数，多个后缀依次拼接 */
  batchSkippedSuffix: '，跳过 {count}',
  batchKeyOnlySuffix: '，{count} 个额度已用完只刷了密钥',
  batchUsageOnlySuffix: '，{count} 个额度已用完只刷了积分',
  /** title 是 batchKeyDone 等标题，success / failed 是成功 / 失败个数，skipped 是上面的后缀或空 */
  batchResultWithFailed: '{title}：成功 {success}，失败 {failed}{skipped}',
  /** 同上，没有失败时用 */
  batchResult: '{title}：成功 {success}{skipped}',

  // 退出登录
  /** email 是（按隐私设置打码后的）账号邮箱 */
  logoutIdeTitle: '退出 {email} 的登录',
  logoutIdeContent: '将尝试删除 ~/.aws/sso/cache 目录下的所有文件，可能导致其他共用该目录的应用退出登录。之后需在 IDE 重新登录或切换账号。',
  continue: '继续',
  /** count 是删除的凭证文件数 */
  logoutIdeDone: '已清理 {count} 个凭证文件',
  /** email 同上 */
  logoutCliTitle: '退出 {email} 的 Kiro CLI 登录',
  logoutCliContent: '仅退出本机 Kiro CLI。复用 CLI 登录的 Crew 会一同退出，独立登录的 Crew 和 Kiro IDE 不受影响。',
  logoutCliDone: '已退出 Kiro CLI 登录',
  logoutCrewTitle: '退出 {email} 的 Kiro Crew 登录',
  logoutCrewDone: '已退出 Kiro Crew 登录',
  logoutCrewContent: '仅退出 Kiro Crew 的独立账号，不影响 Kiro IDE 和 CLI。Crew 的后台任务可能中断。若当前配置允许复用 CLI，新会话可能改用 CLI 账号。',
  logoutCrewFailed: '未能确认 Kiro Crew 已退出，请重新检测。',
  crewFallback: '已退出 Crew 独立账号。当前配置会复用 Kiro CLI 登录。',

  // components/accounts/AccountCard.tsx
  /** time 是用量与积分的更新时间 */
  cardUpdatedTitle: '用量与积分更新于 {time}',
  cardQuotaBase: '基础',
  cardQuotaTrial: '试用',
  cardQuotaBonus: '奖励',
  cardTokenUnknown: 'Token 未知',
  cardTokenExpired: 'Token 已过期',
  /** count 是 Access Token 剩余分钟数 */
  cardTokenMinutes: 'Token {count} 分钟',
  /** count 是 Access Token 剩余小时数 */
  cardTokenHours: 'Token {count} 小时',
  cardLogoutIde: '退出 Kiro IDE',
  cardLoginIde: '登录 Kiro IDE',
  cardLogoutCli: '退出 Kiro CLI',
  cardLoginCli: '登录 Kiro CLI',
  cardLoginCrew: '登录 Kiro Crew',
  cardLogoutCrew: '退出 Kiro Crew',
  cardLoginAll: '全部登录',
  cardLoginMenu: '登录 / 退出登录',
  cardRefreshKey: '刷新密钥',
  cardRefreshUsage: '刷新用量与积分',
  cardCopyToken: '复制凭证 JSON',
  cardTest: '账号测活',
  cardApiKey: 'API Key 管理',
  cardPortal: '前往Kiro.dev官网',
  /** note 是备注（隐私模式下打码），没有时为 - */
  cardNote: '备注：{note}',
  cardIdeInUse: 'IDE 使用中',
  cardCliInUse: 'CLI 使用中',
  cardManageSubscription: '管理订阅状态',
  /** name 是分组名 */
  cardGroupTitle: '分组：{name}',
  /** updated 是 cardUpdatedTitle 的结果 */
  cardUsageTitle: '点击查看积分变化 · {updated}',
  cardUsageLabel: '使用量',
  /** date 是额度重置日期 */
  cardResetOn: '{date} 重置',
  /** date 是该项额度的到期日期 */
  cardQuotaUntil: '至 {date}',
  cardQuotaSubscription: '订阅',
  /** days 是订阅剩余天数 */
  cardDaysLeft: '剩 {days} 天',
  cardPeriodUnknown: '周期未知',
  /** date 是订阅到期日期 */
  cardExpiresOn: '到期 {date}'
}

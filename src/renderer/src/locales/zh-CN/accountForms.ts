// 简体中文（源语言） · accountForms：账号的添加 / 编辑 / 详情 / 订阅 / 生成 API Key 等表单与抽屉
export default {
  // ============ 多个组件共用 ============
  region: '区域',
  nickname: '昵称',
  registerPassword: '注册密码',
  signInMethod: '登录方式',
  free: '免费',
  renewingToken: '正在为该账号续期 Token…',
  noPlansReturned: '接口没有返回可开通的订阅档位',
  name: '名称',
  createdAt: '创建时间',
  /** 与 common.loading 的省略号写法不同（三个半角点），沿用原文 */
  loadingDots: '加载中...',
  openInAppBrowser: '用内置浏览器打开',
  openInSystemBrowser: '用系统默认浏览器打开',
  subscriptionLink: '订阅链接',

  // ============ AddAccountModal ============
  addMethodOnline: '在线登录',
  addMethodOnlineDesc: '打开浏览器授权，自动获取凭证',
  addMethodOidc: 'OIDC 凭证',
  addMethodOidcDesc: '手动填写 Refresh Token 等凭证',
  addMethodLocal: '本地 Kiro 凭证',
  addMethodLocalDesc: '读取 Kiro IDE 已登录的账号',
  addImportFile: '从文件导入',
  addImportFileDesc: '拖拽或选择 JSON 文件，可一次多选',
  addImportText: '输入 JSON 导入',
  addImportTextDesc: '粘贴卡密、JSON、CSV 等文本',
  addProviderGoogle: 'Google 账号',
  addProviderGoogleDesc: '使用 Google 账号快捷登录',
  addProviderGithub: 'GitHub 账号',
  addProviderGithubDesc: '使用 GitHub 账号快捷登录',
  addProviderBuilderIdDesc: '设备码授权，适用于个人 Builder ID',
  /** 手填凭证时的登录方式选项，name 是 Builder ID / Enterprise */
  addProviderIdcOption: '{name}（IdC，需要 Client ID / Secret）',
  /** 同上，name 是 GitHub / Google */
  addProviderSocialOption: '{name}（社交登录，只需 Refresh Token）',
  addStepMethodTitle: '添加账号',
  addStepMethodSub: '选择一种方式来添加你的 Kiro 账号',
  addStepOnlineTitle: '选择登录方式',
  addStepOnlineSub: '浏览器授权完成后会自动回到应用',
  addStepEnterpriseSub: '填写组织的 IAM Identity Center 地址',
  addStepWaitingTitle: '等待浏览器授权',
  addStepCredentialsTitle: '凭证信息',
  addStepCredentialsSub: '确认凭证后会联网校验并拉取用量',
  addOpeningBrowser: '正在打开浏览器，请稍候…',
  addFetchingAccount: '正在获取账号信息…',
  addFailed: '添加失败',
  /** email 是新添加账号的邮箱 */
  addSuccess: '已添加 {email}',
  addAuthFailed: '授权失败',
  /** error 是浏览器回调带回的错误 */
  addAuthFailedReason: '授权失败：{error}',
  addExchangingToken: '正在交换 Token…',
  addExchangeTokenFailed: 'Token 交换失败',
  addStartLoginFailed: '启动登录失败',
  addBrowserOpened: '已打开浏览器，请完成登录后自动返回',
  /** browser 是实际打开的浏览器名，取不到时是 addBrowserFallback */
  addPrivateOpened: '已在 {browser} 无痕窗口打开，请完成登录后自动返回',
  addBrowserFallback: '浏览器',
  addPrivateUnavailable: '没找到支持无痕的浏览器，已用默认浏览器打开（可能复用已登录身份）',
  addBrowserOpenedUserCode: '已打开浏览器，请确认下方验证码后完成授权',
  addStartUrlInvalid: '请填写以 https:// 开头的 SSO Start URL',
  addBrowserOpenedEnterprise: '已打开浏览器，请在 IAM Identity Center 中完成授权',
  addUserCodeCopied: '验证码已复制',
  addReadFailed: '读取失败',
  addLocalLoaded: '已读取本地 Kiro 凭证，确认后点击添加',
  addRefreshTokenRequired: '请填写 Refresh Token',
  addIdcCredentialsRequired: 'IdC 账号需要 Client ID 与 Client Secret',
  addRecommended: '推荐',
  addImportGroupLabel: '或批量导入已有账号',
  addPrivateMode: '隐私 / 无痕模式',
  addPrivateModeHint: '用无痕窗口打开，避免复用已登录身份',
  addSocialProtocolWarning:
    'Google / GitHub 登录期间会临时接管 kiro:// 协议以接收回调，流程结束后自动归还给 Kiro IDE。',
  addSsoRegion: 'SSO 区域',
  addOpenBrowserAuth: '打开浏览器授权',
  addRetryHint: '可以重试，或返回选择其它登录方式',
  addPrivateWindowOpened: '无痕窗口已打开',
  addPrivateFallback: '未启用无痕，已回退默认浏览器',
  addReopenBrowser: '重新打开浏览器',
  addRefreshTokenPlaceholder: '请输入 Refresh Token',
  addSocialNoNeed: '社交登录无需填写',
  addClientIdPlaceholder: '请输入 Client ID',
  addClientSecretPlaceholder: '请输入 Client Secret',
  addNicknameOptional: '昵称（可选）',
  addNicknamePlaceholder: '留空则使用邮箱前缀',
  addPasswordOptional: '注册密码（可选）',
  addPasswordPlaceholder: '请输入注册密码，仅本地保存备查',
  addVerifyAndAdd: '校验并添加',

  // ============ AccountDetailDrawer ============
  /** time 是 Access Token 的过期时间 */
  detailTokenExpired: '已于 {time} 过期',
  /** time 是过期时间，minutes 是距现在的分钟数 */
  detailTokenExpiresIn: '{time}（约 {minutes} 分钟后）',
  detailOpenPortalFailed: '打开官网失败',
  detailTokenRefreshed: '密钥已刷新',
  detailUsageUpdated: '用量已更新',
  detailLogoutIde: '退出 Kiro IDE',
  detailLoginIde: '登录 Kiro IDE',
  detailLogoutCli: '退出 Kiro CLI（含 KiroCrew）',
  detailLoginCli: '登录 Kiro CLI（含 KiroCrew）',
  detailLoginAll: '全部登录',
  detailTitle: '账号详情',
  detailBasicInfo: '基本信息',
  detailIdeInUse: 'IDE 使用中',
  detailCliInUse: 'CLI 使用中',
  detailClickToCopy: '点击复制',
  detailCreatedAt: '添加时间',
  detailLastChecked: '最后检查',
  detailSubscription: '订阅',
  detailPlan: '套餐',
  detailRawType: '原始类型',
  detailNextReset: '下次重置',
  /** days 是距下次重置的天数 */
  detailDaysLater: '（{days} 天后）',
  detailCreditsUsage: '积分与用量',
  /** amount 是「已用 / 总量」，unit 是积分单位名（如 Credits） */
  detailCreditsTotal: '总计 {amount} {unit}',
  detailBaseQuota: '基础额度',
  detailTrialQuota: '试用额度',
  /** date 是到期日期 */
  detailExpiresOn: '（{date} 到期）',
  detailBonusQuota: '奖励额度',
  detailOverageRate: '超额费率',
  detailCredentials: '凭证',
  /** time 是 detailTokenExpired / detailTokenExpiresIn 的结果，没有过期时间时是 - */
  detailTokenValidUntil: 'Access Token 有效期至：{time}',
  detailQuickLogin: '快捷登录',
  detailRefreshToken: '刷新密钥',
  detailRefreshUsage: '刷新用量',
  detailOpenPortalTip: '用该账号凭证在私密窗口登录 Kiro 官网后台',
  detailOpenPortal: '前往官网',

  // ============ BatchSubscriptionModal ============
  batchSubGenerateFailed: '生成订阅链接失败',
  /** fields 是可复制的字段名，按顺序用 → 连接 */
  batchSubCopyTip: '选择要复制的字段，按 {fields} 的顺序排列。',
  /** count 是复制的链接数 */
  batchSubCopied: '已复制 {count} 个订阅链接到剪贴板',
  batchSubNoAccount: '没有选中的账号',
  batchSubPlansFailed: '查询订阅档位失败',
  batchSubLinkCopied: '已复制订阅链接',
  /** 内置浏览器窗口标题：plan 是档位名，email 是账号邮箱 */
  batchSubWindowTitle: '订阅 {plan} - {email}',
  batchSubOpenLinkFailed: '打开链接失败',
  /** 下载文件名（不含扩展名）：plan 是档位名，count 是链接数，stamp 是时间戳 */
  batchSubFilename: 'subscription-{plan}-{count}个-{stamp}',
  batchSubDownloadFailed: '下载失败',
  /** count 是导出的链接数 */
  batchSubExported: '已导出 {count} 个订阅链接',
  batchSubTitle: '批量生成订阅链接',
  batchSubRenewingFirst: '正在为第一个账号续期 Token…',
  batchSubLoadingPlans: '正在用第一个账号查询可开通的订阅档位…',
  batchSubPlansQueryFailed: '订阅档位查询失败',
  batchSubAlert:
    '为每个账号生成所选档位的 Stripe 订阅链接，按列表顺序逐个生成，单个失败不影响后续账号；已有订阅的账号会判为失败。链接需要在浏览器里打开完成支付。',
  batchSubPlanType: '订阅类型',
  /** count 是账号数 */
  batchSubTotal: '共 {count} 个账号',
  /** count 是成功数 */
  batchSubStatOk: '成功 {count}',
  /** count 是失败数 */
  batchSubStatFail: '失败 {count}',
  /** count 是未生成数 */
  batchSubStatPending: '未生成 {count}',
  /** current 是正在生成的序号，total 是总数 */
  batchSubProgress: '正在生成 {current}/{total}',
  batchSubCopyLink: '复制链接',
  batchSubPending: '等待生成',
  batchSubRunning: '生成中',
  batchSubDone: '已生成',
  /** count 是已生成的链接数 */
  batchSubDownloadTxt: '下载 txt（{count}）',
  batchSubPickFormat: '选择下载格式',
  /** count 同上 */
  batchSubDownloadXlsx: '下载 xlsx（{count}）',
  /** count 同上 */
  batchSubCopyToClipboard: '复制到剪贴板（{count}）',
  batchSubAborting: '正在中止',
  batchSubAbort: '中止',
  batchSubRetryFailed: '重试失败项',
  batchSubStart: '开始生成',
  /** count 是已生成链接的账号数 */
  batchSubCopyPickerTitle: '复制到剪贴板（{count}个账号）',

  // ============ CreateApiKeyModal ============
  apiKeyPrefixColumn: 'API Key（仅前缀）',
  apiKeyActions: '操作',
  apiKeyListFailed: '获取 API Key 列表失败',
  apiKeyCreateFailed: '生成失败',
  apiKeyDeleteTitle: '删除 API Key',
  /** name 是 Key 的名称，没有名称时是前缀 */
  apiKeyDeleteConfirm: '确认删除「{name}」？删除后使用该 Key 的服务将立即失效，且不可恢复。',
  apiKeyDeleteOk: '确认删除',
  apiKeyDeleteFailed: '删除失败',
  apiKeyDeleted: '已删除',
  apiKeyFullCopied: '已复制完整 API Key',
  /** email 是账号邮箱（按隐私设置可能已打码） */
  apiKeyTitle: 'API Key 管理（{email}）',
  apiKeyNameLabel: '密钥名称',
  apiKeyNamePlaceholder: '例如：本地网关（留空则随机生成密钥名称）',
  apiKeyCreate: '生成 API Key',
  /** count 是 Key 数 */
  apiKeyListTitle: '已创建的 API Key（{count}）',
  apiKeyEmpty: '该账号还没有创建过 API Key',
  apiKeyCreatedTitle: 'API Key 已生成',
  apiKeyShowOnce: '完整 API Key 只显示这一次，关闭本窗口后无法再次获取，列表中只会保留前缀。',
  apiKeyAddToManager: '添加到 API Key 管理',
  apiKeyCopy: '复制 API Key',

  // ============ SubscriptionModal ============
  subQueryFailed: '查询订阅信息失败',
  /** 内置浏览器窗口标题：email 是账号邮箱 */
  subManageWindowTitle: '订阅管理 - {email}',
  subOpenBillingFailed: '打开账单页失败',
  subBillingOpened: '已在内置浏览器打开 Stripe 账单管理',
  subCheckoutFailed: '生成支付链接失败',
  /** 内置浏览器窗口标题：plan 是档位名，email 是账号邮箱 */
  subCheckoutWindowTitle: '开通 {plan} - {email}',
  subOpenCheckoutFailed: '打开支付页失败',
  subCheckoutOpened: '已在内置浏览器打开支付页',
  subCheckoutCopied: '支付链接已复制到剪贴板',
  subTitle: '订阅管理',
  subLoading: '正在查询该账号的订阅状态…',
  subQueryFailedTitle: '订阅信息查询失败',
  /** email 是账号邮箱 */
  subNoSubscriptionTip:
    '账号 {email} 当前没有可管理的订阅，可直接开通下列档位。 支付由 Stripe 承载，链接每次点击时现生成。',
  subCurrentPlan: '当前套餐',
  subNoPayment: '无需支付',
  subCheckout: '开通并支付',
  subCopyOnlyTip: '只生成支付链接并复制，不打开浏览器',

  // ============ EditAccountModal ============
  editTitle: '编辑账号',
  editRefreshTokenRequired: 'Refresh Token 不能为空',
  editSaved: '已保存'
}

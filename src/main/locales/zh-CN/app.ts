// 简体中文（源语言） · app：主进程的应用外壳：macOS 菜单栏、托盘、主窗口、在线登录回调页、内置浏览器、应用内更新
export default {
  // ============ macOS 菜单栏与「关于」弹窗（appMenu.ts） ============
  dialogOk: '确定',
  aboutCopy: '复制',
  /** version 是应用版本号 */
  aboutVersion: '版本: {version}',
  /** name 是应用名 Kiro Manager Lite；也用作「关于」弹窗的标题 */
  menuAbout: '关于 {name}',
  menuSettingsEllipsis: '设置…',
  menuServices: '服务',
  /** name 是应用名 */
  menuHide: '隐藏 {name}',
  menuHideOthers: '隐藏其他',
  menuShowAll: '全部显示',
  /** name 是应用名 */
  menuQuit: '退出 {name}',
  menuActions: '操作',
  menuHome: '主页',
  menuAccounts: '账户管理',
  menuSettings: '设置',
  menuAboutPage: '关于',
  /** 「主程序」指 Kiro IDE */
  menuOpenIde: '打开主程序',
  menuCloseIde: '关闭主程序',
  menuEdit: '编辑',
  menuUndo: '撤销',
  menuRedo: '重做',
  menuCut: '剪切',
  menuCopy: '复制',
  menuPaste: '粘贴',
  menuSelectAll: '全选',
  menuView: '视图',
  menuReload: '重新加载',
  menuForceReload: '强制重新加载',
  menuDevTools: '开发者工具',
  menuActualSize: '实际大小',
  menuZoomIn: '放大',
  menuZoomOut: '缩小',
  menuFullScreen: '全屏',
  menuWindow: '窗口',
  menuMinimize: '最小化',
  menuZoom: '缩放',
  menuCloseWindow: '关闭窗口',
  menuBringAllToFront: '前置全部窗口',

  // ============ 托盘（tray.ts） ============
  /** email 是 Kiro IDE 当前登录的邮箱 */
  traySignedIn: '已登录：{email}',
  traySignedOut: '当前未登录 Kiro IDE',
  trayCurrentAccount: '当前账户',
  /** idp 是登录方式，subscription 是套餐，status 是账号状态；缺的用 trayUnknown 填 */
  trayIdentity: '身份: {idp} | {subscription} | {status}',
  trayUnknown: '未知',
  /** current / limit 是已用与总额度 */
  trayUsage: '用量: {current} / {limit} Credits',
  /** days 是订阅剩余天数 */
  trayDaysLeft: '订阅: 剩 {days} 天',
  /** total 是账号总数 */
  trayNoActiveAccount: '共 {total} 个账号，去主窗口切换一个使用',
  trayRefresh: '刷新账户信息',
  /** count 是可切换的账号数 */
  traySwitchNext: '切换到下一个账户 ({count} 个可用)',
  trayCopyEmail: '复制当前邮箱',
  trayShowWindow: '显示主窗口',
  trayQuit: '退出程序',
  trayTooltipSignedOut: 'Kiro Manager Lite · 未登录',

  // ============ 关闭主窗口的原生对话框（index.ts） ============
  closeMinimize: '最小化到托盘',
  closeQuit: '退出程序',
  closeCancel: '取消',
  closeTitle: '关闭窗口',
  closeMessage: '关闭窗口后要如何处理？',
  closeDetail: '可以在「设置 - 系统托盘」里固定这个行为，不再每次询问。',

  // ============ 在线登录（onlineLogin.ts） ============
  loginOrgNotEnabled: '授权失败：该组织可能未开通 Amazon Q Developer 权限，请联系 IAM Identity Center 管理员',
  /** region 是所选区域代码 */
  loginIdcNotFound:
    '在 {region} 没有找到该 Start URL 对应的 IAM Identity Center 实例。IdC 实例只存在于创建时选定的那一个区域，请改用目录所在区域后重试（该区域与之后使用哪个区域的 Kiro 服务无关）。',
  /** region 是所选区域代码 */
  loginRegisterRejected: '注册 OIDC 客户端失败：{region} 拒绝了该请求，请确认所选区域是否正确。',
  /** detail 是服务端返回的原文（截取前 200 字） */
  loginRegisterFailed: '注册 OIDC 客户端失败：{detail}',
  /** detail 是服务端返回的原文 */
  loginDeviceAuthFailed: '设备授权失败：{detail}',
  loginNoBuilderIdSession: '没有进行中的 Builder ID 登录',
  loginNoSocialSession: '没有进行中的社交登录',
  loginNoEnterpriseSession: '没有进行中的 Enterprise SSO 登录',
  loginTimedOut: '授权已超时，请重新开始',
  loginDeviceCodeExpired: '设备码已过期，请重新开始',
  loginAccessDenied: '用户拒绝了授权',
  loginAuthFailed: '授权失败',
  /** error 是服务端返回的错误码 */
  loginAuthFailedDetail: '授权失败：{error}',
  /** status 是 HTTP 状态码 */
  loginUnexpectedStatus: '未预期的响应状态：{status}',
  loginProtocolUnavailable:
    '无法接管 kiro:// 回调协议，社交登录的回调会被其它应用接走。这通常发生在开发模式下（Electron 未声明该协议）；请使用正式安装的版本，或改用 Builder ID / 企业版登录。',
  loginStateMismatch: 'state 参数不匹配，已中止登录',
  /** detail 是服务端返回的原文 */
  loginTokenExchangeFailed: 'Token 交换失败：{detail}',
  loginNoCallbackPort: '无法分配本地回调端口',
  loginStartUrlInvalid: 'SSO Start URL 必须以 https:// 开头',
  loginNoAuthCode: '回调中没有授权码',
  loginTokenFailed: '获取 Token 失败',
  /** detail 是服务端返回的原文 */
  loginTokenFailedDetail: '获取 Token 失败：{detail}',

  // ============ 授权回调页（onlineLogin.ts，浏览器里打开的本地页面） ============
  callbackSuccessTitle: '授权成功',
  callbackSuccessHint: '正在获取令牌，可以关闭此页面并返回 Kiro Manager Lite。',
  callbackFailedHint: '可以关闭此页面，回到应用查看详情。',
  callbackStateHint: 'state 校验未通过，请回到应用重试。',
  callbackNoCodeHint: '未收到授权码，请回到应用重试。',
  callbackOpenApp: '打开 Kiro Manager Lite',
  callbackAppOpened: '已唤起 Kiro Manager Lite，可以关闭此标签页了。',

  // ============ 内置浏览器（kiroPortal.ts / browser.ts） ============
  browserWindowTitle: 'Kiro 官网',
  /** email 是打开官网所用账号的邮箱 */
  browserAccountWindowTitle: 'Kiro 官网 - {email}',
  /** attempt 是第几次尝试，total 是最多尝试次数 */
  browserRetrying: '连接不上，正在重试（{attempt}/{total}）…',
  /** reason 是 Chromium 给出的退出原因（英文标识） */
  browserProcessGone: '页面进程已退出（{reason}）',
  browserMenuReload: '刷新',
  browserMenuForceReload: '强制重新加载（忽略缓存）',
  browserMenuIpLookup: 'IP 查询',
  browserMenuOpenBaidu: '打开百度',
  browserMenuCopyLink: '复制链接',
  browserMenuOpenExternal: '在默认浏览器中打开（不带登录态）',
  browserMenuOpenDevTools: '打开开发者工具',
  browserMenuCloseDevTools: '关闭开发者工具',
  browserErrorTitle: '页面打不开',
  browserUnknownError: '未知错误',
  /** code 是 Chromium 的网络错误码 */
  browserErrorCode: '错误代码 {code}',
  browserRetry: '重试',
  browserBack: '后退 (⌘/Ctrl + [)',
  browserForward: '前进 (⌘/Ctrl + ])',
  browserReload: '刷新 (⌘/Ctrl + R)',
  browserStopLoading: '停止加载',
  browserLoading: '加载中…',
  browserUrlPlaceholder: '输入网址后回车跳转，非网址按百度搜索',
  browserGo: '跳转',
  browserMore: '更多',
  browserMoreTitle: '更多操作',
  browserMissingCredentials: '账号缺少凭证，无法登录官网',
  browserCreateWindowFailed: '无法创建官网窗口',
  browserHttpOnly: '只支持 http(s) 链接',
  /** 用系统浏览器打开链接（browser.ts） */
  openUrlHttpOnly: '仅支持 http/https 链接',

  // ============ 网络（net.ts，也用于内置浏览器的超时错误页） ============
  cloudUnavailable: '无法通过 {origin} 连接 Kiro，请在设置中测试连接或切换云端地址。',
  connectTimeout: '连接超时',

  // ============ 检查更新（updater.ts） ============
  updateConnectTimeout: '连接 GitHub 超时，请检查网络或代理设置后重试',
  updateConnectFailed: '无法连接 GitHub，请检查网络或代理设置',
  /** code 是网络错误码，如 ECONNRESET */
  updateConnectFailedCode: '无法连接 GitHub，请检查网络或代理设置（{code}）',
  updateCheckFailed: '检查更新失败，请稍后重试',
  updateNoRelease: '仓库还没有发布任何版本',
  updateRateLimited: 'GitHub 接口访问频率受限',
  /** status 是 HTTP 状态码 */
  updateApiStatus: 'GitHub 接口返回 {status}',
  updateApiNoVersion: '未能解析 GitHub API 返回的版本号',
  /** status 是 HTTP 状态码 */
  updatePageStatus: 'GitHub Releases 页面返回 {status}',
  updatePageNoVersion: '未能从 GitHub Releases 页面识别最新版本',
  /** version 是最新版本号（不含 v） */
  updateVersionChanged: '最新版本已变为 v{version}，请重新检查更新',
  updateAlreadyLatest: '当前已是最新版本',
  updateNoAsset: '这个版本没有当前系统可用的安装包，请前往 GitHub 手动下载',

  // ============ 下载与安装更新（updateInstaller.ts） ============
  updateBadFileName: '安装包文件名不合法',
  updateBadVersion: '版本号不合法',
  updateInstalling: '正在安装更新',
  /** actual / expected 是实际与应有的字节数 */
  updateSizeMismatch: '下载的文件大小不对（{actual} / {expected} 字节），可能下载不完整，请重试',
  updateChecksumMismatch: '安装包校验失败（sha256 不一致），文件可能损坏或被篡改，已删除，请重试',
  /** status 是 HTTP 状态码 */
  updateDownloadHttpFailed: '下载失败：GitHub 返回 {status}',
  updateCanceled: '已取消',
  updateStalled: '下载长时间没有进展，已中断，请检查网络或代理后重试',
  updateCannotCancel: '已开始安装，无法取消',
  updateNotAppImage: '当前不是以 AppImage 方式运行，无法自动替换，请前往 GitHub 手动下载',
  /** dir 是 AppImage 所在目录 */
  updateNoWritePermission: '没有写入 {dir} 的权限，无法替换 AppImage，请手动更新',
  updateUnsupportedPlatform: '当前系统不支持应用内更新',
  /** error 是系统给出的原因 */
  updateHelperFailed: '无法启动安装助手：{error}',
  updateNotDownloaded: '安装包还没有下载完成'
}

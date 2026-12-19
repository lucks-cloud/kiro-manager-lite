// 简体中文（源语言） · keys：API Key 管理页 views/KeysView.vue 与 stores/keys.ts
export default {
  // ============ stores/keys.ts：接口失败时的兜底文案 ============
  trashFailed: '放入回收站失败',
  restoreFailed: '移出回收站失败',
  addFailed: '添加失败',
  importFailed: '导入失败',
  saveFailed: '保存失败',
  setRegionFailed: '修改区域失败',
  deleteFailed: '删除失败',
  setNoteFailed: '设置备注失败',
  saveGroupsFailed: '保存分组失败',
  setGroupFailed: '设置分组失败',
  switchFailed: '切换失败',
  listModelsFailed: '模型列表获取失败',
  syncFailed: '同步失败',
  usageSyncBusy: 'API Key 用量正在同步，请稍候',
  inspectConflictFailed: '接管状态检测失败',
  operationFailed: '操作失败',
  saveConfigFailed: '保存配置失败',
  detectFailed: '检测失败',

  // ============ 网关卡片 ============
  takeoverTitle: 'API Key 接管',
  statusRunning: '运行中',
  statusStarting: '启动中',
  statusOff: '未开启',
  endpointsHijackedTip:
    'Kiro IDE 把 settings.json 里的端点改回去了，应用已自动改写回本地网关。若该提示长期不消失，请检查该文件是否可写。',
  endpointsHijacked: '端点被回写，已自动恢复',
  /** name 是当前 Key 的备注或（按隐私设置打码后的）Key，没有时为 noKeySelected */
  currentKey: '当前：{name}',
  noKeySelected: '未选择 Key',
  gatewayHint:
    'API Key 不会替换 IDE 登录账号；开启后仅将 AI 请求额度切换为当前 Key。 默认端口为 KRS 19830 / CPS 19831。',
  enableGateway: '开启网关',
  disableGateway: '关闭网关',
  configLocked: '关闭接管后才能修改',
  gatewayPorts: '本地网关端口',
  autoRetry: '网关错误自动续接',
  autoRetryOn: '网关错误自动续接（已开启）',
  autoRetryOff: '网关错误自动续接（未开启）',

  // ============ 版本不支持本地网关 ============
  unsupportedTitle: '当前 Kiro 版本不支持本地网关',
  /** version 是检测到的 Kiro 版本号，未知时为 unknownVersion */
  unsupportedDetected: '检测到 Kiro {version}，当前版本不支持本地网关。',
  unsupportedUpgrade: '请升级 Kiro 到 0.12.xxx 及以上版本后再使用。',
  /** 页面顶部提示条：unsupportedDetected 与 unsupportedUpgrade 两句连在一起；version 同上 */
  unsupportedDesc: '检测到 Kiro {version}，当前版本不支持本地网关。请升级 Kiro 到 0.12.xxx 及以上版本后再使用。',
  unknownVersion: '(未知版本)',
  goDownload: '前往下载新版本 →',
  goDownloadOfficial: '前往 Kiro 官网下载最新版本 →',
  gotIt: '我知道了',

  // ============ 搜索范围 ============
  scopeAll: '智能搜索',
  scopeAllPlaceholder: '搜索 API Key / 邮箱 / 备注',
  scopeKeyPlaceholder: '只搜 API Key',
  scopeEmailPlaceholder: '只搜邮箱',
  scopeNotePlaceholder: '只搜备注',

  // ============ 工具栏与统计条 ============
  batchQuery: '批量查询',
  addApiKey: '添加 API Key',
  /** count 是当前列表里的 Key 数 */
  totalCount: '共 {count} 个 API Key',
  normalCount: '正常 {count}',
  errorCount: '异常 {count}',
  /** count 是生效的筛选条件数 */
  filteringCount: '筛选中 {count} 项',
  filterTitle: '筛选条件',
  filter: '筛选',
  group: '分组',
  /** count 是勾选的 Key 数 */
  refreshingCount: '正在刷新{count}个API Key用量/积分...',
  refreshing: '正在刷新用量/积分...',
  /** suffix 是勾选范围后缀，如「（3个）」，没有勾选时为空 */
  refreshUsage: '刷新用量/积分{suffix}',
  /** 以下 count 都是勾选的 Key 数 */
  restoreCount: '移出回收站（{count}个）',
  batchActions: '批量操作（{count}个）',
  batchTest: '批量测活',
  batchModels: '批量获取模型',
  batchNote: '批量设置备注',
  batchGroup: '批量设置分组',
  removePermanentCount: '彻底删除（{count}个）',
  removeCount: '删除（{count}个）',
  selectedCount: '已选 {count}',

  // ============ 空状态 ============
  trashNoMatch: '回收站里没有符合条件的 Key',
  trashEmpty: '回收站是空的',
  backToList: '返回 API Key 列表',
  noMatch: '没有匹配的 Key',
  noKeys: '还没有 API Key，请先添加',

  // ============ 回收站、备注、删除 ============
  /** count 是 Key 数 */
  movedToTrash: '已将 {count} 个 API Key 放入回收站',
  movedOutOfTrash: '已将 {count} 个 API Key 移出回收站',
  batchNoteSet: '已为 {count} 个 Key 设置备注',
  batchNoteCleared: '已清空 {count} 个 Key 的备注',
  noteSaved: '备注已保存',
  editNoteTitle: '修改备注',
  notePlaceholder: '留空表示无备注',
  batchNotePlaceholder: '例如：本地网关 / 待观察 / 某渠道',
  deleted: '已删除',
  deletePermanentTitle: '彻底删除 API Key',
  deleteTitle: '删除 API Key',
  /** name 是 Key 的备注或（按隐私设置打码后的）Key */
  deletePermanentContent: '确认彻底删除 {name}？删除后无法恢复。',
  deleteContent: '确认删除 {name}？此操作不可撤销；也可以先放入回收站。',
  selectKeyFirst: '请先选择 API Key',
  /** count 是删除成功的个数，failed 是 deletedFailedSuffix 或空 */
  deletedCount: '已删除 {count} 个{failed}',
  /** count 是删除失败的个数 */
  deletedFailedSuffix: '，失败 {count} 个',
  /** count 是要删除的 Key 数 */
  deleteManyPermanentTitle: '彻底删除 {count} 个 API Key',
  deleteManyTitle: '删除 {count} 个 API Key',
  deleteManyPermanentContent: '删除后无法恢复。',
  deleteManyContent: '删除后无法恢复；正在接管中使用的当前 Key 会被保护，不会删除。也可以先放入回收站。',
  fullKeyCopied: '完整 API Key 已复制',
  addKeyFirst: '请先添加 API Key',

  // ============ 右键菜单 ============
  menuSetNote: '设置备注',
  menuSetGroup: '设置分组',
  menuListModels: '查询可用模型',
  menuTrash: '放入回收站',
  menuRemove: '删除该 API Key',
  menuRestore: '移出回收站',
  menuRemovePermanent: '彻底删除',
  /** count 是右键作用的 Key 数 */
  menuRemoveSelectedPermanent: '彻底删除所选 API Key（{count}个）',
  menuRemoveSelected: '删除所选 API Key（{count}个）',
  /** label 是菜单项原文案，count 是右键作用的 Key 数 */
  menuWithCount: '{label}（{count}个）',
  listModelsQueryFailed: '查询可用模型失败',

  // ============ 开关网关、切换 Key ============
  /** 确认弹窗里 Key 的写法：note 是备注，key 是（按隐私设置打码后的）Key */
  keyWithNote: '{note}（{key}）',
  /** error 是失败原因 */
  enableGatewayFailed: '开启网关失败：{error}',
  gatewayNotEnabledTitle: 'API Key 网关未开启',
  enableGatewayTitle: '开启 API Key 网关',
  disableGatewayTitle: '关闭 API Key 网关',
  /** name 是要切换到的 Key（keyWithNote 或 Key） */
  confirmSelectContent:
    '切换到 {name} 前需要先开启网关。开启后会将 Kiro IDE 的 AI 请求端点切换到本地网关。',
  /** name 是列表最上方的 Key（keyWithNote 或 Key），可能为空 */
  confirmEnableContent:
    '开启后会将 Kiro IDE 的 AI 请求端点切换到本地网关，并使用列表最上方的第一个 API Key：{name}',
  confirmDisableContent: '关闭后会停止接管 Kiro IDE 的 AI 请求，并还原官方端点。',
  enableAndUseKey: '开启网关并使用该 API Key',

  // ============ 重启提示 ============
  takeoverEnabledTitle: 'API Key 接管已开启',
  takeoverDisabledTitle: 'API Key 接管已关闭',
  keySwitchedTitle: '当前 API Key 已切换',
  /** name 是切换后的 Key（keyWithNote 或 Key），找不到时为 newApiKey */
  switchedTo: '已切换为 {name}，后续网关请求会立即使用该 Key。',
  newApiKey: '新的 API Key',
  gatewayDisabledNeedRestart:
    'API Key 网关已关闭。Kiro IDE 需要重启后，才会重新加载恢复后的官方端点。',
  gatewayDisabledRestored: 'API Key 网关已关闭，Kiro IDE 的官方端点已经恢复。',
  /** name 是当前 Key（keyWithNote 或 Key） */
  gatewayEnabledWithKey: '已开启网关并将 {name} 设为当前 API Key。',
  gatewayEnabled: 'API Key 网关已开启。',
  /** text 是 gatewayEnabledWithKey 或 gatewayEnabled */
  enabledNeedRestart: '{text} Kiro IDE 需要重启后，才会重新加载本地网关端点。',
  /** text 是 gatewayEnabledWithKey 或 gatewayEnabled */
  enabledMayRestart: '{text} 如当前 IDE 会话未重新连接，可重启后继续使用。',
  restartLeadKey: '当前凭证切换已完成。',
  restartLeadDisabled: 'Kiro IDE 的 AI 请求端点已恢复为官方服务。',
  restartLeadEnabled: 'Kiro IDE 的 AI 请求端点已配置为本地 API Key 网关。',
  restartTipKey: '网关会实时读取当前 Key；重启可让 IDE 当前会话重新建立连接。',
  restartTipGateway: '已经运行的 Kiro IDE 可能仍缓存旧端点，建议现在重启以确保配置完全生效。',
  restartLater: '稍后手动重启',
  restartNow: '立即重启 Kiro IDE',
  restartIdeFailed: '重启 Kiro IDE 失败',

  // ============ 其它本地网关冲突 ============
  conflictTitle: 'Kiro IDE 已被其它本地网关接管',
  conflictLead:
    'Kiro IDE 的 AI 请求端点当前指向下面的本地地址，说明有其它网关或同类工具正在接管：',
  conflictWarning: '强制接管会结束占用这些端口的本地进程，并把端点改写到本应用网关。',
  conflictWarningDesc:
    '其它工具的接管会立即失效；若它以 Kiro IDE 扩展形式运行，扩展进程会一起结束，建议随后重启 IDE。',
  /** ports 是用 listSeparator 连起来的端口号，识别不出时为 unrecognized */
  conflictPorts: '冲突端口：{ports}',
  /** 端口号之间的分隔符 */
  listSeparator: '、',
  unrecognized: '未识别',
  appGatewayPorts: '本应用网关端口：KRS {krs} / CPS {cps}',
  forceTakeover: '强制关闭并接管',
  /** error 是失败原因 */
  forceTakeoverFailed: '强制接管失败：{error}',
  forceTakeoverDone: '已强制接管 Kiro IDE 的 AI 请求端点',

  // ============ 刷新用量 ============
  syncDone: '订阅与额度已同步',
  /** 全部跳过时的原因片段，count 是 Key 数；多段之间用 clauseSeparator 连接 */
  skipInvalidCount: '{count} 个 API Key 凭证已失效',
  skipExhaustedCount: '{count} 个 API Key 额度已用完',
  clauseSeparator: '，',
  /** reasons 是 skipInvalidCount / skipExhaustedCount 连起来的原因 */
  allSkipped: '{reasons}，已全部跳过',
  nothingToRefresh: '没有可刷新的 API Key',
  /** count 是跳过的 Key 数 */
  refreshSkippedSuffix: '，跳过 {count}',
  /** success / failed 是成功 / 失败个数，skipped 是 refreshSkippedSuffix 或空 */
  refreshDone: '用量刷新完成：成功 {success}，失败 {failed}{skipped}',
  refreshAborted: '用量刷新已终止：成功 {success}，失败 {failed}{skipped}',

  // ============ 弹窗：换区、批量查询、网关配置 ============
  regionTitle: '修改所属区域',
  region: '区域',
  regionChangeWarning: '换区后该 Key 已缓存的订阅、额度与积分历史会被清空，需要重新同步。',
  regionRequired: '请选择或填写区域',
  /** region 是新的区域代码 */
  regionChanged: '区域已改为 {region}，已重新同步额度',
  batchQueryFields: 'API Key、邮箱、备注',
  batchQueryPlaceholder: 'ksk_xxxxxxxx\na@gmail.com\n备注里的关键字',
  configTitle: '网关配置',
  krsPort: 'KRS 生成面端口',
  cpsPort: 'CPS 控制面端口',
  portHint: '建议保持默认端口；端口需为 1024–65535 的整数，且 KRS 与 CPS 不能相同。',
  configSaved: '网关配置已保存'
}

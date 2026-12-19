// 简体中文（源语言） · components：通用组件 components/common/*
export default {
  // ============ 通用 ============
  download: '下载',
  downloadFailed: '下载失败',
  /** 并列多项之间的分隔符 */
  listSeparator: '、',
  /** 给名称加引号，name 是分组名等 */
  quoted: '「{name}」',
  /** 名称后面跟数量，label 是按钮文案 */
  labelCount: '{label}（{count}）',
  /** 单独显示的括号数量 */
  parenCount: '（{count}）',
  parenNone: '（无）',
  parenEmpty: '（空）',
  /** entity 是调用方给的条目名称（账号 / Key） */
  noSelection: '没有选中的{entity}',
  confirmDelete: '确认删除',
  clickToCopy: '点击复制',
  refetch: '重新获取',
  credits: '积分',

  // ============ 测活请求记录（TestOutputPanel / ChatAttemptList） ============
  /** n 是第几次请求，从 1 开始 */
  attemptNo: '第 {n} 次',
  /** n 是第几次请求，从 1 开始 */
  attemptViewTip: '查看第 {n} 次请求的完整返回',
  attemptCancelled: '已中止',
  attemptNoResponse: '无响应',
  attemptNoProfileArn: '不带 profileArn',

  // ============ 发现新版本（UpdateAvailableModal / stores/update） ============
  updateTitle: '发现新版本',
  updateAvailable: '有新版本可以更新',
  /** date 是格式化后的发布时间 */
  updatePublishedAt: '发布于 {date}',
  updateNotes: '更新说明',
  updateGithubTip: '在 GitHub 查看发布页并手动下载',
  updateGithubAria: '在 GitHub 查看发布页',
  updateLater: '稍后再说',
  updateStart: '开始更新',
  /** n 是秒数 */
  updateEtaSeconds: '约 {n} 秒',
  /** n 是分钟数 */
  updateEtaMinutes: '约 {n} 分钟',
  updatePhaseDownloading: '正在下载更新',
  updatePhaseVerifying: '正在校验安装包',
  updatePhaseReady: '下载完成',
  updatePhaseInstalling: '正在启动安装程序',
  updateFailed: '更新失败',
  updatePhasePreparing: '准备更新',
  updateInstallHintMac:
    '点击「安装并重启」后本应用会先退出，再打开系统安装器；按向导装完关闭安装器，应用会自动重新打开。',
  updateInstallHintWindows: '点击「安装并重启」后本应用会先退出，再打开安装向导；装完在最后一页勾选运行即可。',
  updateInstallHintLinux: '点击「安装并重启」后本应用会先退出，用新版本替换当前的 AppImage 并自动重新启动。',
  updateTotalSize: '总大小',
  updateSizeLoading: '获取中…',
  updateReceived: '已下载',
  updateSpeed: '速度',
  updateRemaining: '剩余',
  updateHashCheck: 'SHA-256 校验',
  updateHashMatched: '一致',
  updateHashMismatch: '不一致',
  updateGithubHashCopied: 'GitHub 的 SHA-256 已复制',
  updateLocalFile: '本地文件',
  updateLocalHashCopied: '本地文件的 SHA-256 已复制',
  updateQuitting: '本应用正在退出，请稍候…',
  updateVerifyingHint: '正在核对安装包的 sha256，确保文件完整、未被篡改。',
  updateManualDownload: '手动下载',
  updateCancel: '取消更新',
  updateInstall: '安装并重启',
  updateCheckFailed: '检查更新失败，请稍后再试',
  updateInstallFailed: '启动安装失败',

  // ============ 批量获取模型（BatchModelsModalBase） ============
  // noun 是调用方给的条目名词（账号 / Key）；gap 在名词以英文字母开头时是一个空格，否则为空，
  // 只用于中文里「个 Key」这种中英文之间的留白，其他语言可以不用
  batchModelsTitle: '批量获取模型',
  /** 批量获取模型 / 生成 API Key / 生成订阅链接弹窗底部的并发输入框前缀 */
  batchConcurrency: '并发',
  noModelsReturned: '官方没有返回任何可用模型',
  batchModelsRetryFailed: '重试失败项',
  batchModelsStart: '开始获取',
  modelCount: '模型数量',
  modelList: '模型列表',
  /** count 是条目数，noun / gap 见上 */
  batchModelsCopyTitle: '复制到剪贴板（{count}个{gap}{noun}）',
  /** kind 是 txt / xlsx，count 是条目数，noun / gap 见上 */
  batchModelsDownloadTitle: '下载 {kind}（{count}个{gap}{noun}）',
  /** order 是字段顺序，如「邮箱 → 模型数量 → 模型列表」 */
  batchModelsCopyTip: '选择要复制的字段，按 {order} 的顺序排列。',
  /** order 是字段顺序，如「邮箱 → 模型数量 → 模型列表」 */
  batchModelsExportTip: '选择要导出的字段，按 {order} 的顺序排列。',
  /** count 是条目数，noun / gap 见上 */
  batchModelsCopied: '已复制 {count} 个{gap}{noun}{gap}的模型列表到剪贴板',
  /** count 是条目数，noun / gap 见上 */
  batchModelsExported: '已导出 {count} 个{gap}{noun}{gap}的模型列表',
  /** 导出文件名：prefix 如 models-，count 是条目数，stamp 是时间戳，ext 是 txt / xlsx */
  batchModelsFilename: '{prefix}{count}个-{stamp}.{ext}',
  /** count 是条目总数，noun / gap 见上 */
  batchModelsTotal: '共 {count} 个{gap}{noun}',
  batchModelsOk: '成功 {count}',
  batchModelsFail: '失败 {count}',
  batchModelsPending: '未获取 {count}',
  /** current 是正在获取第几个，total 是总数 */
  batchModelsProgress: '正在获取 {current}/{total}',
  batchModelsFilterLabel: '按模型数量',
  batchModelsFilterAll: '全部（{count}）',
  /** n 是模型数量，count 是这一档的条目数 */
  batchModelsFilterCount: '{n} 个模型（{count}）',
  batchModelsFilterFail: '获取失败（{count}）',
  batchModelsWaiting: '等待获取',
  batchModelsRunning: '获取中',
  /** count 是模型数量 */
  batchModelsModelCount: '{count} 个模型',
  batchModelsMoreFormats: '更多下载格式',
  batchModelsDownloadTxt: '下载 txt（{count}）',
  batchModelsDownloadXlsx: '下载 xlsx（{count}）',
  batchModelsCopyToClipboard: '复制到剪贴板（{count}）',
  batchModelsAborting: '正在中止',
  batchModelsAbort: '中止',

  // ============ 测活响应（TestOutputPanel） ============
  testViewBrief: '精简（只留前 3 帧文本）',
  testViewAll: '全部事件帧',
  /** count 是省略的帧数，type 是事件类型，fields 是出现过的字段列表 */
  testOmittedFrames: '省略其余 {count} 帧 {type}（所有文本帧出现过的字段：{fields}）',
  /** count 是请求次数，result 是下面几条「最后一次…」之一 */
  testSummaryMulti: '共 {count} 次请求，{result}',
  testSummarySuccess: '最后一次成功',
  testSummaryCancelled: '最后一次被中止',
  /** error 是失败原因 */
  testSummaryError: '最后一次失败：{error}',
  testUnknownReason: '未知原因',
  testCopied: '完整响应已复制（JSON）',
  testPanelTitle: '响应结果',
  testViewRaw: '查看完整响应',
  testRawTitle: '官方完整返回',
  testRequestHeaders: '请求头',
  testHideAuth: '隐藏 Authorization',
  testShowAuth: '显示完整 Authorization',
  testNoResponseNote: '没有收到官方的响应（网络错误、超时，或在响应前就中止了），以上是本地的错误信息。',
  testResponseHeaders: '响应头',
  testResponseBody: '响应体',
  /** count 是事件帧数 */
  testFrames: '事件帧（共 {count} 帧）',
  /** count 是事件帧数 */
  testFramesTruncated: '事件帧（共 {count} 帧，已截断）',
  testNoFrames: '连接成功，但官方一帧事件都没有返回。',
  testTruncatedNote: '事件太多，只保留了前面一部分；这不影响上面的回复文本。',
  testCopyJson: '复制完整 JSON',

  // ============ 分组（GroupGrid / GroupManageModal / GroupPickerModal / GroupPanel） ============
  // entity 是调用方给的条目名称（账号 / Key）
  groupDelete: '删除分组',
  /** name 是分组名 */
  groupDeleteConfirm: '确认删除分组「{name}」？',
  groupRename: '编辑分组名称',
  groupManage: '管理分组',
  groupNewPlaceholder: '新建分组名称',
  groupNamePlaceholder: '分组名称',
  /** name 是分组名 */
  groupAdded: '已添加分组「{name}」',
  /** name 是分组名 */
  groupExists: '分组「{name}」已存在',
  /** label 是下面的 groupSelectedLabel 或 groupNamedLabel */
  groupRemoveConfirm: '确认删除{label}？',
  /** label 同上，count 是其下的条目数 */
  groupRemoveConfirmItems: '确认删除{label}？其下 {count} 个{entity}会变为未分组，{entity}本身不会被删除。',
  /** count 是分组数 */
  groupSelectedLabel: '选中的 {count} 个分组',
  /** name 是分组名 */
  groupNamedLabel: '分组「{name}」',
  /** count 是删除的分组数 */
  groupDeleted: '已删除 {count} 个分组',
  groupRenamed: '已修改分组名称',
  /** count 是选中的分组数，items 是其下的条目数 */
  groupCheckedSummary: '已选 {count} 个分组，共 {items} 个{entity}',
  groupManageHint: '点击分组勾选，长按可拖动排序，右键或右侧三点可改名 / 删除',
  groupInvert: '反选',
  groupBatchDeleteTitle: '批量删除分组',
  groupBatchDelete: '批量删除',
  groupEmptyManage: '还没有分组，先在上面新建一个',
  /** count 是条目数 */
  groupPickerTitle: '设置分组（{count}个{entity}）',
  /** count 是条目数 */
  groupUnassigned: '已将 {count} 个{entity}移出分组',
  /** count 是条目数，names 是分组名列表 */
  groupAssigned: '已将 {count} 个{entity}设置为 {names}',
  groupUnassign: '移出分组',
  /** count 是条目数 */
  groupUnassignConfirm: '确认将所选 {count} 个{entity}移出分组？{entity}本身与分组都不会被删除。',
  /** count 是条目数 */
  groupUnassignCount: '移出分组（{count}）',
  /** count 是选中的分组数 */
  groupSaveCount: '保存（{count}）',
  /** count 是条目数 */
  groupPickerTip: '可多选。保存后，所选 {count} 个{entity}的分组会替换为选中的这些分组。',
  groupEmptyPicker: '还没有分组，点左下角「管理分组」新建',
  groupPanelTitle: '分组',
  groupPanelManage: '管理',
  groupPanelHint: '点击分组按其筛选，可多选',
  groupEmptyPanel: '还没有分组，点右上角「管理」新建',
  groupUngrouped: '未分组',
  /** count 是命中的条目数 */
  groupMatched: '命中 {count} 个{entity}',
  groupClearFilter: '清除分组筛选',

  // ============ 批量备注（BatchNoteModal） ============
  noteSet: '设置备注',
  noteBatchSet: '批量设置备注',
  noteSingleTip: '留空则清空该{entity}的备注。',
  /** count 是条目数 */
  noteBatchTip: '将覆盖所选 {count} 个{entity}的备注；留空则清空这些{entity}的备注。',
  notePlaceholder: '例如：主力号 / 待观察 / 某渠道',

  // ============ 批量查询（BatchQueryModal / BatchQueryTag） ============
  batchQueryTitle: '批量查询',
  batchQueryReadClipboardFailed: '读取剪贴板失败',
  batchQueryClipboardEmpty: '剪贴板是空的',
  /** limit 是上限，count 是超出的个数 */
  batchQueryOverflowWarning: '超出 {limit} 个上限，后面的 {count} 个未参与查询',
  /**
   * fields 是参与匹配的字段，limit 是上限。
   * 句中的两处「， 」「。 」后的空格是原模板换行渲染出来的，保留以保证界面不变
   */
  batchQueryTip:
    '一行一个关键字，在{fields}里模糊匹配（包含即可、不区分大小写）， 命中任意一行就会显示。整行就是一个关键字，行内的空格、逗号等都算关键字的一部分。 一次最多 {limit} 个，会和上方的搜索、状态、筛选条件一起生效。',
  batchQueryPlaceholder: 'a@gmail.com\n备注里的关键字',
  /** count 是插槽（加粗的数字） */
  batchQueryRecognized: '已识别 {count} 个关键字（空行已忽略、重复已合并）',
  /** count 是超出上限的个数，接在上一句后面 */
  batchQueryOverflow: '，超出上限 {count} 个',
  batchQueryPaste: '粘贴',
  batchQuerySubmit: '查询',
  /** count 是关键字个数 */
  batchQuerySubmitCount: '查询 {count} 个',
  /** hits 是有结果的关键字数，total 是关键字总数 */
  batchQueryTag: '批量查询：{hits} / {total} 个关键字有结果',
  /** count 是未找到的关键字数 */
  batchQueryMissingCopied: '已复制 {count} 个未找到的',
  /** count 是未找到的关键字数 */
  batchQueryCopyMissing: '复制未找到（{count}）',

  // ============ 关闭窗口（CloseConfirmModal） ============
  closeTitle: '关闭窗口',
  closeQuestion: '关闭窗口后要如何处理？',
  closeHint: '可以在「设置 - 系统托盘」里固定这个行为，不再每次询问。',
  closeQuit: '退出程序',
  closeMinimize: '最小化到托盘',

  // ============ 筛选面板（ItemFilterPanel / DateRangeFilter） ============
  filterSubscription: '订阅',
  filterUsage: '使用量 (%)',
  filterCredit: '总积分',
  filterCreditTip: '按总积分筛选：基础额度 + 奖励额度的上限合计，不是剩余积分，也不是已用积分',
  filterRemaining: '剩余积分',
  filterRemainingTip: '按剩余积分筛选：总积分 − 已用积分',
  filterResetDays: '重置剩余',
  filterCreatedAt: '导入时间',
  filterReset: '重置筛选',
  dateStart: '开始时间',
  dateEnd: '结束时间',

  // ============ 展示形态（DisplayModeSelect） ============
  displayCard: '卡片模式',
  displayCompact: '卡片紧凑模式',
  displayList: '列表模式',

  // ============ 模型（ModelListModal / ModelCascader） ============
  modelListTitle: '可用模型',
  /** count 是模型数量 */
  modelListCount: '{count} 个',
  modelListLoading: '正在向 Kiro 官方查询可用模型…',
  modelListFailed: '查询失败',
  modelRate: '积分倍率',
  modelInput: '输入',
  modelOutput: '输出',
  modelEfforts: '推理档位',
  /** count 是档位个数 */
  modelEffortCount: '{count} 个档位',
  modelEffortDefault: '默认',
  modelEffortNone: '不支持',
  /** level 是推理档位名，如 high */
  modelEffortDefaultLevel: '{level}（默认）',
  modelSelectPlaceholder: '选择模型',

  // ============ 路径菜单（PathMenu） ============
  pathCopied: '路径已复制',
  pathCopy: '复制路径',
  pathReveal: '打开所在目录',

  // ============ 隐私打码（PrivacyToggleButton） ============
  privacyOn: '隐私打码中',
  privacyOff: '隐私打码',
  privacyFields: '打码内容',
  privacyRestoreDefault: '恢复默认',
  privacySettings: '设置打码内容',

  // ============ 区域（RegionSelect） ============
  regionCustom: '自定义',
  regionCustomOption: '-- 自定义 --',
  regionCustomPlaceholder: '自定义区域，如 cn-north-1',

  // ============ 回收站（TrashToggle） ============
  trashBack: '返回列表',
  trash: '回收站',
  /** count 是回收站里的条目数 */
  trashAria: '回收站，{count} 项',
  /** count 是回收站里的条目数 */
  trashCount: '回收站（{count}）'
}

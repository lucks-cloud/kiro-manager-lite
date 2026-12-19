// 简体中文（源语言） · relay：大模型网关下的 API反代
//   views/RelayView.vue、components/relay/*、stores/relay.ts，
//   以及 components/proxy/ClientSetupPanel.vue 里与 API反代有关的文案（面板其余文案沿用 proxy 命名空间）
export default {
  closeRelay: '关闭 API 反代',
  closeConfirm: '将还原所有通过 API 反代接入的命令行和桌面客户端，包括接入其他供应商的客户端。部分应用可能需要退出。供应商和本地反代配置会保留。',
  closed: 'API 反代已关闭，已还原 {count} 个客户端',
  closeFailed: '部分客户端还原失败，服务仍在运行。请检查后重试。',
  // ---- RelayView：供应商列表 ----
  title: 'API反代',
  intro: '客户端里写的是本机转发地址和本应用生成的 Key，请求经本应用原样转给供应商：不做协议转换，供应商的真实 Key 不写进客户端，每个请求都记日志。',
  connectedClients: '已接入客户端',
  latencyResult: '测速结果',
  updatedAt: '上次更新',
  untested: '尚未测速',
  addProvider: '添加供应商',
  /** name 是当前供应商名 */
  currentProviderTag: '当前供应商：{name}',
  /** 供应商卡片上标记当前供应商的小标签 */
  currentBadge: '当前',
  emptyProviders: '还没有供应商。添加一个第三方模型供应商（中转站），再一键写入下方的客户端。',
  setCurrent: '设为当前',
  testLatency: '测速',
  /** count 是模型数 */
  modelCount: '{count} 个模型',
  noModels: '未配置模型',
  /** 测速结果，ms 是毫秒数 */
  latencyMs: '{ms}ms',
  latencyUnreachable: '不通',
  /** 测速结果的悬停提示，url 是测的地址，status 是 HTTP 状态码 */
  latencyDetailOk: '{url} · HTTP {status}',
  /** 测速结果的悬停提示，url 是测的地址，error 是失败原因 */
  latencyDetailFailed: '{url} · {error}',
  latencyFailed: '测速失败',
  /** name 是供应商名 */
  currentSet: '已将「{name}」设为当前供应商',
  /** name 是供应商名；有客户端接的是别的供应商时用这一条 */
  currentSetReapply: '已将「{name}」设为当前供应商。已写入其他供应商的客户端不会跟着变，需要的话对它们重新「写入当前供应商」。',
  /** name 是供应商名 */
  deleteConfirmTitle: '删除供应商「{name}」？',
  deleteConfirmContent:
    '只删除本应用里保存的供应商信息。已写入客户端的配置不会自动撤销，但接着它的客户端之后的请求会失败；需要的话在下方对相应客户端点「还原」，或改接别的供应商。',
  /** name 是供应商名 */
  providerDeleted: '已删除「{name}」',

  // ---- RelayProviderModal：新建 / 编辑供应商 ----
  addProviderTitle: '添加供应商',
  /** name 是供应商名 */
  editProviderTitle: '编辑「{name}」',
  fieldName: '名称',
  namePlaceholder: '例如：Claude 官方',
  notePlaceholder: '例如：公司专用账号',
  fieldWebsite: '官网链接',
  websitePlaceholder: 'https://example.com（可选）',
  apiKeyPlaceholder: '供应商提供的 API Key',
  fieldBaseUrl: '请求地址',
  baseUrlHint:
    '填供应商给的接口地址，带不带 /v1 都可以，本机转发时按协议自动换算。这里的地址和 Key 只在本应用里用，不写进客户端。',
  fieldProtocols: '支持的协议',
  protocolsHint:
    '大多数中转站三种协议都支持。协议决定哪些客户端能写入：Claude 系要 Anthropic，Codex 要 OpenAI Responses，VS Code 等要 OpenAI Chat。',
  fieldModels: '模型列表',
  fetchModels: '获取模型列表',
  addModel: '手动添加',
  modelsHint:
    '写入客户端时，显示名会自动加上 kml 前缀，请求仍使用实际模型 ID。获取模型列表并应用选择后，系统会根据 models.dev 和本机 Kiro 模型列表自动填写空白参数，请核对。未填写的上下文窗口和输出上限分别按 200K 和 64K 处理。未选择思考等级时，客户端不会显示档位菜单。拖动左侧手柄可排序。',
  modelsEmpty: '还没有模型。点「获取模型列表」从供应商拉取，或点「手动添加」逐个填写。',
  colDisplayName: '显示名',
  colModelId: '实际请求模型',
  colContextWindow: '上下文窗口',
  colEfforts: '思考等级',
  displayNamePlaceholder: '例如：Claude Sonnet 4.5',
  modelIdPlaceholder: '例如：claude-sonnet-4.5',
  contextWindowPlaceholder: '例如：128000',
  effortsNotSet: '未设置',
  dragToSort: '拖动排序（选中手柄后也可以用上下方向键）',
  /** row 是第几行，从 1 开始 */
  modelRowMissingId: '模型列表第 {row} 行没有填实际请求模型',
  /** row 是第几行，从 1 开始，model 是重复的实际请求模型 */
  modelRowDuplicate: '模型列表第 {row} 行的「{model}」和前面的行重复了',
  colMaxOutput: '输出上限',
  colImages: '图片',
  maxOutputPlaceholder: '例如：64000',
  gptWindowHint: '中转站的 GPT 多来自 ChatGPT 订阅，窗口只有 272K。窗口写大了客户端不会提前压缩，等上游拒收时这一轮会失败；确认这家支持更大窗口再这样填。',
  /** added 是新加入的模型数，removed 是移除的模型数 */
  pickApplied: '已加入 {added} 个、移除 {removed} 个模型',
  pickerTitle: '选择模型',
  pickerLead: '勾选的模型会加入列表，取消勾选会从列表中移除。',
  pickerRefresh: '重新获取',
  pickerSearch: '搜索模型…',
  pickerSelectAll: '全选',
  pickerSelectNone: '全不选',
  /** selected 是已勾选数，total 是总数 */
  pickerCount: '已选 {selected} / 共 {total}',
  pickerMetaLoading: '正在查询上下文等参数',
  pickerOnlySelected: '只看已选',
  pickerFetching: '正在获取…',
  pickerNoMatch: '没有匹配的模型',
  pickerNotInProvider: '不在供应商列表中',
  pickerFromProvider: '供应商返回的模型',
  pickerApply: '应用',
  metaFailed: '查询模型资料失败',
  metaSourceKiro: '本机 Kiro 模型列表',
  metaReasoning: '推理',
  metaImage: '图片',
  metaTextOnly: '只收文字',
  /** 选择器摘要的悬停提示，n 是带千分位的 token 数 */
  metaContext: '上下文 {n}',
  /** n 是带千分位的 token 数 */
  metaOutput: '输出 {n}',
  /** levels 是逗号分隔的思考等级 */
  metaEfforts: '思考等级 {levels}',
  metaReasoningToggle: '推理（只有开关，没有档位）',
  /** source 是资料来源 */
  metaSource: '来源 {source}',
  /** source 是资料来源，count 是参与统计的托管条目数 */
  metaSourceConsensus: '来源 {source}（查不到原厂条目，按 {count} 家托管条目的常见值，请核对）',
  /** error 是失败原因，at 是旧资料的获取时间 */
  metaDevStale: 'models.dev 资料这次没更新（{error}），用的是 {at} 的旧资料',
  /** error 是失败原因 */
  metaDevMissing: 'models.dev 资料没拿到（{error}），只能从本机 Kiro 模型列表查',
  /** count 是供应商返回的模型数 */
  fetchModelsResult: '供应商返回 {count} 个模型，在弹出的列表里勾选要用的',
  fetchModelsEmpty: '供应商没有返回模型，可以点「手动添加」逐个填写',
  /** error 是失败原因 */
  fetchModelsError: '获取失败：{error}',
  fetchModelsFailed: '获取模型失败',
  fieldDefaultModel: '默认模型',
  /** model 是列表里的第一个模型 */
  defaultModelPlaceholder: '不选则用列表第一个（{model}）',
  defaultModelHint: '写进客户端的默认模型，客户端里仍可切换到列表里的其他模型。',
  nameRequired: '请填写名称',
  apiKeyRequired: '请填写 API Key',
  baseUrlRequired: '请填写请求地址',
  baseUrlInvalid: '请求地址要以 http:// 或 https:// 开头',
  websiteInvalid: '官网链接要以 http:// 或 https:// 开头',
  protocolsRequired: '至少勾选一种协议',
  /** name 是供应商名 */
  providerAdded: '已添加「{name}」',
  /** name 是供应商名 */
  providerSaved: '已保存「{name}」',

  // ---- stores/relay.ts ----
  loadFailed: '读取供应商失败',
  saveFailed: '保存失败',
  deleteFailed: '删除失败',
  setCurrentFailed: '设置失败',

  // ---- ClientSetupPanel：API反代页的接入面板 ----
  clientsHint:
    '点卡片查看配置文件位置与写入 / 还原操作。写入的是本机转发地址、这个客户端专用的本机 Key 和当前供应商的模型；一个客户端同一时间只接一方（本地反代或某个供应商），后写入的覆盖先写入的，「还原」回到最初的原始配置。',
  currentProvider: '当前供应商',
  applyCurrent: '写入当前供应商',
  selectProviderFirst: '先在上方添加或选择一个供应商',
  /** 列举客户端能用的几种协议时的连接词，如「Anthropic 或 OpenAI Chat」 */
  protocolOr: ' 或 ',
  // 客户端卡片的状态。*Short 是卡片右上角的短角标，其余是完整说法（悬停提示、详情弹窗、卡片第三行）
  /** 本地反代页：客户端接的是 API反代的供应商，name 是供应商名 */
  badgeOnRelay: '已接入 API反代：{name}',
  badgeOnRelayShort: 'API反代',
  badgeOnCurrent: '已接入当前供应商',
  badgeNoProvider: '未选择供应商',
  badgeUnsupported: '当前供应商不支持',
  badgeUnsupportedShort: '不支持',
  /** name 是客户端现在接的供应商名 */
  badgeOnOther: '已接入其他供应商：{name}',
  badgeOnOtherShort: '其他供应商',
  badgeOnLocal: '已接入本地反代',
  badgeOnLocalShort: '本地反代',
  /** protocols 是客户端能用的协议，用 protocolOr 连起来 */
  needsProtocolShort: '需要 {protocols} 协议',
  /** name 是客户端名，protocols 同上，provider 是当前供应商名 */
  needsProtocol: '{name} 需要 {protocols} 协议，当前供应商「{provider}」没有勾选。如果供应商其实支持，编辑供应商勾选对应协议即可。',
  // 写入确认这一步的说明，name 是客户端名，provider 是供应商名
  confirmApply: '把本机转发地址、{name} 专用的本机 Key 和当前供应商「{provider}」的模型写进 {name} 的本地配置文件，请求经本应用转给供应商。原文会完整备份，随时可以还原。',
  /** 本地反代页：客户端现在接的是 API反代 */
  confirmOverwriteRelay: '{name} 现在接的是 API反代「{provider}」，写入后改为本地反代。',
  confirmOverwriteLocal: '{name} 现在接的是本地反代，写入后改为当前供应商。',
  confirmOverwriteOther: '{name} 现在接的是供应商「{provider}」，写入后改为当前供应商。',
  confirmApplyCodexAppProvider:
    '桌面版只认全局默认 provider，所以会改 ~/.codex/config.toml 的 model / model_provider，不带 --profile 的 codex 命令也会跟着用这个供应商。',
  confirmApplyClaudeApp: '打开 Claude 桌面版的 3P 模式，推理端点从 api.anthropic.com 换成本机转发地址，由本应用转给当前供应商。',
  confirmApplyVscodeEndpoints: '在 chatLanguageModels.json 里加一组自定义端点，你已有的其它分组原样保留。',
  confirmApplyDeepseekAppModel: '同时把默认模型指到当前供应商，否则它仍走内置路由、发消息会报缺少 API Key。',
  confirmApplyQoderProviders: '在 settings.json 里加入一组自定义提供方（带本机 Key），插件开关和你自己加的提供方原样保留。',
  confirmApplyKimi: '在 config.toml 里加入一个自定义供应商（带本机 Key）和模型配置，Kimi 自己的供应商和默认模型原样保留。',
  confirmApplyZcode: '在 provider_config.json 里加入一个自定义供应商（带本机 Key）和模型配置，你自己加的供应商原样保留。',
  confirmApplyWorkbuddy: '在 models.json 里加入当前供应商的模型（带本机 Key），你在设置页加的自定义模型原样保留。',
  // 写入成功后的「重启才生效」提示（与本地反代那套对应，不点名 Kiro）
  restartHintKiroIde: '重启 Kiro IDE 后，模型名带 kml 前缀，说明中显示供应商。对话、代码上下文和工具结果会发送给该供应商，登录和用量仍由 Kiro 提供。',
  restartHintVscode: '在 Chat 的模型选择器里选当前供应商的模型即可；没出现就重启一下 VS Code。',
  restartHintWorkbuddy: 'WorkBuddy 会自动重新加载，在模型选择器里选当前供应商的模型即可；没出现就重启一下。',
  restartHintQoder: '重启 Qoder CN 后，在模型选择器里选当前供应商的模型即可；需要已登录且账号允许使用自定义模型。',
  restartHintZcode: 'ZCode 会自动重新加载，在模型选择器里选当前供应商的模型即可；没出现就重启一下。',
  restartHintKimi: '配置只在启动时读取，重启 Kimi Code 后在模型选择器里选当前供应商的模型即可。',

  // ---- RelayLogCard：请求日志 ----
  /** count 是日志条数 */
  logCount: '（{count} 条）',
  logsHint:
    '所有接到 API反代的客户端都经本机转发，每个请求一条：状态码、耗时、输入 / 输出 / 缓存读写 token。输入按 Anthropic 的口径计未命中缓存的部分（OpenAI 系给的总输入已减掉缓存）；供应商的响应里没有用量时 token 记为空。实时更新，最多保留 1000 条。',
  noLogs: '还没有请求。把客户端接到供应商并发一条消息，这里马上就能看到。',
  colClient: '客户端',
  colProvider: '供应商',
  colCacheRead: '缓存读取',
  colCacheWrite: '缓存写入',
  cacheHitRate: '缓存命中率',
  logsLoadFailed: '读取日志失败',
  logsClearConfirmTitle: '清空 API反代的请求日志？',
  logsClearConfirmContent: '清空 API反代的请求记录与累计统计。',
  logsClearFailed: '清空失败',
  logsCleared: '已清空',

  // ---- 本机转发服务（RelayView）与请求日志详情（RelayLogCard） ----
  serverLabel: '本机转发',
  serverRunning: '运行中',
  serverStopped: '未启动',
  serverIdle: '添加供应商后自动启动',
  serverStart: '重新启动',
  serverStartFailed: '本机转发服务启动失败',
  changePort: '修改端口',
  changePortTitle: '本机转发端口',
  portLabel: '端口',
  portHint: '只监听 127.0.0.1。和本地反代的端口不能相同。',
  /** count 是接着 API反代的客户端数 */
  portChangedWarn: '有 {count} 个客户端接着 API反代，它们的配置里写的是旧端口，改完后需要逐个重新写入。',
  /** port 是新端口 */
  portSaved: '本机转发已改用端口 {port}',
  /** port 是新端口，count 是要重新写入的客户端数 */
  portSavedReapply: '本机转发已改用端口 {port}，请对 {count} 个已接入的客户端重新「写入当前供应商」',
  protocolModels: '模型列表',
  protocolOther: '其他接口',
  firstByte: '首字节',
  /** ms 是收到供应商响应头的毫秒数 */
  firstByteInline: '（首字节 {ms}ms）',
  colRequest: '请求',
  streamYes: '流式',
  streamNo: '非流式',
  transferSize: '数据量',
  usageLabel: '用量',
  usageMissing: '供应商的响应里没有用量数据，这条请求的 token 无法统计',
}

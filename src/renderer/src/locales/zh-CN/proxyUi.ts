// 简体中文（源语言） · proxyUi：本地反代的弹窗与 store：components/proxy/*、stores/proxy.ts
export default {
  // ---- stores/proxy.ts ----
  fetchModelsFailed: '拉取模型失败',
  /** count 是拉到的模型数 */
  fetchModelsDone: '已拉取 {count} 个模型',
  saveFailed: '保存失败',
  startFailed: '启动失败',
  /** url 是反代的根地址，如 http://127.0.0.1:8080 */
  proxyStarted: '本地反代已启动：{url}',
  stopFailed: '停止失败',
  proxyStopped: '本地反代已停止',
  clearFailed: '清空失败',
  resetFailed: '重置失败',
  statsReset: '统计已清零',
  /** 写入客户端配置失败的兜底文案 */
  applyClientFailed: '写入失败',
  /** 还原客户端配置失败的兜底文案 */
  restoreClientFailed: '还原失败',

  // ---- ProxyEndpointsModal ----
  apiEndpoints: 'API 端点',
  adminApi: '管理 API（需要 API Key）',
  /** 示例请求体里发给模型的一句话 */
  samplePrompt: '用一句话介绍你自己',
  endpointOpenAi: 'OpenAI 兼容',
  endpointClaude: 'Claude 兼容',
  endpointCountTokens: 'Token 计数',
  endpointModels: '模型列表',
  endpointGemini: 'Gemini 兼容',
  endpointGeminiModels: 'Gemini 模型',
  endpointHealth: '健康检查',
  endpointAdminStats: '详细统计',
  endpointAdminAccounts: '账号列表',
  endpointAdminLogs: '请求日志',
  curlCopied: 'curl 命令已复制',
  proxyNotRunning: '本地反代还没启动，先打开上面的开关',
  invalidJsonBody: '请求体不是合法的 JSON',
  requestFailed: '请求失败',
  copyCurl: '复制 curl',
  simulateRequest: '模拟请求',
  /** icon 处是「发送」图标（插槽） */
  endpointPlaceholder: '点左侧任意端点查看请求，点 {icon} 直接发一次',
  send: '发送',
  requestBody: '请求体',
  getNoBody: 'GET 请求没有请求体，直接发送即可。',
  response: '响应',
  fullResponseCopied: '完整响应已复制',
  responseCopied: '响应已复制',
  waitingResponse: '等待响应…',
  notSent: '还没有发送',
  responseTruncated: '响应太长，只显示了前 100 万字符；右上角复制的是完整内容。',

  // ---- ProxyKeysModal ----
  keysTitle: 'API Key 管理',
  loadKeysFailed: '读取 API Key 失败',
  addFailed: '添加失败',
  /** name 是 Key 的名称 */
  keyAdded: '已添加「{name}」',
  unlimited: '不限',
  name: '名称',
  quota: '额度',
  requests: '请求',
  enabledColumn: '启用',
  actions: '操作',
  operationFailed: '操作失败',
  /** name 是 Key 的名称 */
  useKeyConfirmTitle: '使用「{name}」？',
  /** 「原默认 Key」是主进程给降级的旧默认 Key 起的名字（src/main/proxyKeys.ts） */
  useKeyConfirmContent:
    '它会成为当前使用的 Key（页面上显示、一键写入客户端的就是它）；原来的 Key 转为自定义 Key「原默认 Key」，仍然可用。名称、额度与用量统计都跟着各自的密钥走。已一键写入过的客户端需要重新写入一次。',
  useThisKey: '使用该 Key',
  setDefaultFailed: '设置失败',
  /** name 是 Key 的名称 */
  switchedToKey: '已切换为使用「{name}」',
  /** name 是 Key 的名称 */
  deleteKeyTitle: '删除「{name}」',
  deleteKeyContent: '删除后使用这个 Key 的客户端会立即被拒绝，它的用量统计也会一起删除。',
  deleteFailed: '删除失败',
  deleted: '已删除',
  /**
   * 1 万以上的 token 数。n 是以万为单位的数（1 位小数）；
   * short 是按当前语言的紧凑写法（如 15K、12.3M），不用万作单位的语言改用它
   */
  compactTenThousand: '{n} 万',
  /** 1 亿以上的 token 数。n 是以亿为单位的数（2 位小数）；short 同上 */
  compactHundredMillion: '{n} 亿',
  nameRequired: '请填写名称',
  saved: '已保存',
  /** name 是 Key 的名称 */
  resetUsageConfirmTitle: '清空「{name}」的用量统计？',
  resetUsageConfirmContent: '总计、按模型、每日统计和明细都会清零；有额度的 Key 会重新从 0 开始计。',
  model: '模型',
  inputTokens: '输入 tokens',
  outputTokens: '输出 tokens',
  credits: '积分',
  time: '时间',
  protocol: '协议',
  input: '输入',
  output: '输出',
  duration: '耗时',
  /** count 是天数 */
  lastDays: '最近 {count} 天',
  inUse: '当前使用',
  disabledTag: '已停用',
  newNamePlaceholder: '例如：给 Cherry Studio 用（留空自动命名）',
  creditLimit: '积分额度',
  creditLimitPlaceholder: '不填或 0 为不限',
  addKey: '添加 Key',
  /** count 是 Key 的个数 */
  allKeys: '全部 API Key（{count}）',
  stats: '统计',
  keyInUseTip: '正在使用这个 Key',
  keyDisabledTip: '已停用的 Key 不能使用，请先启用',
  defaultKeyUndeletable: '当前使用的 Key 不能删除，可以在外面重新生成',
  noKeys: '还没有 API Key，在上面添加一个',
  resetUsage: '清空统计',
  totalRequests: '总请求',
  /** count 是失败的请求数 */
  failedCount: '失败 {count}',
  totalCredits: '总积分',
  /** value 是额度（已格式化的积分或「不限」） */
  quotaValue: '额度 {value}',
  dailyStats: '每日统计',
  noUsage: '还没有用量',
  /** 折线图悬停提示，value 是加粗的请求数（插槽） */
  tooltipRequests: '请求 {value}',
  /** 折线图悬停提示，value 是加粗的积分（插槽） */
  tooltipCredits: '积分 {value}',
  /** 折线图悬停提示，input / output 是输入 / 输出 token 数 */
  tooltipTokens: 'tokens 入 {input} / 出 {output}',
  byModel: '按模型',
  /** count 是明细条数 */
  usageHistory: '用量历史（{count}）',
  /** name 是 Key 的名称 */
  editKeyTitle: '编辑「{name}」',
  editNamePlaceholder: '例如：给 Cherry Studio 用',
  creditLimitExtra: '不填或填 0 表示不限；已用积分达到额度后，这个 Key 的请求返回 429'
}

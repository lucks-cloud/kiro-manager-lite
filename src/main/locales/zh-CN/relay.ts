// 简体中文（源语言） · relay：API反代（第三方模型供应商，经本机转发）：relayProviders / relayServer / proxyClients 的写入
export default {
  // ---- relayProviders.ts：保存供应商时的校验 ----
  nameRequired: '请填写供应商名称',
  apiKeyRequired: '请填写 API Key',
  apiKeyInvalid: 'API Key 不能包含换行、制表符等控制字符',
  baseUrlRequired: '请填写请求地址',
  baseUrlInvalid: '请求地址必须是以 http:// 或 https:// 开头的网址',
  websiteUrlInvalid: '官网链接必须是以 http:// 或 https:// 开头的网址',
  /** model 是用户选的默认模型 id */
  defaultModelNotInList: '默认模型 {model} 不在模型列表里',
  providerNotFound: '找不到这个供应商，可能已被删除',
  // ---- 一键写入 ----
  noCurrentProvider: '还没有选中供应商，请先在供应商列表里选一个',
  /** name 是供应商名称 */
  noModels: '供应商「{name}」还没有模型，请先获取或填写模型列表',
  /** name 是供应商名称，client 是客户端名称，protocols 是客户端能用的协议（如 Anthropic / OpenAI Responses） */
  protocolUnsupported: '供应商「{name}」不支持 {client} 需要的协议（{protocols}），无法写入',
  // ---- 获取模型列表 ----
  /** status 是 HTTP 状态码，body 是供应商返回的内容（已截断） */
  fetchModelsHttp: '获取模型列表失败：HTTP {status} {body}',
  /** urls 是尝试过的地址 */
  fetchModelsNotFound: '供应商没有提供模型列表接口（已尝试 {urls}），请手动填写模型',
  fetchModelsBadJson: '供应商返回的模型列表不是有效的 JSON',
  /** error 是网络层的报错原文 */
  fetchModelsFailed: '获取模型列表失败：{error}',
  /** seconds 是超时秒数 */
  requestTimeout: '请求超时（{seconds} 秒）',
  // ---- relayServer.ts：本机转发服务 ----
  forwardBadKey: 'API反代：本机 Key 不对。请在「API反代」页面重新写入这个客户端',
  /** client 是客户端 id（如 claudeCode） */
  forwardProviderChanged: '{client} 已切换供应商，请刷新模型列表后再试。',
  forwardNotConnected: 'API反代：客户端 {client} 没有接入 API反代。请在「API反代」页面重新写入',
  forwardProviderGone: 'API反代：这个客户端接的供应商已被删除。请在「API反代」页面选一个供应商重新写入',
  /** name 是供应商名称，error 是网络层的报错原文 */
  forwardUpstreamFailed: 'API反代：连不上供应商「{name}」：{error}',
  forwardClientClosed: '客户端已断开',
  /** mb 是上限（MB） */
  forwardBodyTooLarge: '请求体超过 {mb} MB',
  forwardInterrupted: '应用退出时请求还没完成',
  /** port 是端口号 */
  forwardPortInUse: '端口 {port} 已被其他程序占用，请换一个端口',
  portInvalid: '端口要在 1024 到 65535 之间',
  /** port 是端口号 */
  portSameAsProxy: '端口 {port} 是本地反代在用的，请换一个'
}

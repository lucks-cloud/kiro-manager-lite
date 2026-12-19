// 繁體中文 · relay：API反代（第三方模型供应商，经本机转发）：relayProviders / relayServer / proxyClients 的写入
import type { MainNamespace } from '../types'

export default {
  // ---- relayProviders.ts ----
  nameRequired: '請填寫供應商名稱',
  apiKeyRequired: '請填寫 API Key',
  apiKeyInvalid: 'API Key 不能包含換行、定位字元等控制字元',
  baseUrlRequired: '請填寫請求網址',
  baseUrlInvalid: '請求網址必須以 http:// 或 https:// 開頭',
  websiteUrlInvalid: '官網連結必須以 http:// 或 https:// 開頭',
  defaultModelNotInList: '預設模型 {model} 不在模型清單裡',
  providerNotFound: '找不到這個供應商，可能已被刪除',
  // ---- 一鍵寫入 ----
  noCurrentProvider: '還沒有選取供應商，請先在供應商清單裡選一個',
  noModels: '供應商「{name}」還沒有模型，請先取得或填寫模型清單',
  protocolUnsupported: '供應商「{name}」不支援 {client} 需要的協定（{protocols}），無法寫入',
  // ---- 取得模型清單 ----
  fetchModelsHttp: '取得模型清單失敗：HTTP {status} {body}',
  fetchModelsNotFound: '供應商沒有提供模型清單介面（已嘗試 {urls}），請手動填寫模型',
  fetchModelsBadJson: '供應商回傳的模型清單不是有效的 JSON',
  fetchModelsFailed: '取得模型清單失敗：{error}',
  requestTimeout: '請求逾時（{seconds} 秒）',
  // ---- relayServer.ts：本机转发服务 ----
  forwardBadKey: 'API 反向代理：本機 Key 不正確。請在「API 反向代理」頁面重新寫入這個用戶端',
  forwardProviderChanged: '{client} 已切換供應商，請重新整理模型清單後再試。',
  forwardNotConnected: 'API 反向代理：用戶端 {client} 沒有接入 API 反向代理。請在「API 反向代理」頁面重新寫入',
  forwardProviderGone: 'API 反向代理：這個用戶端接的供應商已被刪除。請在「API 反向代理」頁面選一個供應商重新寫入',
  forwardUpstreamFailed: 'API 反向代理：連不上供應商「{name}」：{error}',
  forwardClientClosed: '用戶端已中斷連線',
  forwardBodyTooLarge: '請求內容超過 {mb} MB',
  forwardInterrupted: '應用程式結束時請求尚未完成',
  forwardPortInUse: '連接埠 {port} 已被其他程式佔用，請換一個連接埠',
  portInvalid: '連接埠須在 1024 到 65535 之間',
  portSameAsProxy: '連接埠 {port} 是本機反向代理在用的，請換一個'
} satisfies MainNamespace<'relay'>

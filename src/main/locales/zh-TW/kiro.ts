// 繁體中文 · kiro：Kiro 相关能力：权限、对话、CLI 登录、进程控制、联网搜索、API Key、订阅、模型能力、网关统计等
import type { MainNamespace } from '../types'
export default {
  // ============ 通用 ============
  listSeparator: '、',
  errorSeparator: '；',
  unknownError: '未知錯誤',
  cancelled: '已取消',
  noResponseBody: '沒有回應主體',

  // ============ 自動同意命令：settings.json 與 permissions.yaml（kiroPermissions.ts） ============
  permissionsTrustedLabel: 'Kiro IDE 設定：kiroAgent.trustedCommands',
  permissionsDenylistNote: '命令拒絕清單中還有 {count} 項，其優先順序高於放行',
  permissionsIdeNotFound: '未偵測到 Kiro IDE 的使用者資料目錄，已略過此項',
  permissionsSettingsVerifyFailed: 'Kiro 設定寫入後驗證失敗：{file}',
  permissionsJsonActive:
    '目前生效的是 permissions.json；YAML 一旦建立就會優先於它，請先手動把規則移轉到 permissions.yaml',
  permissionsYamlNoRules: 'permissions.yaml 缺少 rules 頂層鍵，無法識別格式，已略過自動修改',
  permissionsYamlLabel: 'Kiro Agent 權限規則：permissions.yaml',
  permissionsYamlDenyNote: '同一份設定中存在 {caps} 的 deny 規則，其優先順序高於放行',
  permissionsDenylistReason: 'kiroAgent.commandDenylist 中有 {count} 項拒絕規則（{items}）',
  permissionsYamlDenyReason: 'permissions.yaml 中存在 {caps} 的 deny 規則',
  permissionsNothingWritable: '沒有可寫入的 Kiro 設定',
  permissionsWriteSettingsFailed: '寫入 Kiro 設定失敗：{error}',
  permissionsWriteYamlFailed: '寫入 permissions.yaml 失敗：{error}',
  permissionsWriteNothing: '未能寫入任何 Kiro 設定',

  // ============ 對話測試與模型清單（kiroChat.ts） ============
  chatAllArnRejected: '所有 profileArn 候選都被拒絕',
  rawBodyTruncated: '{body}…（已截斷）',
  chatThinkingOnly: '只傳回了 {count} 字的思考內容，沒有正文',
  chatEmptyResponse: '介面傳回了空回應，帳號可能沒有呼叫此模型的權限',
  chatKeyEmptyResponse: '介面傳回了空回應，Key 可能沒有呼叫此模型的權限，或額度已用盡',
  chatTestFailed: '對話測試失敗',
  chatApiKeyInvalid: 'API Key 格式無效',

  // ============ 開啟 / 關閉 / 重新啟動 Kiro IDE（kiroProcess.ts） ============
  ideBroughtToFront: 'Kiro IDE 已切換到前景',
  ideStarted: 'Kiro IDE 已啟動',
  ideExecutableNotFound: '找不到 Kiro IDE 執行檔，請手動開啟',
  ideNotRunning: 'Kiro IDE 目前沒有在執行',
  ideClosed: 'Kiro IDE 已關閉',
  ideCloseFailed: '無法關閉 Kiro IDE，請手動結束',
  ideQuitFailed: '無法結束 Kiro IDE，請手動關閉後再開啟，憑證已寫入磁碟',
  ideClosedButNotFound: '已關閉 Kiro IDE，但找不到執行檔，請手動開啟',
  ideRestarted: 'Kiro IDE 已重新啟動',

  // ============ 寫入 Kiro CLI 憑證（kiroCliAuth.ts） ============
  cliDbNotFound: '找不到 kiro-cli 資料庫，請先安裝並至少執行 / 登入過一次 kiro-cli',
  cliKeychainWriteFailed: '寫入鑰匙圈 {service} 失敗：{error}',
  cliBinaryNotFound: '找不到 kiro-cli 執行檔，已略過驗證',
  cliWhoamiFailed: 'whoami 執行失敗',
  cliSocialProviderUnsupported: '社群登入只支援 Github / Google，收到：{provider}',
  cliClientRequired: 'IdC / BuilderId 帳號需要 clientId 與 clientSecret 才能寫入 kiro-cli',
  cliNoKeychain: '目前平台不寫入鑰匙圈，僅寫入 data.sqlite3（kiro-cli 會從中讀取）',
  cliRecognizedAs: 'kiro-cli 識別為：{type}',
  cliVerifyFailed: '驗證未通過：{error}',

  // ============ KIRO_API_KEY 環境變數（kiroCliEnv.ts） ============
  cliEnvKeyInvalid: 'API Key 格式不正確，未寫入',
  cliEnvPathChanged: '終端機設定目錄已變更，舊目錄的設定和記錄已保留。請還原原目錄設定後再移除。',
  cliEnvWindowsLocation: 'Windows 使用者環境變數（PowerShell / cmd 通用）',

  // ============ 網路搜尋（kiroWebSearch.ts） ============
  searchQueryEmpty: '搜尋詞為空',
  mcpNotJson: 'MCP 傳回的不是 JSON：{body}',
  mcpToolFailed: 'MCP 傳回 web_search 執行失敗',
  mcpEmptyContent: 'MCP 傳回的內容為空',
  mcpResultNotJson: 'MCP 傳回的搜尋結果不是有效的 JSON：{body}',
  searchFailed: '搜尋失敗：{error}',

  // ============ 訂閱（kiroSubscription.ts） ============
  subscriptionNoAccessToken: '帳號缺少 AccessToken，無法查詢訂閱',
  portalHomeFailed: '開啟入口網站首頁失敗：HTTP {status}',
  portalNoCsrf: '入口網站首頁沒有傳回 CSRF token，憑證可能已失效',
  portalNoUserId: '入口網站首頁沒有傳回 UserId，憑證可能已失效',
  subscriptionTypeMissing: '缺少訂閱類型',
  subscriptionAlreadyActive: '此帳號已有訂閱，無法再產生新的訂閱連結',
  subscriptionNoPaymentUrl: '介面沒有傳回付款連結',

  // ============ Kiro 版本功能檢查（kiroCapability.ts） ============
  capabilityNoInstallDir: '找不到 Kiro 安裝目錄，已略過版本功能檢查',
  capabilityNoExtension: '找不到 kiro-agent 擴充功能檔案，已略過版本功能檢查',
  capabilityNoOverride: '目前的 Kiro 不會讀取 krsEndpoints / cpsEndpoints 端點覆寫',
  capabilityNoOverrideVersion: '目前的 Kiro {version} 不會讀取 krsEndpoints / cpsEndpoints 端點覆寫',

  // ============ 用帳號憑證管理 API Key（kiroApiKey.ts） ============
  accountNoCredentials: '帳號缺少憑證',
  controlPlaneFailed: '呼叫 Kiro 控制平面失敗',
  apiKeyNameRequired: '金鑰名稱不能為空',
  apiKeyNameTooLong: '金鑰名稱不能超過 64 個字元',
  apiKeyNoRawKey: '上游傳回成功，但沒有可識別的完整 API Key，請稍後再試',
  apiKeyPrefixOnly: '上游只傳回了 Key 前綴，沒有完整明文，請稍後再試',
  apiKeyIdMissing: '缺少要刪除的 keyId',

  // ============ API Key 閘道與 IDE 端點（keyGateway.ts / kiroSettings.ts） ============
  gatewayNoApiKey: 'Key 閘道：未設定 API Key',
  gatewayListenFailed: '{label} 監聽失敗：{error}',
  portsMustDiffer: 'KRS 與 CPS 連接埠不能相同',
  endpointVerifyFailed: 'Kiro 端點寫入後驗證失敗，已還原原本的設定：{file}',
  gatewayTakenOver: 'Kiro IDE 已被其他本機閘道接管（{endpoints}）。請先關閉其他本機閘道或同類工具。',
  gatewayPortInUse: '連接埠 {port} 已被其他程式或本機閘道佔用',
  gatewayCurrentKiro: '目前的 Kiro 版本',
  gatewayUnsupported: '偵測到 {label}，此版本不支援本機閘道。請將 Kiro 升級到 0.12.xxx 以上版本後再使用。',

  // ============ 讀取本機 Kiro IDE 憑證（kiroAuth.ts） ============
  localTokenMissing: '找不到 kiro-auth-token.json 或缺少 refreshToken，請先在 Kiro IDE 中登入',
  localRegistrationMissing: '找不到用戶端註冊檔案，請確認已在 Kiro IDE 中完成登入'
} satisfies MainNamespace<'kiro'>

// English · proxy：本地反代页 views/ProxyView.vue
import type { Namespace } from '../types'

export default {
  // ---- 通用 ----
  nounAccount: 'account',
  nounApiKey: 'API Key',
  nounAccounts: 'accounts',
  nounApiKeys: 'API Keys',
  inParens: '({text})',
  listSeparator: ', ',
  saved: 'Saved',
  operationFailed: 'Operation failed',
  copyTip: 'Click to copy',
  keyCopied: 'API Key copied',
  commandCopied: 'Command copied',
  streaming: 'Streaming',
  nonStreaming: 'Non-streaming',

  // ---- 风险提示 ----
  riskTitle: 'The reverse proxy carries risks. Use it with care',
  collapse: 'Collapse',
  expand: 'Expand',
  riskAccountTitle: 'Account risk',
  riskAccount:
    "{title}: The proxy wraps Kiro's internal chat API in the Anthropic / OpenAI protocols for third-party clients. This is unofficial use and may violate the terms of service. Request volume, concurrency and models are all decided by the client, and unusual traffic can easily trigger risk controls. Accounts may be rate-limited or even banned, and other accounts in the pool can be affected too.",
  riskQuotaTitle: 'Quota risk',
  riskQuota:
    '{title}: Calls consume the credits of your own accounts. Agent clients make many rounds of calls automatically, repeatedly reading and writing files and searching the web, so a single task can burn through a lot of quota.',
  riskExposureTitle: 'Exposure risk',
  riskExposure:
    '{title}: By default the service only listens on this computer. With the API Key check off, any program on this computer can use your quota for free. If you change the listen address to 0.0.0.0, any device on the same network can call it directly, so always keep the check on.',
  riskDataTitle: 'Data risk',
  riskData:
    '{title}: Everything the client sends (source code, config, keys and other sensitive data) is forwarded upstream as is, and request metadata (model, account, token counts, content types) is kept in local logs.',
  riskConfigTitle: 'Config risk',
  riskConfig:
    "{title}: One-click setup rewrites the client's local config files. This app makes a full backup first and supports one-click restore, but we still recommend keeping a copy of your own.",

  // ---- 状态与开关 ----
  proxyTitle: 'Local proxy',
  statusRunning: 'Running',
  statusStopped: 'Stopped',
  proxyDesc:
    'Turns your account pool into OpenAI / Anthropic / Gemini compatible model APIs, with automatic account selection and failover, managed web search, and full conversion of streaming, tool calls, images and reasoning. Clients such as Claude Code, Codex and Cursor can be set up in one click.',
  stopProxy: 'Stop proxy',
  startProxy: 'Start proxy',
  proxyUrl: 'Local proxy URL',
  lanAccessible: 'LAN accessible',
  apiEndpoints: 'API endpoints',
  editAddress: 'Change address',
  anthropicUrl: 'Anthropic client URL:',
  openAiUrl: 'OpenAI client URL:',
  addressCopied: 'Address copied',
  extraKeys: 'Plus {count} custom Key(s)',
  regenerate: 'Regenerate',
  manageKeys: 'Manage Keys',
  copyFullKeyTip: 'Click to copy the full API Key',
  keyNotSet: 'Not set. Click "Regenerate" at the top right to create one',

  // ---- 监听地址与端口 ----
  portRequired: 'Please enter a port',
  savedRestarted: 'Saved. The service restarted on the new address',
  listenAddress: 'Listen address',
  listenLocalOnly: 'Only this computer can connect (recommended)',
  listenLan: 'Devices on the same LAN can connect too',
  port: 'Port',
  lanNoKeyWarn:
    'LAN access is on but the API Key check is off, so any device on the same network can use your quota directly',
  portChangedWarn:
    'After changing the port, clients already set up with one click still point to the old address and need to be set up again',

  // ---- API Key ----
  generateFailed: 'Failed to generate',
  keyRegenerated: 'API Key regenerated',
  regenerateConfirmTitle: 'Regenerate the API Key?',
  regenerateConfirmApplied:
    'The old Key stops working immediately. {clients} still use the old Key and need "One-click setup" again after regenerating.',
  regenerateConfirmContent:
    'The old Key stops working immediately. Clients that connect with it need to switch to the new Key.',

  // ---- 启动前的风险确认 ----
  startRiskAccount:
    'This is unofficial use. Unusual traffic may trigger risk controls, and accounts may be rate-limited or even banned.',
  startRiskCredits:
    'Calls consume the credits of your own accounts, and they run out fast when agents make many rounds of calls automatically.',
  startRiskData:
    'Content sent by clients (source code, keys, etc.) is forwarded upstream as is. Keep the API Key check on.',
  startConfirm: 'I understand, turn it on',

  // ---- 参数 ----
  paramsTitle: 'Parameters',
  accountSource: 'Account source',
  sourceAccount: 'Account',
  sourceApiKeyHint: 'Sends requests with Kiro API Keys (ksk_) from "API Keys"',
  sourceAccountHint: 'Sends requests with accounts from "Accounts"',
  accountMode: 'Strategy',
  modeRoundRobin: 'Round robin',
  modeGroup: 'Specific groups',
  modeSelectedAccounts: 'Specific accounts',
  modeSelectedKeys: 'Specific API Keys',
  selectGroupsPlaceholder: 'Select {noun} groups',
  noGroups: 'No {noun} groups yet',
  selectMembersPlaceholder: 'Select one or more {nouns}',
  scopeHintAccount:
    '{count} account(s) in rotation; requests go to them in turn. Banned accounts and accounts with invalid credentials are skipped automatically',
  scopeHintApiKey:
    '{count} API Key(s) in rotation; requests go to them in turn. Keys that have used up their quota move to the end',
  groupOptionLabel: '{name} ({count})',
  model: 'Model',
  modelUnavailable: '{model} (not available for the current account)',
  modelPlaceholder: 'Select a model and reasoning effort',
  refreshModelsTip: 'Fetch the model list again with the currently selected account',
  refreshModels: 'Refresh models',
  modelListHint:
    'Model list: {source}. A model the client asks for is used directly if it is in the list; names with dates or dashes such as claude-sonnet-4-5-20250929 are matched automatically; anything unrecognized falls back to the model selected above',
  modelSourceFrom: '{count} models from {owner} · {at}',
  modelSourceNone: 'not fetched from an account yet, so the built-in common models are used',
  copyFullEmailTip: 'Click to copy the full email',
  emailCopied: 'Email copied',
  effortHint:
    "Reasoning effort: {effort}. If the client sets an effort itself (Codex's /model, Claude Code's thinking budget), the client's choice wins; if the model doesn't support that effort, the closest one is used",
  effortOptions:
    'this model supports {options}. Hover over the model and pick one on the right; picking only the model uses the upstream default ({default})',
  effortUnlabeled: 'unlabeled',
  effortNone: 'this model has no adjustable reasoning effort',
  upstreamEndpoint: 'Upstream endpoint',
  endpointAuto: 'Auto',
  endpointHint:
    'Auto is recommended: tries Amazon Q first, then CodeWhisperer if that fails (same as Kiro IDE)',
  autoRetry: 'Auto retry',
  retryTip:
    'On: after a failure, retry on the same {noun} at the set interval; if it still fails, quietly switch to the next {noun} and keep retrying until all have been tried. Off: failures go straight to the client with no resend. Any {noun} that is out of quota, banned or has invalid credentials is skipped either way.',
  retryLabel: 'Retry on failure',
  sessionAffinity: 'Session affinity',
  sessionAffinityLabel: 'Keep each conversation on the same {noun}',
  sessionAffinityHint:
    'The upstream prompt cache is isolated per {noun}, and a repeated prefix is billed at about a tenth. When on, a conversation keeps using the {noun} that last served it for up to an hour, new conversations go to the {noun} with the fewest active ones, and an unusable {noun} is replaced automatically.',
  logSession: 'Session',
  sessionSourceClient: 'client session ID',
  sessionSourceHeader: 'session header',
  sessionSourceFingerprint: 'matched by conversation content',
  stickyHit: 'reused the last one',
  stickyNew: 'new session',
  stickyRebound: 'previous one unusable, switched',
  stickyOff: 'session affinity off',
  retryPerMember: 'Retry each {noun}',
  retryTimes: 'times',
  retryInterval: 'Interval',
  retryHint:
    '{detail}. Once output has started, nothing is resent, so you never get two replies stitched together',
  retryHintOn:
    'After a failure, retry {count} times on the same {noun}; if it still fails, switch to the next {noun} and retry {count} times, until all have been tried',
  retryHintOff:
    'Failures go straight to the client; if the {noun} is out of quota or banned, the next one is still tried',
  keepAlive: 'Keep-alive',
  keepAliveBefore: 'Close idle upstream connections after',
  keepAliveAfter: 'seconds',
  keepAliveHint:
    "Requests within this time reuse the existing connection and skip a new handshake (about 0.6s in tests). The network library keeps connections for only 4 seconds by default, while agents usually pause longer between turns. If the server asks for a shorter time, the server's value wins. Leave empty to use the default of {seconds} seconds",
  heartbeat: 'Heartbeat',
  heartbeatTip:
    "After a streaming reply starts, if no new content arrives for a long time (writing a large file, the model thinking, managed search), an empty keep-alive message is sent so the client doesn't treat it as a dropped connection. The Anthropic protocol uses the official ping event and other protocols use SSE comments; clients ignore both.",
  heartbeatLabel: 'Streaming heartbeat',
  heartbeatBefore: 'Send a heartbeat after',
  heartbeatAfter: 'seconds of silence',
  heartbeatHint:
    "{detail}. Nothing is sent before the reply starts: sending then would lock the response to 200, and the real status codes for rate limits or auth failures couldn't get through",
  heartbeatHintOn:
    'After the reply starts, a keep-alive is sent after {seconds} seconds of silence. Leave empty to use the default of {default} seconds',
  heartbeatHintOff:
    'When off, no keep-alive is sent during long silences, and clients with an idle timeout may disconnect and reconnect',
  tools: 'Tools',
  whenOn: 'When on:',
  whenOff: 'When off:',
  toolExecOn:
    "{label} the model gets web search. When it wants to search, the proxy calls Kiro's built-in search and hands back the results (clients such as Codex rely on this for web access)",
  toolExecOff: '{label} the proxy neither injects nor runs any tools; everything is left to the client',
  toolExecLabel: 'Tool execution mode',
  disableToolsOn:
    '{label} all tools are removed from requests and tool calls in the history are rewritten as text, so the model can only answer in plain text. Suitable for plain chat',
  disableToolsOff: '{label} tools declared by the client are passed to the model as is',
  disableToolsLabel: 'Disable tool calls',
  toolsDisabledWarn:
    "Tools are disabled: agents such as Claude Code and Codex won't be able to read or write files or run commands",
  logs: 'Logs',
  logRequestsTip:
    'When off, requests are still handled and stats still counted, but they no longer appear in the request log below and no per-request app log lines are written (failure warnings are still written)',
  logRequestsLabel: 'Log requests',
  logStreamTip:
    'After each request, writes a one-line stream summary to the app log: how many text blocks, reasoning blocks, tool calls and managed searches, plus time to first token and request body size. Turn on only when troubleshooting',
  logStreamLabel: 'Stream log',
  payload: 'Payload (KB)',
  payloadHint:
    "Maximum size of the request body sent to Kiro. Default 153600 (150MB). When it's exceeded, the oldest oversized history messages (usually long tool output) are truncated first, and if that isn't enough the oldest history is dropped; the system prompt and the latest 4 messages are always kept. Lower it if the upstream returns 400 because the request body is too large; 900 is a stable value",
  other: 'Other',
  autoStart: 'Start the proxy when the app starts',
  requireApiKey: 'Require API Key',
  requireApiKeyWarn: 'Turning off the check lets any program on this computer use your account quota for free',

  // ---- 客户端接入：卡片 ----
  clientsTitle: 'One-click setup for agents',
  groupCli: 'CLI agents',
  groupCliHint: 'Run in a terminal',
  groupDesktop: 'Desktop apps',
  groupDesktopHint: 'Clients with a graphical interface',
  notInstalled: 'Not installed',
  connected: 'Connected',
  notConfigured: 'Not configured',
  vendor: 'By {vendor}',
  clientsHint:
    'Click a card to see where the config files are and to write or restore them. For other OpenAI-compatible clients (Cherry Studio, Cline, Continue, etc.), enter the {url} above and the API Key manually.',

  // ---- 客户端详情弹窗 ----
  pointedHere: 'Points to this proxy',
  installedPickHint: "If it's already installed, {link}",
  clickToSet: 'click here to set its location',
  installLocation: 'Install location',
  customPathTag: 'Set manually',
  reselect: 'Choose again',
  change: 'Change',
  restoreAutoDetect: 'Use auto-detect',
  launchCommand: 'Launch command',
  configFiles: 'Config files',
  recheck: 'Check again',
  oneClickApply: 'One-click setup',
  restore: 'Restore',
  openInTerminal: 'Run in terminal',
  restartApp: 'Restart',
  openApp: 'Open',
  generateKeyFirst: 'Generate an API Key first. Clients need it to connect to the proxy',
  clientLaunched: '{name} started',
  launchFailed: 'Failed to start',
  setFailed: 'Failed to set',
  installPathSet: 'Install location of {name} set',
  installDetected: '{name} detected',
  installStillMissing: "{name} still isn't detected. If it's installed elsewhere, set the location manually",
  autoDetectRestored: 'Switched back to auto-detect',
  revealFailed: 'Failed to open the folder',

  // ---- 写入 / 还原弹窗 ----
  promptTitleApplyConfirm: 'Write {name} config',
  promptTitleRestoreConfirm: 'Restore {name} config',
  promptTitleApplyRunning: 'Writing {name} config',
  promptTitleRestoreRunning: 'Restoring {name} config',
  promptTitleApplyFailed: 'Failed to write {name} config',
  promptTitleRestoreFailed: 'Failed to restore {name} config',
  promptTitleApplyDone: 'Finished writing {name} config',
  promptTitleRestoreDone: 'Finished restoring {name} config',
  resultApplied: '{name} config written',
  resultRestored: '{name} config restored',
  confirmRestore:
    'Restores the {name} config to how it was before writing. Everything this app wrote will be undone.',
  confirmRestoreCodexApp:
    'If the desktop app is open, it will be quit first. You can start it again in the last step after restoring.',
  confirmRestoreCursor: 'Restoring removes the provider added by this app and restores the HTTP/2 setting. Cursor++ and other providers stay in place.',
  confirmApply:
    'Modifies the local config files of {name}. The originals are fully backed up and can be restored at any time.',
  confirmApplyCodexAppProvider:
    'The desktop app only reads the global default provider, so model / model_provider in ~/.codex/config.toml will be changed, and codex commands without --profile will also go through the proxy.',
  confirmApplyCodexAppQuit: 'It writes this file back while running, so it will be quit first.',
  confirmApplyCursor: 'First-time setup installs the bundled Cursor++ offline and modifies Cursor application files. No npx is required. Setup disables HTTP/2 in Cursor.',
  restartHintCursor: 'Quit and reopen Cursor, then choose the configured model in the model picker.',
  confirmApplyClaudeApp:
    'Turns on 3P mode in the Claude desktop app and switches the inference endpoint from api.anthropic.com to the local proxy.',
  confirmApplyVscodeEndpoints:
    'Adds a "Kiro Manager Lite" group of custom endpoints to chatLanguageModels.json. Your other groups are kept as they are.',
  confirmApplyVscodeKey:
    'The API Key is written too, so you don\'t need to enter it manually in "Manage Language Models".',
  confirmApplyDeepseekAppProfile:
    "The desktop app reads its own desktop profile, which isn't shared with the CLI, so it needs to be written separately.",
  confirmApplyDeepseekAppModel:
    'The default model is pointed to Kiro as well; otherwise the app keeps using its built-in routing and sending a message fails with a missing API Key error.',
  confirmApplyDeepseekAppReload: "The desktop app hot-reloads this file, so a restart usually isn't needed.",
  confirmApplyQoderProviders:
    'Adds a "Kiro Manager Lite" group of custom providers (with the API Key) to settings.json. Plugin toggles and providers you added yourself are kept as they are.',
  confirmApplyQoderVisible: "Qoder only shows them when you're signed in and your account allows custom models.",
  confirmApplyKimi:
    'Adds the "kiro-manager-lite" provider (with the API Key) and per-model effort settings to config.toml. Kimi\'s own providers and default model are kept as they are.',
  confirmApplyZcode:
    'Adds a "Kiro Manager Lite" custom provider (with the API Key) and per-model effort settings to provider_config.json. Providers you added yourself are kept as they are.',
  confirmApplyWorkbuddy:
    'Adds Kiro models (with the API Key) to models.json. Custom models you added on the settings page are kept as they are.',
  stepConfirm: 'Confirm changes',
  stepApply: 'Write config',
  stepRestore: 'Restore config',
  filesToModify: 'Files to be modified: {name}',
  startApply: 'Start writing',
  startRestore: 'Start restoring',
  writingConfig: 'Writing config files…',
  copyLog: 'Copy log',
  runInTerminal: 'Run in terminal:',
  later: "I'll do it later",
  openNowTerminal: 'Open a terminal and run {name} now',
  openNowRestart: 'Restart {name} now',
  openNowOpen: 'Open {name} now',
  gotIt: 'Got it',
  copyLogTitleApply: '[{name}] Failed to write config',
  copyLogTitleRestore: '[{name}] Failed to restore config',
  copyLogTime: 'Time: {time}',
  copyLogPlatform: 'Platform: {platform}',
  copyLogError: 'Error: {error}',
  copyLogDetails: '--- Detailed log ---',
  logCopied: 'Log copied',
  restartHintClaudeCode: 'Exit the current session and run claude again for it to take effect.',
  restartHintCodex: 'Exit the current codex session and start it again for it to take effect.',
  restartHintFullQuit: 'The config is only read at startup. Fully quit the app and open it again.',
  restartHintClaudeApp: 'The 3P config is only read at startup. Fully quit the app and open it again.',
  restartHintKiroIde: 'Model names start with Kiro. Keep the local proxy running. Kiro handles sign-in and usage. Restart Kiro IDE after applying, switching or restoring.',
  restartHintVscode:
    "Pick a model with the Kiro prefix in the Chat model picker. If they don't show up, restart VS Code.",
  restartHintDeepseek:
    'Quit the running dsh web and start it again with the command below for it to take effect, or click the button below to run it in a terminal.',
  restartHintDeepseekApp:
    "The desktop app hot-reloads this config, so a restart usually isn't needed. If it doesn't take effect, restart it with the button below.",
  restartHintWorkbuddy:
    "WorkBuddy reloads automatically. Pick a model with the Kiro prefix in the model picker. If they don't show up, restart it.",
  restartHintQoder:
    'After restarting Qoder CN, pick a model with the Kiro prefix in the model picker. You need to be signed in, and your account must allow custom models.',
  restartHintZcode:
    'ZCode reloads automatically. Pick a model under the "Kiro Manager Lite" provider in the model picker. If it doesn\'t show up, restart it.',
  restartHintKimi:
    'The config is only read at startup. Restart Kimi Code, then pick a model with the Kiro prefix in the model picker.',

  // ---- 请求日志 ----
  logTitle: 'Request log',
  logCount: '({count} entries, live)',
  clearLogs: 'Clear log',
  resetStats: 'Reset stats',
  statRequests: 'Requests',
  successRate: 'Success rate',
  tokensUsed: 'Tokens used',
  creditsUsed: 'Credits used',
  noRequests: 'No requests yet. Start the proxy and send a message from a client to see records here.',
  stateQueued: 'Queued',
  stateStreaming: 'Streaming',
  time: 'Time',
  protocol: 'Protocol',
  account: 'Account',
  colInputTokens: 'Input tokens',
  colOutputTokens: 'Output tokens',
  colCacheRead: 'Cache read',
  colCacheWrite: 'Cache write',
  cacheHitRate: 'Cache hit rate',
  cacheEstimatedHint:
    'Kiro does not report cache usage yet, so these are local estimates: a prompt prefix sent again within 5 minutes on the same account and model counts as a cache read, the rest as a write, and prompts under 1024 tokens are not counted. Use it to see what session affinity and append-only history save; it is not what Kiro bills. Real values are used whenever Kiro reports them.',
  cacheSourceUpstream: 'reported by Kiro',
  cacheSourceEstimated: 'local estimate',
  duration: 'Duration',
  credits: 'Credits',
  typeText: 'Text',
  typeImage: 'Image',
  typeToolResult: 'Tool result',
  typeThinking: 'Reasoning',
  typeToolUse: 'Tool call',
  typeWebSearch: 'Web search',
  compactTenThousand: '{short}',
  compactHundredMillion: '{short}',
  firstTokenInline: '(first token {ms}ms)',
  segmentPrepare: 'Account prep {ms}ms',
  segmentUpstream: 'Upstream accept {ms}ms',
  segmentModel: 'Model first output {ms}ms',
  streamText: 'Text blocks {count}',
  streamThinking: 'Reasoning blocks {count}',
  streamToolCalls: 'Tool calls {count}',
  streamSearchCalls: 'Managed searches {count}',
  streamRequestBody: 'Request body {size}',

  // ---- 按账号消耗 ----
  usageByAccount: 'Usage by account',
  usageRequests: '{count} requests',
  usageFailed: '{count} failed',
  usageCredits: '{credits} credits',

  // ---- 单条日志详情 ----
  logDetailTitle: 'Request details',
  colClient: 'Client',
  clientUnknown: 'Unidentified',
  clientUnknownHint:
    'Clients configured by hand, or set up with one-click setup before this version, use a key without the client suffix, so they can\'t be identified. Run one-click setup on the client once more.',
  logSectionOverview: 'Overview',
  logSectionRequest: 'Request & model',
  logSectionTiming: 'Timing',
  logSectionUsage: 'Usage',
  logSectionSession: 'Session & key',
  logUpstreamUrl: 'Upstream URL',
  cacheSourceLabel: 'Cache data source',
  path: 'Path',
  clientModel: 'Client model',
  actualModel: 'Actual model',
  upstreamDefaultEffort: 'Upstream default effort',
  attempts: 'Attempts',
  firstToken: 'First token',
  inputType: 'Input type',
  outputType: 'Output type',
  upstreamModel: 'Model reported by upstream',
  autoRoutedModel: '(the model auto actually routed to)',
  upstreamOnlyAuto: 'The upstream only reported auto, not a specific model',
  upstreamNoModel: "The upstream didn't report a specific model",
  streamDetail: 'Stream details',
  usedKey: 'Key used',
  noKey: "No Key (allowed when the API Key check isn't required)",
  retryProcess: 'Retries'
} satisfies Namespace<'proxy'>

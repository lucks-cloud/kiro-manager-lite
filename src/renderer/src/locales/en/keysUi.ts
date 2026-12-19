// English · keysUi：API Key 相关组件 components/keys/*
import type { Namespace } from '../types'
export default {
  // ============ Shared ============
  region: 'Region',
  currentInUse: 'In use',
  switchToKey: 'Switch to this key',
  editNote: 'Edit note',
  exportFailed: 'Export failed',
  abort: 'Abort',
  unknownError: 'Unknown error',
  successRate: 'Success rate',
  requests: 'Requests',
  credits: 'Credits',
  requestCount: 'Requests',
  creditsConsumed: 'Credits used',

  // ============ AddApiKeyModal ============
  addTitle: 'Add Kiro API Key',
  addRegionHint: 'Keys can belong to different regions. Choosing the wrong one makes quota queries and requests fail',
  addNotePlaceholder: 'e.g. Main key',
  addSuccess: 'API Key added and verified',
  addVerifyFailed: 'Key saved, but remote verification failed: {error}',

  // ============ ImportApiKeysModal ============
  importTitle: 'Bulk import API Keys',
  importRegionHint: 'All keys in this batch use this region. You can change each one on its card after importing',
  importPlaceholder: 'One API Key starting with ksk_ per line. Blank lines and duplicates are ignored',

  // ============ ExportApiKeysModal ============
  exportTitle: 'Export API Keys',
  exportScopeSelected: '{count} selected',
  exportScopeAll: 'All {count}',
  exportFormatKeyRegion: 'APIKey-Region',
  exportFormatKeyRegionDesc: 'One apikey----region per line; can be imported back with regions restored',
  exportFormatKeyDesc: 'One full key per line, ready to paste',
  exportCredentialWarning:
    'Both formats contain full, usable API Keys. Keep the exported data safe and never upload it anywhere public.',
  exportCopy: 'Copy to clipboard',
  exportCopyCount: 'Copy to clipboard ({count})',
  exportSaveCount: 'Export ({count})',
  exportEmpty: 'No API Keys to export',
  exportCopied: 'Copied {count} API Key(s) to the clipboard',
  exportDone: 'Exported {count} API Key(s)',

  // ============ BatchKeyModelsModal ============
  modelsAlert:
    'Queries the models available to each API Key one by one in list order. A single failure does not affect the rest. Different subscription tiers may have different models.',
  modelsEmpty: 'No API Keys in this group',
  modelsGone: 'These API Keys are no longer in the list',
  copyFullKeyTip: 'Click to copy the full API Key',
  keyCopied: 'API Key copied',

  // ============ ApiKeyTestModal ============
  testTitle: 'API Key health check',
  testCurrentKey: 'Current API Key: {key}',
  testOkLabel: 'API Key works',
  testLoadingModels: 'Fetching the models available to this key from Kiro…',
  testModelsFailed: 'Failed to load the model list',
  testNoModels: 'Kiro returned no available models',
  testModelLabel: 'Model ({count})',
  testReloadModels: 'Reload model list',
  testInputLabel: 'Message',
  testWaiting: 'Waiting for the model…',
  testOutputHint: 'Click "Start test" and the streamed reply will appear here',
  testStart: 'Start test',
  testFailed: 'Test failed',

  // ============ ApiKeyBatchTestModal ============
  batchTestTitle: 'API Key bulk health check',
  batchTestWarning: 'A bulk health check sends one real chat request per key and may use quota',
  batchTestWarningDesc:
    'Only working keys use quota (one request each, with the shortest possible prompt). Expired or banned keys are rejected upstream and use nothing. To avoid being flagged as unusual activity, keys are tested one at a time in list order.',
  batchTestTotal: '{count} total',
  batchTestOkCount: 'OK {count}',
  batchTestFailCount: 'Failed {count}',
  batchTestPendingCount: 'Untested {count}',
  batchTestProgress: 'Checking {done}/{total}',
  batchTestFinished: 'Done',
  batchTestWaiting: 'Waiting',
  batchTestTesting: 'Checking',
  batchTestOk: 'OK',
  batchTestFailed: 'Health check failed',
  batchTestEmpty: 'No API Keys added yet',
  batchTestStart: 'Start check',
  batchTestRestart: 'Check again',

  // ============ GatewayRetryModal ============
  retryTitle: 'Gateway auto-retry',
  retryDesc:
    "When on, the API Key gateway waits and resends when Kiro rate-limits a request, so the chat isn't interrupted and you don't have to click Continue.",
  retryHint:
    'When Kiro throttles requests it returns {error}, and the IDE stops the current answer as soon as it gets it. The gateway catches these errors before handing the response to the IDE and resends with {sameKey}. It {noSwap}, and usage is still billed to the current key. If the quota for this period is used up, it does not retry and passes the error through so you notice right away.',
  retryHintSameKey: 'the same API Key',
  retryHintNoSwap: 'never switches to another key',
  retryMaxAttempts: 'Retry up to',
  retryTimesUnit: 'times',
  retryInterval: 'Interval',
  retryResetRecommended: 'Restore recommended',
  retryStatusesTitle: 'Retry automatically on these errors',
  retrySelectedCount: '{count} selected',
  retryMeta: 'Changes are saved instantly and apply even while the gateway is running',
  retryEnabled: 'On: the gateway retries automatically on the selected errors, without switching keys',
  retryDisabled: 'Off: errors are passed straight through to Kiro IDE',
  retryResetDone: 'Restored the recommended status codes',

  // ============ KiroCliConnectModal ============
  cliTitle: 'Connect Kiro CLI with an API Key',
  cliLead:
    'Kiro CLI signs in by reading the {env} environment variable. No browser needed, which suits CI/CD and automation scripts.',
  cliAutoTitle: 'One-click setup',
  cliAutoDescWindows: 'Writes a Windows user environment variable, available in new PowerShell and cmd windows',
  cliAutoDescUnix: 'Writes to your shell startup files (zsh / bash / fish), available in new terminal windows',
  cliWrittenThis: 'This key is set',
  cliWrittenOther: 'Another key is currently set: {key}',
  cliNotWritten: 'Not set yet',
  cliWrite: 'Write',
  cliReplace: 'Use this key instead',
  cliRemove: 'Remove',
  cliReopenHintWindows:
    "Terminals that are already open won't pick it up, so open a new one. For terminals opened from an editor that is already running (such as VS Code), restart the editor first.",
  cliReopenHintUnix:
    "Terminals that are already open won't pick it up, so open a new one, or run source ~/.zshrc (~/.bashrc for bash) in the current terminal.",
  cliManualTitle: 'Manual setup',
  cliManualDesc: 'Run it once in a terminal and every new terminal picks it up from then on',
  cliShellZsh: 'macOS (zsh)',
  cliShellBash: 'Linux (bash)',
  cliHintZsh: 'Appends to ~/.zshrc (default shell on macOS). To undo, delete this line from ~/.zshrc',
  cliHintBash:
    'Appends to ~/.bashrc (default shell on most Linux distributions). To undo, delete this line from ~/.bashrc',
  cliHintPowershell:
    'Writes a Windows user environment variable that both PowerShell and cmd can read. To undo, replace the key on the first line with $null and run it again',
  cliHintCmd:
    'Writes a Windows user environment variable that both cmd and PowerShell can read. To undo, delete KIRO_API_KEY in "Edit environment variables for your account"',
  cliNoteNonInteractive:
    'API Keys only work in non-interactive mode ({cmd}); interactive chat still requires signing in through the browser',
  cliNoteLoggedIn:
    'If you have already signed in with {login}, the CLI uses that session instead of this key. Run {whoami} to see which one is in effect',
  cliNotePlans: "Only available on Kiro Pro, Pro+, Pro Max and Power subscriptions, and uses that subscription's credits",
  cliNotePlaintext:
    'The key is stored in plain text in the locations above and is a long-lived credential. Never commit it to a code repository; if it leaks, revoke it in the Kiro web console',
  cliViewDocs: 'View Kiro docs',
  cliWriteFailed: 'Write failed: {error}',
  cliRemoveFailed: 'Remove failed: {error}',
  cliWrittenDone: 'Done. Open a new terminal to start using kiro-cli',
  cliRemoved: 'Removed KIRO_API_KEY',
  cliCommandCopied: 'Command copied (includes the full API Key)',

  // ============ KeyCard ============
  cardUpdatedAt: 'Usage and credits updated at {time}',
  cardNotSynced: 'Not synced yet',
  cardNoGatewayRequests: 'This key has not sent any requests through the local gateway yet',
  cardRequestTip: 'Chat requests: {requests} ({succeeded} succeeded / {failed} failed)',
  cardAuxRequestTip:
    'Plus {aux} auxiliary requests (/mcp, model list, etc.), {auxFailed} failed, not counted in the success rate',
  cardCreditTip:
    'Total used through the gateway: {amount}{unit} (from server billing events)\nClick to view the credit usage chart and details',
  cardEmail: 'Email: {email}',
  cardNote: 'Note: {note}',
  cardTierUnknown: 'Unknown tier',
  cardGroupTitle: 'Group: {name}',
  cardRegionTip: '{region}. Click to change the region',
  cardUsageTip: 'Click to view credit changes',
  cardUsage: 'Usage',
  cardResetRemaining: 'Quota resets in {days} days',
  cardResetOn: 'Resets {date}',
  cardUsedTotal: 'Used / total quota',
  cardSuccessRateTip: 'Share of requests with a 2xx response. Click to view the success rate chart',
  cardRpmTip:
    'Requests sent through the gateway in the last minute (resets on restart). Click to view the request chart',
  cardSyncTip: 'Refresh usage and credits',
  cardTestTip: 'Health check (sends one real chat request)',
  cardCopyTip: 'Copy full API Key',
  cardCliTip: 'Connect Kiro CLI with this API Key',

  // ============ GatewayHistoryModal ============
  historyTitle: 'Gateway call history',
  historyTitleWithLabel: 'Gateway call history · {label}',
  historyColTime: 'Time (per minute)',
  historySucceeded: 'Succeeded',
  historyFailed: 'Failed',
  historyChatRequests: 'Chat requests',
  historySucceededFailed: 'Succeeded / failed',
  historyTotalCredits: 'Total credits',
  historyAvgActive: 'Avg per active minute',
  historyPerMinute: 'req/min',
  historyLoading: 'Loading…',
  historyEmpty: 'This key has no gateway calls yet',
  historyTipRequests: 'Requests {requests} · Succeeded {succeeded}',
  historyTipCredits: 'Credits {credits}',
  historyResetTitle: "Clear this key's gateway stats",
  historyResetContent:
    'This also clears the accumulated request count, success rate, credit usage and all history charts. This cannot be undone.',
  historyResetDone: "Cleared this key's gateway stats",

  // ============ ApiKeyDetailDrawer ============
  detailTitle: 'API Key details',
  detailRefreshUsage: 'Refresh usage',
  detailTest: 'Health check',
  detailWarning: 'An API Key can call Kiro services directly. Do not share it with anyone.',
  detailFullCredential: 'Full credential',
  detailBasicInfo: 'Basic info',
  detailStatusError: 'Error',
  detailStatusNormal: 'Normal',
  detailStatusUnchecked: 'Not checked',
  detailEdit: 'Change',
  detailCreatedAt: 'Added',
  detailLastSynced: 'Last synced',
  detailSubscription: 'Subscription',
  detailPlan: 'Plan',
  detailNextReset: 'Next reset',
  detailResetInDays: '(in {days} days)',
  detailCreditsUsage: 'Credits & usage',
  detailTotalCredits: 'Total {credits} Credits',
  detailBaseQuota: 'Base quota',
  detailQuota: 'Quota',
  detailBonusQuota: 'Bonus quota',
  detailBonusExpires: '(expires {date})',
  detailRegionTitle: 'Change region',
  detailRegionWarning:
    "Changing the region clears this key's cached subscription, quota and credit history, which then need to be synced again.",
  detailRegionRequired: 'Select or enter a region',
  detailRegionChanged: 'Region changed to {region}; quota re-synced',
  detailSynced: 'Subscription and quota updated',
  detailKeyCopied: 'Full API Key copied',
  detailEmailCopied: 'Email copied',
  detailExported: 'Exported',

  // ============ ApiKeyFilterPanel ============
  filterMatched: '{count} API Key(s) matched'
} satisfies Namespace<'keysUi'>

// English · app：应用外壳与杂项：导航、标题栏、路由标题、主页、关于页、App.tsx、utils/、hooks/、stores/update 与 refreshLog
import type { Namespace } from '../types'
export default {
  // Navigation & route titles
  navHome: 'Home',
  navAccounts: 'Accounts',
  navAccountsCount: 'Accounts ({count})',
  navKeys: 'API Keys',
  navKeysCount: 'API Keys ({count})',
  navProxy: 'LLM Gateway',
  navProxyLocal: 'Local proxy',
  navProxyRelay: 'API proxy',
  navTools: 'Tools',
  navLogs: 'Logs',
  navSettings: 'Settings',
  navAbout: 'About',
  themeLightMode: 'Light mode',
  themeDarkMode: 'Dark mode',
  backHome: 'Back to Home',
  newVersionBadge: 'New',
  sidebarExpand: 'Expand sidebar',
  sidebarCollapse: 'Collapse sidebar',

  // Title bar: background tasks
  taskImportValidation: 'Validating bulk import',
  taskKeyRefresh: 'Refreshing account tokens',
  taskUsageRefresh: 'Refreshing account usage & credits',
  taskFullRefresh: 'Refreshing account tokens & credits',
  taskApiKeyUsageRefresh: 'Refreshing API Key usage',
  taskViewResult: 'View results of this round',
  taskAborting: 'Stopping…',
  taskAbort: 'Stop',
  abortRefreshTitle: 'Stop this refresh round?',
  abortRefreshContent:
    '{task}, {done}/{total} done. The remaining accounts will not be refreshed this round; results already refreshed are kept.',
  abortKeyRefreshTitle: 'Stop this API Key refresh round?',
  abortKeyRefreshContent:
    '{done}/{total} done. The remaining API Keys will not be refreshed this round; results already refreshed are kept.',

  // Title bar: current account / API Key
  viewAccountDetail: 'Click to view account details',
  ideAccount: 'IDE: {account}',
  ideNoMatch: 'IDE: no matching account',
  cliAccount: 'Kiro CLI: {account}',
  cliNoMatch: 'Kiro CLI: no matching account',
  crewDetecting: 'Checking Kiro Crew sign-in…',
  crewNoMatch: 'Kiro Crew: no matching account',
  crewDetectionUnavailable: 'Unable to check Kiro Crew sign-in status',
  crewAccount: 'Kiro Crew: {account}',
  crewCliAccount: 'Kiro Crew (via CLI): {account}',
  redetect: 'Detect again',
  currentApiKey: 'Current API Key: {key}',
  gatewayDetecting: 'Checking API Key gateway',
  currentApiKeyPending: 'Current API Key: {key} (waiting for an IDE request to confirm)',
  gatewayNoKey: 'The gateway has taken over the IDE, but no API Key is selected',
  selectedKeyTakeoverError: 'Selected API Key: {key}; IDE takeover is not working',
  gatewayNotTakenOver: 'API Key gateway is on, but the IDE endpoint is not taken over',
  gatewayOff: 'API Key gateway is off',

  // App.tsx: quit confirmation
  quitTitle: 'Quit Kiro Manager Lite',
  quitContent: 'Quitting stops auto refresh and proactive IDE renewal, and closes the tray icon too.',
  quitOk: 'Quit',

  // utils/format
  never: 'Never',
  statusNormal: 'Normal',
  statusExpired: 'Expired',
  statusError: 'Error',
  statusBanned: 'Banned',
  statusUnchecked: 'Unchecked',

  // utils/ui
  labelValue: '{label}: {value}',
  confirmDeleteOk: 'Delete',
  moveToTrash: 'Move to Trash',
  useApiKeyTitle: 'Use this API Key (set as current)',
  useApiKeyContent: 'Use {label} and set it as the current API Key?',
  useApiKeyOk: 'Set as current',

  // utils/tray
  tokenMinutesLeft: '{count} min left',
  tokenHoursLeft: '{count} h left',
  trayNoActive: 'No account is signed in',
  trayRefreshed: 'Current account info refreshed',
  refreshFailed: 'Refresh failed',
  trayNoUsable: 'No normal accounts to switch to',
  trayNoOther: 'No other accounts to switch to',
  traySwitched: 'Switched to {email}. Restart Kiro IDE to apply',
  switchFailed: 'Switch failed',

  // utils/groups, batchRun, batchQuery, freshAccount
  groupNameEmpty: 'Group name cannot be empty',
  groupNameExists: 'Group "{name}" already exists',
  batchAborted: 'Stopped',
  batchAborting: 'Stopping, waiting for in-flight requests to return…',
  batchQueryResult: 'Batch query of {count} keywords: {hits} with results',
  batchQueryResultMissing: 'Batch query of {count} keywords: {hits} with results, {missing} not found',
  refreshTokenFailed: 'Failed to refresh token: {error}',

  // utils/appInfo
  appTagline:
    'Kiro multi-account / API Key management · Quick sign-in to Kiro IDE / CLI / Crew · Local proxy & client setup · Local gateway & call stats · Auto refresh of tokens/credits · Tools · Built-in private browser · Runs in the tray',

  // utils/listSort
  sortCreatedAt: 'Date added',
  sortEmail: 'Email',
  sortUsage: 'Usage %',
  sortUsedCredits: 'Credits used',
  sortRemainingCredits: 'Credits left',
  sortRecent30: 'Credits used, last 30 min',
  sortRecent60: 'Credits used, last 1 h',
  sortRecentDay: 'Credits used, last 24 h',
  sortReset: 'Days until reset',
  sortToken: 'Token validity',
  sortDesc: 'Descending',
  sortAsc: 'Ascending',
  sortLabel: '{field} · {dir}',

  // hooks/useChatTest
  chatTestDefaultPrompt: 'Print your exact model name and the exact current time!',
  chatTestInputRequired: 'Enter the content to send',
  chatTestModelRequired: 'Select a model',
  chatTestFirstByte: 'First token {ms} ms',
  chatTestTotalTime: 'Total {ms} ms',
  chatTestChars: '{count} chars',
  chatTestThinkingChars: 'Thinking {count} chars',

  // hooks/useListSelection
  batchScopeSuffix: ' ({count})',

  // Home
  homeWelcome: '{greeting}, welcome to Kiro Manager Lite',
  greetNight: 'It’s late',
  greetMorning: 'Good morning',
  greetForenoon: 'Good morning',
  greetNoon: 'Good afternoon',
  greetAfternoon: 'Good afternoon',
  greetEvening: 'Good evening',
  homeStatTotal: 'Total credentials',
  homeStatAccounts: 'Accounts',
  homeStatKeys: 'API Keys',
  homeAccountQuota: 'Account quota',
  homeKeyQuota: 'API Key quota',
  quotaNounAccount: 'accounts',
  quotaNounKey: 'API Keys',
  homeInUse: 'In use',
  homeCardKeyTitle: 'Kiro API Key Gateway',
  homeIdeEmpty: 'Kiro IDE is not signed in with a managed account',
  homeCliEmpty: 'Kiro CLI is not signed in with a managed account',
  homeCrewEmpty: 'Kiro Crew is not signed in with a managed account',
  homeKeyEmpty: 'The local gateway is off, or no API Key is selected yet',
  goAccounts: 'Go to Accounts',
  goKeys: 'Go to API Keys',
  tokenUnknown: 'Token unknown',
  tokenExpired: 'Token expired',
  tokenMinutes: 'Token {count} min',
  tokenHours: 'Token {count} h',
  groupTagTitle: 'Group: {name}',
  ideInUse: 'In use by IDE',
  cliInUse: 'In use by CLI',
  crewInUse: 'In use by Crew',
  crewViaCli: 'Crew via CLI',
  gatewayInUse: 'In use by gateway',
  usageUpdatedAt: 'Usage & credits updated at {time}',
  subscriptionDaysLeft: 'Plan: {days} days left',
  tierUnknown: 'Tier unknown',
  notSynced: 'Not synced yet',
  quotaResetInDays: 'Quota resets in {days} days',
  quotaResetUnknown: 'Reset time unknown',
  homeCardViewDetail: 'View {name} details',
  homeCardNote: 'Note: {note}',
  quotaBasedOn: 'Based on {count} valid {noun}',
  quotaTotal: 'Total quota',
  quotaUsed: 'Used',
  quotaAvailable: 'Available',
  quotaUsageRate: 'Usage rate',
  quotaProgress: 'Overall usage',
  quotaOverWarning:
    '{count} {noun} have used more credits than their current quota (total {excess}), usually because of a plan downgrade. Their available quota counts as 0',
  quotaEmpty: 'No {noun} with quota yet',

  // About
  aboutVersion: 'Version {version}',
  aboutCheckUpdate: 'Check for updates',
  aboutChangelog: 'Changelog',
  aboutJumpVersion: 'Jump to version',
  aboutChangelogFailed: 'Could not load the changelog',
  aboutJoinGroup: 'Join the community',
  aboutVersionInfo: 'Version info',
  aboutAppVersion: 'App version',
  aboutPlatform: 'Platform',
  aboutTechStack: 'Tech stack',
  aboutIntroTitle: 'About this app',
  aboutSummary:
    'Manage multiple Kiro accounts and API keys in one place. Switch accounts in Kiro IDE, CLI, and Crew, track credit usage, and review model requests.',
  aboutIntroText:
    'Kiro Manager Lite is an Electron desktop app for Windows, macOS, and Linux. Its interface uses React, TypeScript, and Ant Design.',
  aboutDataPrivacy:
    'The app encrypts account credentials and API keys on this device. With cloud forwarding enabled, requests are always encrypted in transit: the relay uses two layers of TLS, and direct mode negotiates an AES-256-GCM session key with the server\'s public key.',
  aboutFeatures: 'Key features',
  colon: ':',
  featureAccountsName: 'Multi-account management',
  featureAccountsDesc:
    'Five ways to add accounts: online sign-in with Google / GitHub / Builder ID / Enterprise SSO, OIDC credentials, or reading the local sign-in state; search, multi-criteria filters (including total and remaining credits), sorting and bulk actions stay smooth with thousands of accounts',
  featureKeysName: 'API Key management',
  featureKeysDesc:
    'Manage Kiro API Keys starting with ksk_: sync quota by region, run health checks and view credit history; you can also request API Keys with account credentials, including in bulk',
  featureGroupsName: 'Groups & views',
  featureGroupsDesc:
    'Accounts and API Keys share one set of custom groups; switch between card, compact card and list views, and your choice is remembered',
  featureQuickLoginName: 'Quick sign-in',
  featureQuickLoginDesc:
    'Write an account into Kiro IDE in one click (profileArn is verified before saving, and the IDE can restart automatically), or sign in to Kiro CLI and Kiro Crew in one click, with a local install check first',
  featureRefreshName: 'Refresh & renewal',
  featureRefreshDesc:
    'Tokens and credits refresh automatically on separate schedules; the token of the current IDE account is renewed and saved before it expires, so you stay signed in',
  featureChatTestName: 'Streaming health check',
  featureChatTestDesc:
    'Health check with a real chat: searchable models, reasoning levels in a submenu, and every request sent upstream with its raw response available to inspect',
  featureSubscriptionName: 'Subscription & Kiro website',
  featureSubscriptionDesc:
    'View subscription status and available tiers, open the Stripe billing page, generate subscription links in bulk; the built-in private browser opens the Kiro website dashboard without signing in',
  featureProxyName: 'Local proxy',
  featureProxyDesc:
    'Turn an account pool or API Key pool into OpenAI / Anthropic / Gemini compatible APIs, with round-robin selection, retry on another account after a failure, managed web search, request logs and per-key usage stats',
  featureClientsName: 'Client setup',
  featureClientsDesc:
    'Write config in one click for 12 CLI and desktop clients such as Claude Code, Codex, Cursor and VS Code, with a full backup before writing and one-click restore',
  featureGatewayName: 'Local gateway',
  featureGatewayDesc:
    'Route Kiro IDE AI requests to a chosen API Key and switch keys at any time while running; requests, success rate and credits are counted from real requests, with call history to review; optional auto-continue on errors retries by status code, count and interval',
  featureUsageName: 'Usage & history',
  featureUsageDesc: 'Records credit changes on every refresh, with trend charts, detail tables and Excel export',
  featureImportExportName: 'Import & export',
  featureImportExportDesc:
    'Card codes, JSON, CSV and TXT are interchangeable; import multiple files at once, or split exports into a zip archive',
  featureToolsName: 'Tools',
  featureToolsDesc:
    'Auto-approve AI actions, reset and restore the machine ID, Kiro UA header version (switch Kiro IDE / AWS SDK versions using real official combinations), outbound domain stats, egress IP and website connectivity checks',
  featurePrivacyName: 'Privacy mask',
  featurePrivacyDesc:
    'Hide emails, nicknames, API Keys, notes and group tags in one click; choose what to mask separately for accounts and API Keys, so screenshots and recordings are worry-free',
  featureLogsName: 'Logs',
  featureLogsDesc:
    'Main process and UI logs on one timeline, filterable by level, category, keyword and time, and exportable',
  featureSettingsName: 'Personalization',
  featureSettingsDesc:
    'Theme and accent color, sidebar / top bar layout, control size, network proxy (HTTP / SOCKS5), built-in browser region, scheduled backups and reset',
  featureUpdateName: 'In-app updates',
  featureUpdateDesc:
    'Download a new version right in the app, verify its SHA-256 and install it, with download progress and cancel at any time',
  featureDesktopName: 'Desktop experience',
  featureDesktopDesc:
    'Runs in the system tray (view the current account, refresh, switch accounts), configurable close behavior, custom protocol launch, single-instance lock',
  aboutAuthor: 'Author',
  aboutAuthorAvatar: 'Author avatar',
  aboutGithubHome: 'GitHub profile',
  aboutSponsor: 'Support the project',
  aboutSponsorText:
    'This project is free and open source. If it saved you some effort, you can buy the author a coffee. Entirely optional.',
  sponsorWechat: 'WeChat',
  sponsorAlipay: 'Alipay',
  aboutSponsorQrAlt: '{name} payment QR code',
  aboutCredits: 'Acknowledgements & license',
  aboutCreditsText:
    'This project is open source under AGPL-3.0. Thanks to the following open source projects for paving the way; this project learned from, borrowed from and reimplemented their work:',
  creditAccountManager:
    'Kiro multi-account manager, the source of this project’s account management API implementation (AGPL-3.0)',
  creditKiroGo: 'A Go service that turns Kiro accounts into OpenAI / Anthropic compatible APIs',
  creditKiroRs: 'An Anthropic Claude API compatible proxy written in Rust that converts requests to the Kiro API',
  creditNewApi: 'An AI gateway connecting models, apps and agents',
  creditSub2api: 'An AI API gateway platform for distributing and managing subscription quotas',
  creditKiro: 'Official Kiro repository',
  aboutCheckEmpty: 'No valid version check result was received. Please try again later',
  aboutChecking: 'Checking for updates',
  aboutCheckingDetail: 'Connecting to GitHub to get the latest version, please wait…',
  aboutCheckFailed: 'Update check failed',
  aboutCheckFailedDetail: 'Try again later, or download the latest version manually from the project page.',
  aboutUpToDate: 'You’re up to date',
  aboutCurrentVersion: 'Current version v{version}',
  aboutCheckingFooter: 'Checking, please don’t close…',
  aboutRecheck: 'Check again',
  aboutManualUpdate: 'Update manually',
  aboutGotIt: 'OK',
  aboutGroupTitle: 'User community',
  aboutGroupQrAlt: 'QQ group QR code',
  aboutGroupTip: 'Scan with QQ to join the group'
} satisfies Namespace<'app'>

// English · settings: views/SettingsView.tsx
import type { Namespace } from '../types'
export default {
  appearanceTitle: 'Interface & Display',
  language: 'Language',
  languageSystem: 'Follow system ({name})',
  languageHint:
    'Takes effect immediately. "Follow system" uses your OS preferred language, or English if it is not in the list',

  // Interface & Display
  themeMode: 'Theme',
  themeAuto: 'Auto',
  themeLight: 'Light',
  themeDark: 'Dark',
  themeModeHint: 'Choose the interface theme. "Auto" switches between light and dark with the system',
  primaryColor: 'Accent color',
  colorViolet: 'Violet',
  colorSkyBlue: 'Sky blue',
  colorCyan: 'Cyan',
  colorEmerald: 'Emerald',
  colorAmber: 'Amber',
  colorSakura: 'Rose',
  colorVermilion: 'Vermilion',
  primaryColorHint: 'The accent color used for buttons, links and selected items',
  layoutMode: 'Layout',
  layoutSide: 'Sidebar',
  layoutTop: 'Top bar',
  layoutModeHint:
    'Sidebar puts navigation on the left; Top bar moves it to the top of the window for a wider content area',
  fontMode: 'Font',
  fontSans: 'Sans',
  fontSerif: 'Serif',
  radiusMode: 'Corner radius',
  componentSize: 'Control size',
  sizeDefault: 'Default',
  sizeLarge: 'Large',
  privacyMode: 'Privacy mask',
  privacyModeHint: 'Hide emails, nicknames, API Keys and other private info in lists and details',
  usagePrecision: 'Credits (2 decimals)',

  // Next auto refresh
  nextRefreshOff: 'Off, will not run automatically',
  nextRefreshRunning: 'Running this round…',
  countdownMinutes: 'in {minutes} min {seconds} sec',
  countdownSeconds: 'in {seconds} sec',
  nextRefreshAt: 'Next refresh {time} ({countdown})',

  // Shared by account and API Key refresh
  taskManager: 'Tasks',
  autoRefreshUsage: 'Auto refresh usage',
  skipExhausted: 'Skip when used up',
  autoRefreshTrashed: 'Auto refresh in Trash',
  autoRefreshTrashedHint: 'Requires the corresponding auto refresh switch above. You can still refresh manually.',
  creditUsageLabel: 'Credit usage',
  usageApi: 'Usage API',
  usageApiRest: 'REST (q.*.amazonaws.com)',
  usageApiRestRecommended: 'REST (q.*.amazonaws.com, recommended)',
  usageApiCbor: 'CBOR (app.kiro.dev portal)',
  usageApiManagementRecommended: 'Management API (management.*.kiro.dev, recommended)',
  usageRefreshInterval: 'Usage interval',
  concurrency: 'Concurrency',
  throttle: 'Rate limit',
  throttleRule: 'After every {count}, wait {wait} before continuing',
  throttleCountUnit: 'items',
  throttleHint: 'Set the wait to 0 for no limit',
  confirmBeforeDelete: 'Confirm deletion',

  // Account refresh
  accountRefreshTitle: 'Account refresh',
  autoRefreshKey: 'Auto refresh tokens',
  autoRefreshKeyHint:
    'Only refreshes accounts expiring within 30 minutes, avoiding needless Refresh Token rotation',
  proactiveRenewal: 'IDE early renewal',
  proactiveRenewalHint:
    "When the IDE's active account token has ~15 minutes left, refresh it ahead of time so Kiro IDE never refreshes on its own",
  autoRefreshUsageHint:
    'Periodically fetch account credit usage and subscription info, using the usage interval and concurrency below',
  refreshKeyLabel: 'Token',
  skipExhaustedCredits: 'Remaining credits',
  skipExhaustedHint:
    "Accounts that have used up their credits stop refreshing the enabled items and resume when the quota resets; the IDE's current account still refreshes its token",
  keyRefreshInterval: 'Token interval',
  keyRefreshIntervalHint: 'How often to check for tokens about to expire',
  usageRefreshIntervalHint: 'How often to fetch credit usage and subscription info',
  concurrencyHint: 'Too much concurrency may trigger rate limiting',
  accountTipScope:
    'Auto token refresh only handles accounts expiring within 30 minutes. Auto usage refresh skips banned accounts and accounts with invalid credentials. Both start with the least recently checked accounts. Concurrency and the rate limit above set the pace.',
  accountTipSkipExhausted:
    'The "Token" and "Remaining credits" switches under "Skip when used up" apply to auto refresh and to full refreshes with no accounts selected, and only to accounts whose used credits have reached the total quota before the reset time; accounts with overage billing enabled never count as used up. With both on, such accounts are skipped entirely; when refreshing tokens and credits together with only one on, only the other item is refreshed. Refreshing selected accounts or a single card is not affected; refresh manually once after upgrading the subscription or adding quota.',
  accountTipIdeAccount:
    'The "Token" switch under "Skip when used up" does not apply to the current IDE account. Its token refreshes as usual to keep the stored credentials valid. Even if you refresh only credit usage, the app may renew an expired token once to fetch usage.',
  accountTipLanes:
    'Token refresh and usage refresh run on separate lanes with their own timers and can run at the same time; the same account is never refreshed by both at once.',
  accountTipManyAccounts:
    'With many accounts, use a longer usage interval: the number of requests for a full usage fetch grows linearly with the number of accounts.',
  accountTipStartup:
    'If the interval has passed since the last refresh when the app starts, refreshing begins right away; progress and the rate-limit wait countdown show in the top progress bar and can be stopped at any time.',
  accountTipOverlap:
    'If the previous usage refresh (auto or manual) is still running when the next one is due, that round is skipped and postponed to the next interval, so rounds never overlap; if the previous token refresh is still running when the next one is due, it runs right after that one finishes.',
  accountTipThrottle:
    'The rate limit applies to manual and auto token and usage refreshes, independent of concurrency: once the set count is reached, it waits for in-flight requests to return and then pauses. Each task round counts separately.',
  accountTipMissedRounds:
    'Rounds missed while the window is minimized to the tray or the computer is asleep run automatically afterwards, with no need to reopen the window.',
  accountTipProactiveRenewal:
    "Early renewal keeps a timer only for the one account currently active in the IDE; after a successful renewal it writes back to disk and refreshes the interface. Once that account is no longer the IDE's current account, it stops automatically and leaves renewal to the IDE.",

  // API Key refresh
  apiKeyRefreshTitle: 'API Key refresh',
  apiKeyAutoRefreshUsageHint:
    'Periodically sync subscription type and credit usage for API Keys. On by default.',
  apiKeySkipExhaustedHint:
    'API Keys that have used up their credits stop refreshing usage and resume when the quota resets',
  apiKeyUsageRefreshIntervalHint: 'Syncs every 5 minutes by default',
  apiKeyConcurrencyHint:
    'Number of API Keys synced at once per batch; too much concurrency may trigger rate limiting',
  apiKeyConfirmBeforeDeleteHint: 'Ask for confirmation before deleting an API Key',
  apiKeyTipStartup:
    'When first enabled, or if the interval has passed since the last sync, a round runs automatically after the app starts; progress and the wait countdown show in the top progress bar and can be stopped at any time.',
  apiKeyTipOrder:
    'Auto sync starts from the least recently checked Keys; Keys with invalid credentials are skipped.',
  apiKeyTipUsageApi:
    "All three usage APIs return the same quota: the Management API is what Kiro IDE uses with API Keys and is the default; REST can only query the Key's own region, and CBOR goes through the web portal. With REST or CBOR selected, if the API rejects the request (400 / 401 / 403), it automatically queries again with the Management API.",
  apiKeyTipSkipExhausted:
    '"Skip when used up" applies to auto sync and full refreshes with nothing selected: Keys whose used credits have reached the total quota before the reset time are skipped. Refreshing selected Keys or a single card is not affected; refresh manually once after upgrading the subscription or adding quota.',
  apiKeyTipThrottle:
    'The rate limit applies to both manual and auto sync, independent of concurrency: once the set count is reached, it waits for in-flight requests to return and then pauses. If the previous round is still running when the next one is due, that round is skipped and postponed to the next interval.',
  apiKeyTipMissedRounds:
    'Rounds missed while the window is minimized to the tray or the computer is asleep run automatically afterwards.',
  apiKeyTipFailure:
    'If a sync fails, the last successful subscription and quota are kept and only the error status is updated.',

  // Network proxy
  proxyTitle: 'Network proxy',
  proxyEnabled: 'Enable proxy',
  proxyUrl: 'Proxy URL',
  proxySaved: 'Proxy URL saved',
  testConnection: 'Test connection',
  proxySaveFailed: 'Could not save the proxy URL. Please try again.',
  proxyTestTitle: 'Proxy connection test',
  proxyTestHint: 'This test uses only the saved proxy and leaves the proxy switch unchanged.',
  proxyTimeout: 'Connection timed out after one automatic retry',
  proxyIpRateLimited: 'Test site rate limit reached',
  proxyIpForbidden: 'Test site denied access',
  proxyTipFormat:
    'Supports http / https / socks5 / socks5h, optionally with a username and password, e.g. socks5h://username:password@host:port; without a protocol it is treated as http, e.g. 127.0.0.1:7890.',
  proxyTipProxied:
    'Requests that use the proxy: account token refresh, credit usage and subscription queries, online sign-in, account and API Key health check chats, API Key usage sync, API Key requests, local proxy forwarding to upstream, web search, network check, and checking for and downloading app updates.',
  proxyTipDirect: 'The API Key gateway sends chats directly to the upstream service. Model queries follow the cloud setting. The built-in browser uses the system proxy.',
  proxyTipFallback:
    'When the switch is off or the URL is empty, API requests use the HTTPS_PROXY or HTTP_PROXY environment variable if available. Otherwise, they connect directly.',
  proxyTipSocks:
    'socks5 and socks5h behave the same: target domains are resolved by the proxy and no DNS lookup happens locally. If the username or password contains special characters such as @ : /, URL-encode them first (e.g. @ becomes %40).',
  proxyTipApply:
    'Takes effect as soon as it is saved, no restart needed; see the actual exit IP in "Tools → Network check".',

  cloudTitle: 'Cloud-based model availability checks and test chats',
  cloudEnabled: 'Enable cloud relay',
  cloudConfirmTitle: 'Before you enable the relay',
  cloudAcknowledge: 'Confirm and enable',
  cloudScope: 'Only model queries and chats in the in-app test dialog use the address below. After local verification, the app automatically checks available models for new accounts and API keys.',
  cloudReconfirm: 'Editing or deleting the current URL turns off the relay. Check the URL and mode when enabling it again.',
  cloudToggleFailed: 'Could not change the relay settings. Check the current URL and try again.',
  cloudUrl: 'Cloud URL',
  cloudInvalid: 'Enter an HTTPS URL with an optional port. Omit credentials, paths and parameters.',
  cloudSaved: 'Cloud URL saved',
  cloudSaveFailed: 'Could not save cloud URL',
  cloudConnected: 'Connected to Kiro through the relay in {ms} ms',
  cloudFailed: 'Could not reach Kiro. Check your network or try a different relay.',
  cloudAddressCheckFailed: 'URL verification failed. Check that the relay or direct service is deployed correctly at this URL.',
  cloudOfficial: 'Official',
  cloudRelay: 'Relay',
  cloudDirect: 'Direct',
  cloudRelayHint: 'Relay mode uses two layers of TLS. The app connects to the relay over HTTPS, then establishes TLS with Kiro or AWS inside the tunnel, and the relay only forwards encrypted data.',
  cloudDirectHint: 'Direct mode uses HTTPS and AES-256-GCM. The server can decrypt requests and read tokens, API keys and test chats. Only use a service you trust.',
  cloudCustom: 'Custom',
  cloudAdd: 'Add cloud URL',
  cloudEdit: 'Edit cloud URL',
  cloudEditHint: 'The new URL replaces the original only after it passes the connection test.',
  cloudDelete: 'Delete cloud URL',
  cloudDeleteConfirm: 'Delete the custom URL {url}?',
  cloudDeleteActive: 'This URL is in use. Deleting it will turn off the relay and restore the default URL {url}.',
  cloudDeleted: 'Cloud URL deleted',
  cloudDeleteFailed: 'Could not delete the cloud URL',
  cloudDuplicate: 'This URL is already in the list. Select it there.',
  cloudTesting: 'Testing connection',
  cloudAddHint: 'After a successful connection test, the URL is added to the list. Select it and confirm to enable it.',
  cloudPurpose:
    'Use the cloud for model queries and in-app test chats. This also applies to model lookups after adding or importing accounts and API keys. {guide}',
  cloudGuide: 'Read about the two modes and the deployment guide',
  cloudHint: 'Select a URL and confirm to save it and enable the relay together. Click Add next to Custom to add your own relay.',
  cloudPrivacy: 'Sign-in, credential verification, routine token refreshes and usage checks use the local network. The local proxy and API Key gateway follow this setting for model queries. External client chats always use the local network.',

  // Built-in browser
  browserTitle: 'Built-in browser',
  browserLocale: 'Browser region',
  browserLocaleCustom: 'Custom…',
  browserLocaleApplyHint: 'No app restart needed. Reload open pages to apply the change.',
  customLocaleTag: 'Custom tag',
  customLocalePlaceholder: 'e.g. zh-Hant-HK',
  customLocaleCurrent: 'Saved: {locale}',
  browserTipScope:
    'Applies to the built-in browser and its pop-ups. The region sets the preferred language. Each site decides which currency to display.',
  browserTipSearch:
    'The dropdown is searchable by region name or language tag; choose "Custom" to enter any BCP 47 tag.',
  browserTipApply:
    'Once saved, the selected region sets the Accept-Language header for new requests and the browser language reported to new pages.',
  browserTipIndependent:
    "Does not change this app's own interface language, nor the AWS region your accounts belong to.",
  browserTimeZone: 'Browser time zone',
  browserZoneSystem: 'Use system time zone',
  browserZoneFixed: 'Custom time zone',
  browserZoneSearch: 'Search common cities or IANA time zone names, or choose Custom to enter a name.',
  browserZoneInvalid: 'Enter a valid IANA time zone name, such as America/Los_Angeles.',
  browserZoneSaveFailed: 'Could not save the browser time zone. Try again.',
  browserZoneTip: 'The browser uses the system time zone by default. Changing it affects only the built-in browser and its pop-ups. Your computer clock stays the same.',
  zoneShanghai: 'Shanghai',
  zoneHongKong: 'Hong Kong',
  zoneTaipei: 'Taipei',
  zoneTokyo: 'Tokyo',
  zoneSeoul: 'Seoul',
  zoneSingapore: 'Singapore',
  zoneHoChiMinh: 'Ho Chi Minh City',
  zoneLosAngeles: 'Los Angeles',
  zoneDenver: 'Denver',
  zoneChicago: 'Chicago',
  zoneNewYork: 'New York',
  zoneLondon: 'London',
  zoneParis: 'Paris',
  zoneBerlin: 'Berlin',
  zoneSydney: 'Sydney',

  // Batch import
  importTitle: 'Batch import',
  importConcurrency: 'Concurrency',
  importConcurrencyHint: 'Number of accounts verified at once; too high may trigger API rate limiting',
  importTipRange:
    'The recommended range is 10-100. Too high may cause many "Verification failed" results; too low makes importing slower.',
  importTipBatches:
    'Thousands of entries are verified in batches at this concurrency instead of sending every request at once.',
  importTipIndependent: 'Independent of the concurrency under "Account refresh"; neither affects the other.',

  // System tray
  trayTitle: 'System tray',
  trayEnabled: 'Enable tray',
  trayEnabledHint: 'Show an icon in the system tray',
  closeAction: 'Close button',
  closeActionHint: 'What happens when you click the close button',
  closeAsk: 'Ask every time',
  closeMinimize: 'Minimize to tray',
  closeQuit: 'Quit the app',
  trayTipClick: 'Click the tray icon to open the quick panel. Double-click to show the main window.',
  trayTipRightClick: 'Right-click to refresh or switch accounts, copy the email address, or quit.',
  trayTipMenu: 'The panel lists signed-in IDE, CLI and Crew accounts. Select an account to see its details.',

  // Data management
  dataTitle: 'Data management',
  dataDir: 'Data folder',
  importExport: 'Import / Export',
  exportData: 'Export data',
  importData: 'Import data',
  resetData: 'Reset',
  backupScope:
    'accounts, Kiro API Keys, usage history of accounts and API Keys, and local proxy API Keys',
  dataTipExportScope:
    'Exported content: {scope}. Settings, reverse proxy listener config and the like are not included.',
  dataTipPlaintext:
    'Exports to a plaintext .json file containing account credentials and all kinds of API Keys. Keep it safe and do not share it.',
  dataTipImport:
    'Import only accepts .json files exported by this app. It replaces the matching accounts, API Keys, usage history and reverse proxy API Keys on this machine and leaves other data unchanged; the app restarts automatically when done. Files in the backup folder can be imported directly too.',
  dataTipReset:
    'Reset first restores the external config this app changed (Machine ID, Kiro IDE endpoint, auto-approve AI actions, desktop agents it wrote), then clears all data, logs, history and the backup folder, just like a fresh install. The app restarts automatically when done.',
  exportFailed: 'Export failed',
  exported: 'Data exported',
  readBackupFailed: 'Failed to read the backup',
  importAccounts: '{count} account(s)',
  importApiKeys: '{count} Kiro API Key(s)',
  importProxyKeys: '{count} reverse proxy API Key(s)',
  importUsageHistory: 'usage history',
  listSeparator: ', ',
  importExportedAt: 'Exported at: {time}',
  importExportedAtVersion: 'Exported at: {time} (v{version})',
  importIncludes: 'Includes: {items}',
  importNothing: 'nothing importable',
  importReplaceNote:
    'Parts included in the file replace the matching data on this machine; parts not included, along with settings and other data, stay unchanged. The app restarts automatically when done.',
  importNewerSchema:
    'This file comes from a newer version of the app. Parts this version understands are imported as usual; the rest is ignored.',
  importOk: 'Import and restart',
  importFailed: 'Import failed',
  resetContent:
    'Deletes all accounts, API Keys, settings, local proxy config and reverse proxy API Keys, logs, history and every backup in the backup folder, just like a fresh install.',
  resetIrreversible: 'This cannot be undone. The app restarts automatically when done.',
  resetOk: 'Confirm reset',
  resetFailed: 'Reset failed',

  // Scheduled backup
  backupTitle: 'Scheduled backup',
  backupEnabledHint:
    'When on, backs up silently on the schedule below; the content is identical to "Export data"',
  backupCycle: 'Schedule',
  backupHourUnit: 'h',
  backupMinuteUnit: 'min',
  monthDay: 'Day {day}',
  backupNextRun: '· Next run {time}',
  backupKeep: 'Keep',
  backupKeepPrefix: 'Latest',
  backupKeepSuffix: 'copies',
  backupKeepHint: 'Older backups beyond this number are deleted after the next backup',
  backupDir: 'Backup folder',
  backupStatus: 'Last backup: {last} · {count} kept',
  backupLastError: '({error})',
  backupNever: 'Never backed up',
  backupLastFailed: '{time} (failed)',
  backupNow: 'Back up now',
  openBackupDir: 'Open backup folder',
  backupFailed: 'Backup failed',
  backupFailedReason: 'Backup failed: {error}',
  backupDone: 'Backed up to the backup folder',
  backupTipContent:
    'Backup files are identical to "Export data" (plaintext .json) and also contain credentials. Keep them safe.',
  backupTipMissed:
    'A backup missed while the app was closed or the computer was asleep runs once at the next startup or wake-up, not once for every missed run.'
} satisfies Namespace<'settings'>

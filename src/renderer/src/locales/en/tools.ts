// English · tools：常用工具 components/tools/* 与 views/ToolDetailView.vue、views/ToolsView.vue
import type { Namespace } from '../types'

export default {
  // ============ Tools home & detail page ============
  toolsHome: 'Tools',
  notFoundTitle: 'Tool not found',
  notFoundDesc: 'It may have been removed or renamed',
  backToTools: 'Back to Tools',
  openDirFailed: 'Failed to open folder',

  // ============ Tool list: card titles & descriptions (registry.ts) ============
  autoApproveTitle: 'Auto-approve AI actions',
  autoApproveDesc:
    'Kiro runs terminal commands, reads and writes files, and makes web requests and searches without a confirmation prompt each time. Turning it off restores the original config',
  machineIdTitle: 'Machine ID reset & restore',
  machineIdDesc: 'Generate a fresh set of device IDs for Kiro IDE, or write back the backed-up original Machine ID',
  kiroVersionTitle: 'Kiro UA header version',
  kiroVersionDesc:
    'Customize the Kiro IDE and AWS SDK versions reported in the request UA, shared by the reverse proxy, health checks, usage and gateway',
  outboundTitle: 'Outbound domains',
  outboundDesc:
    'Records every domain this app has accessed, deduplicated by full hostname, with outbound details for each domain',
  networkTitle: 'Network check',
  networkDesc: 'See the current exit IP and test connectivity and latency to popular sites',
  creditsTitle: 'Plan credits calculator',
  creditsDesc:
    "Based on the time left in the current UTC month, calculates this month's cost and credits for upgrading from Free to each plan. Supports a custom time",

  // ============ Auto-approve AI actions ============
  autoApproveCardTitle: 'Auto-approve AI actions (commands / files / network)',
  autoApprovePartial: 'Partially active',
  autoApproveCardDesc:
    'When on, Kiro runs terminal commands, reads and writes files, and makes web requests and web searches without asking for confirmation each time.',
  autoApproveHint:
    'Different Kiro versions use two mechanisms, and this tool writes both to cover them: 0.x uses the IDE setting {trusted} (adds the wildcard {wildcard} and temporarily clears the higher-priority {denylist}; applies to terminal commands only); 1.0+ uses {permissions} (appends {tools} allow rules without match). Your original config is fully backed up and restored when you turn it off.',
  autoApproveDenyConflict: 'A higher-priority deny rule exists, so commands may still be blocked',
  autoApproveExternalAllow:
    "Found allow rules you configured yourself (shell, file read/write, web requests and search are all allow without match), so these actions already run without prompts. These rules don't belong to this app and won't be changed when you turn it off.",
  autoApproveUnavailable: 'Unavailable',
  autoApproveApplied: 'Active',
  autoApproveNotWritten: 'Not written',
  autoApproveNoRestartTip: 'Changes take effect in Kiro immediately, no restart needed',
  autoApproveRecheck: 'Check again',
  autoApproveReadFailed: 'Failed to read permission config',
  autoApproveRechecked: 'Permission config checked again',
  autoApproveFileMissing: "This file doesn't exist yet, so its folder was opened instead",
  autoApproveEnableFailed: 'Failed to turn on',
  autoApproveEnabled: 'Turned on. Takes effect in Kiro immediately, no restart needed',
  autoApproveDisableFailed: 'Failed to turn off',
  autoApproveDisabledRestored: 'Turned off and restored the previous config',
  autoApproveDisabledRemoved: 'Turned off and removed the allow entries this app wrote',
  autoApproveConfirmTitle: 'Review the risks before turning on',
  autoApproveConfirmLead:
    'Once on, Kiro runs terminal commands, reads and writes files, and makes web requests and web searches without asking you to confirm each one.',
  autoApproveRiskTitle: 'This hands your terminal, file system and network access over to the AI',
  autoApproveRiskDesc:
    'Destructive commands such as rm -rf, del and Remove-Item, reading and writing any file, and requests to any URL all run directly, and your command denylist is temporarily cleared while this is on. If the AI is misled by instructions in external content such as web pages, there is no human checkpoint.',
  autoApprovePointWrite:
    'Writes {trusted} in Kiro IDE settings and {permissions} (allowing shell, file read/write, web requests and search). Both are appended, and your existing entries stay unchanged.',
  autoApprovePointBackup:
    "The original values are fully backed up before turning on and restored as-is when you turn it off (keys or files that didn't exist before are deleted).",
  autoApprovePointHotReload: 'Kiro reads settings live and watches the permission file, so {noRestart}.',
  autoApproveNoRestart: 'no restart is needed',
  autoApprovePointTrust: 'Only turn it on temporarily in projects you trust, and turn it off when you are done.',
  autoApproveConfirmOk: 'I understand the risks, turn it on',

  // ============ Machine ID reset & restore ============
  machineIdStateLoading: 'Loading',
  machineIdStateNoBackup: 'No backup',
  machineIdStateOriginal: 'Original Machine ID',
  machineIdStateReset: 'Reset',
  machineIdReadFailed: 'Failed to read Machine ID',
  machineIdReread: 'Machine ID reloaded',
  machineIdIdeRestarted: '{done}. Kiro IDE has been restarted',
  machineIdIdeClosed: '{done}. Kiro IDE has been closed, please open it manually',
  machineIdIdeNextStart: '{done}. Takes effect the next time Kiro IDE starts',
  machineIdPartialWritten: '{result}. Some locations were not written: {warnings}',
  machineIdWarningSep: '; ',
  machineIdResetConfirmTitle: 'Reset Kiro Machine ID?',
  machineIdResetConfirmBackedUp:
    'A fresh set of device IDs will be generated. The original backup stays unchanged and can be restored anytime. If Kiro IDE is running, it is closed first and reopened after writing.',
  machineIdResetConfirmFirst:
    'A fresh set of device IDs will be generated. The current Machine ID is backed up automatically before the first reset, so it can be restored anytime. If Kiro IDE is running, it is closed first and reopened after writing.',
  machineIdResetOk: 'Reset',
  machineIdResetFailed: 'Reset failed',
  machineIdResetDone: 'Machine ID reset',
  machineIdRestoreConfirmTitle: 'Restore the original Machine ID?',
  machineIdRestoreConfirmContent:
    'The Machine ID backed up at {time} will be written back. If Kiro IDE is running, it is closed first and reopened after writing.',
  machineIdRestoreOk: 'Restore',
  machineIdRestoreFailed: 'Restore failed',
  machineIdRestoreDone: 'Original Machine ID restored',
  machineIdRereadBtn: 'Reload',
  machineIdRestoreBtn: 'Restore original',
  machineIdResetBtn: 'Reset Machine ID',
  machineIdCardDesc: 'Generate a fresh set of device IDs for Kiro IDE, or write back the backed-up original Machine ID.',
  machineIdBackupAt: 'Original backup: {time}',
  machineIdNoBackup: 'No backup yet, one is made automatically before the first reset',
  machineIdHint:
    "Kiro's device IDs are spread across four places: {storage}, the {machineid} file, {state} and the shared {deviceid} of Microsoft DeveloperTools. If only one is changed, the IDE reads the old value back from the others on startup, so all of them are changed together here. The shared deviceid is also used by tools such as VS Code, so their device ID changes too after a reset. The IDE writes in-memory values back to disk when it quits, so a running Kiro IDE is closed before writing.",
  machineIdKiroMissing: 'Kiro data folder not found. Please install Kiro IDE and launch it once first',
  machineIdValueEmpty: '(empty)',
  machineIdValueMissing: '(not found)',
  machineIdChanged: 'Differs from the original backup',
  machineIdRegistry: 'Registry',

  // ============ Kiro UA header version ============
  versionRecommended: '{version} (recommended)',
  versionIdeLabel: 'Kiro IDE version',
  versionSdkLabel: 'AWS SDK version',
  versionSelectSdk: 'Please select down to the AWS SDK version',
  versionChanged: 'Switched to KiroIDE {ide} / aws-sdk-js {sdk}. Takes effect for subsequent requests immediately',
  versionUaMachineId: 'Machine ID',
  versionResetDone: 'Default versions restored. Takes effect for subsequent requests immediately',
  versionCardDesc:
    'Customize the Kiro IDE and AWS SDK versions reported in the UA of outgoing requests, shared by the reverse proxy, health checks, usage, token refresh and gateway.',
  versionHint:
    "Pick an IDE version first, then the {pkg} version actually bundled in that version's official installer. This keeps the two paired, so you never end up with a combination that was never officially released. The server gates access by the UA version, and versions that are too old get a 403 for Builder ID / IdC accounts.",
  versionAlreadyDefault: 'Already using the default versions',
  versionResetDefault: 'Restore defaults',
  versionPlaceholder: 'Select IDE version / AWS SDK version',
  versionEdit: 'Change',
  versionEditAria: 'Change the Kiro UA header version',
  versionSaveAria: 'Save the Kiro UA header version',
  versionCancelAria: 'Cancel changing the Kiro UA header version',
  versionCurrent: 'In effect: {ua}',
  versionConfirmTitle: 'Confirm changing the Kiro UA header version',
  versionDowngrade: 'Downgrade',
  versionNotRecommended: 'Not recommended',
  versionUaAfterChange: 'UA after the change: {ua}',
  versionRiskTitle: 'Changing the Kiro UA header version may cause account requests to fail',
  versionRiskDesc:
    'This value goes into the headers of every request from the reverse proxy, account health checks, model lists, usage queries, token refresh and the API Key gateway, and applies to subsequent requests as soon as it is saved.',
  versionPoint403:
    'The server gates access by the UA version: if it is too old, Builder ID / IdC accounts are rejected with 403 "User is not authorized to make this call.".',
  versionPointDowngrade: 'This is a downgrade, which makes the 403 above more likely.',
  versionPointNotRecommended:
    'This IDE version bundles several SDKs, and the one you picked is not the recommended (highest) version.',
  versionPointRestore: 'If anything goes wrong, click "Restore defaults" anytime to go back to {version}.',
  versionAck: 'I understand the risks above and want to change it',
  versionConfirmChange: 'Confirm change',
  versionResetConfirmTitle: 'Confirm restoring the default versions',
  versionUaAfterReset: 'UA after restoring: {ua}',
  versionDefaultPair: 'The default pair {ide} / {sdk} is the combination actually bundled in the official installer.',
  versionDefaultPairUnlisted:
    'The default pair {ide} / {sdk} is the combination actually bundled in the official installer (it is not among the {count} versions in the dropdown, so the selector shows the raw value after restoring).',
  versionResetPointApply:
    'Once saved, it applies immediately to subsequent requests from the reverse proxy, health checks, usage, token refresh and gateway.',
  versionResetPointDiscard: 'Any unsaved edits in progress will be discarded.',
  versionConfirmReset: 'Confirm restore',

  // ============ Outbound domains ============
  outboundClearFailed: 'Failed to clear',
  outboundCleared: 'Outbound domain stats cleared',
  outboundDetailTitleHost: 'Outbound details · {host}',
  outboundDetailTitleAll: 'Outbound details · All domains',
  outboundSheetName: 'Outbound details',
  outboundColTime: 'Time',
  outboundColHost: 'Domain',
  outboundColUrl: 'Full URL',
  outboundExportFailed: 'Export failed',
  outboundExported: 'Details exported',
  outboundHostCount: '{count} domains',
  outboundCardDesc:
    'Records every domain this app has accessed, deduplicated by full hostname. Covers token refresh for accounts / keys, credit and usage queries, online sign-in, chat forwarding, and pages opened in the built-in browser (such as Stripe billing and the Kiro website console).',
  outboundHint:
    'Whenever this app sends a request or the built-in browser opens a page, the target domain is recorded here (second-, third- and fourth-level subdomains are each deduplicated separately). Only domains, URLs and times are recorded, not request content or query parameters. Stats are kept in memory and reset when the app restarts.',
  outboundDetail: 'Details',
  outboundSummary: '{hosts} domains, {requests} outbound requests in total',
  outboundHostTip: '{sample}\n(Click to view outbound details for this domain)',
  outboundEmpty:
    'No outbound records yet. They show up here once the app sends requests or the built-in browser opens pages.',
  outboundDetailCount: '{count} records (newest first)',
  outboundUrlTip: '{url}\n(Click to copy)',
  outboundUrlCopied: 'URL copied',
  outboundNoDetail: 'No detail records.',
  outboundDownload: 'Download details',

  // ============ Network check ============
  networkIpFailed: 'Failed to look up IP',
  networkTestFailed: 'Test failed',
  networkNoIpYet: 'No IP looked up yet',
  networkCardDesc: 'See the current exit IP and test connectivity and latency to popular sites.',
  networkHint:
    'This check uses your local network or configured proxy. Test the cloud relay separately in Settings. Latency includes DNS, TCP and TLS handshakes. Any HTTP response counts as reachable.',
  networkRetestAll: 'Retest all',
  networkIpSource: 'Source: {source}',
  networkNoIp: 'Exit IP not looked up yet',
  networkRetestSite: 'Click to retest {host}',
  networkUnreachable: 'Unreachable',

  // ============ Plan credits calculator ============
  creditsCurrencyUsd: 'USD',
  creditsCurrencyCny: 'CNY · Rate {rate}',
  creditsZoneLocal: 'Local time ({offset})',
  creditsBeforeEffective: 'These rules apply from 2026-11-01 00:00 UTC, so the time was moved to that point',
  creditsStatusCustom: 'Estimated for the selected time: UTC {time}',
  creditsStatusLive: 'Estimated from the local clock converted to UTC, updated every second',
  creditsStatusWithRate: '{status}; amounts converted at 1 USD = {rate} CNY',
  creditsColPlan: 'Plan',
  creditsColFullMonth: 'Full month',
  creditsColPrice: 'List price',
  creditsColPlanCredits: 'Plan credits',
  creditsColUpgradeFee: 'Upgrade cost this month',
  creditsColFee: 'Prorated fee',
  creditsColDiscount: 'First-subscription discount',
  creditsColDue: 'Estimated due',
  creditsColMonthCredits: 'Credits this month',
  creditsColTrial: 'Trial credits',
  creditsColTotal: 'Total',
  creditsColHourlyDrop: 'Decrease per hour',
  creditsColCredits: 'Credits',
  creditsColRenew: 'Next month renewal',
  creditsRuleProrate:
    "This month's cost and plan credits are both prorated by the seconds left in the UTC calendar month, and the first-upgrade discount is prorated at the same ratio based on the Pro monthly price of {price}. On the 1st of next month the plan renews at the full monthly price, and plan credits reset every month.",
  creditsRuleTrial:
    'The {trial} trial credits given with the first upgrade are counted separately, are valid for {months} months and are not prorated by the time left this month. Kiro uses plan credits first, then trial credits. Free has a fixed 50 credits and no paid upgrade offer.',
  creditsRuleHourly:
    '"Decrease per hour" is how much the plan credits and prorated fee you would get by upgrading this month drop every hour. Plan credits already received are deducted by actual usage until the next monthly reset. Your available balance is shown on the Kiro account page.',
  creditsRuleLegacy:
    'Accounts upgraded before November 1 keep their original $20 offer and unused credits under the old rules, and this estimate does not apply to them. Custom times can only be set after 2026-11-01 00:00 UTC.',
  creditsRuleEstimate:
    'Amounts and credits are floating-point estimates, with credits shown to 4 decimal places. Live mode uses the local clock, so results are off if the clock is wrong. Taxes, eligibility and the amounts actually credited are determined by Kiro.',
  creditsSourceBilling: 'Kiro billing docs',
  creditsSourceTrial: '500 trial credits announcement',
  creditsOverviewTitle: 'Kiro live pricing & credits',
  creditsOverviewDesc:
    "For individual accounts using social sign-in (GitHub / Google) or AWS Builder ID: a reference of this month's cost and credits for upgrading from Free to each plan (officially priced in USD).",
  creditsModeLive: 'Live',
  creditsModeCustom: 'Custom time',
  creditsPickedTime: 'Selected time (UTC)',
  creditsNowTime: 'Current time (UTC)',
  creditsMonthLeft: 'Left in UTC month',
  creditsLeftRatio: 'Time left ratio',
  creditsNextRenew: 'Next full-month renewal (UTC)',
  creditsTableTitleCustom: 'Cost and credits for upgrading at the selected time',
  creditsTableTitleLive: 'Cost and credits for upgrading now',
  creditsFirstUpgrade: 'First upgrade',
  creditsNotFirstUpgrade: 'Not first upgrade',
  creditsMenuUsd: 'US dollar (USD)',
  creditsMenuCny: 'Chinese yuan (CNY)',
  creditsNoteFirstTitle: 'First upgrade from Free',
  creditsNoteFirst: "{title}: this month's prorated Pro fee is waived, plus {trial} trial credits.",
  creditsNoteNotFirst: '{title}: full price prorated by the time left, with no discount or trial credits.',
  creditsFree: 'Free',
  creditsRulesTitle: 'Upgrade rules from November 1, 2026',
  creditsSources: 'Sources:',
  creditsSourceSep: ', ',
  creditsRateModalTitle: 'Set CNY exchange rate',
  creditsRateUsd: '1 USD =',
  creditsCny: 'CNY',
  creditsRateTip:
    'USD amounts in the table are converted to CNY at this rate, for estimates only. Kiro collects payments through Stripe, whose settlement rate is higher than the market USD rate, so {rate} is used by default. The actual charge follows the rate used by Stripe or your bank at the time.',
  creditsFillDefault: 'Use default',
  creditsLeftText: '{days}d {time}'
} satisfies Namespace<'tools'>

// English · accountIo：账号的导入 / 导出 / 字段选择 / Kiro 工具检测 / 批量生成 API Key
import type { Namespace } from '../types'

export default {
  // ============ Shared by both import dialogs ============
  kindFullBackup: 'Full backup',
  kindCredentialItems: 'Credential entries',
  noValidCredentials: 'No valid credentials found. Check the format',
  exportFailed: 'Export failed',
  failedExported: 'Exported {count} failed account(s)',
  failedFilename: 'kiro-failed-{stamp}-{count}.json',
  retryFailed: 'Retry failed entries',
  exportFailedJson: 'Export failed entries as JSON',
  rowWaiting: 'Waiting',
  rowImporting: 'Importing',
  rowImported: 'Imported',
  rowSkipped: 'Skipped',
  importFinished: 'Import complete',
  importEmpty: 'No matching entries',
  noEmail: 'No email provided',
  startImport: 'Start import',

  // ============ ImportAccountsFileModal ============
  importFileTitle: 'Import accounts from files',
  kindUnparsable: 'Unreadable',
  fileAlreadyAdded: '{name} is already in the list',
  fileEmpty: 'The file is empty',
  filesStillReading: 'Some files are still being read. Please wait',
  addFilesFirst: 'Add files to import first',
  fileCountTag: '{files} file(s) · {count} entries',
  dropTitle: 'Click to select, or drag files here',
  dropHint:
    'You can select multiple files at once; they are imported in list order. Supported formats: full backup JSON, compact JSON, card key TXT, CSV',
  fileMeta: '{kind} · {count} entries · {size}',
  reading: 'Reading…',
  skipTag: 'Skipped',
  fileCredentialHint:
    'Credential entries are verified online and their usage is fetched during import. Concurrency {concurrency} (adjustable in Settings)',
  startImportFiles: 'Start import ({count} file(s))',

  // ============ ImportAccountsTextModal ============
  importTextTitle: 'Import accounts from text',
  textPlaceholder:
    'Any of the following formats is supported:\n\n' +
    '1) Card key: Email----Password----RefreshToken----ClientId----ClientSecret----Sign-in method\n' +
    '2) Compact JSON array: [{ "email": "a@b.c", "refreshToken": "...", "provider": "BuilderId" }]\n' +
    '3) Full JSON exported by this app (with usage and subscription snapshots)\n' +
    '4) CSV (with header row) / TXT (Email,RefreshToken,Nickname,Sign-in method)',
  pasteFirst: 'Paste the content to import first',
  detectedAs: 'Detected: {kind}',
  itemCount: '{count} entries',
  textCredentialHint:
    '· Entries are verified online and their usage is fetched during import. Concurrency {concurrency} (adjustable in Settings)',

  // ============ ExportAccountsModal ============
  exportTitle: 'Export accounts',
  scopeSelected: '{count} selected',
  scopeAll: 'All {count}',
  noFieldsChecked: 'No fields selected',
  formatJsonDesc: 'Complete data that can be imported again. Fully compatible with Kiro Manager Lite.',
  formatOidc: 'Compact JSON (most compatible)',
  formatOidcDesc: 'Works with most popular Kiro account managers. Can also be pasted into bulk add.',
  formatKami: 'Card key',
  formatCsvDesc: '{fields}, Excel compatible',
  formatClipboard: 'Clipboard',
  checkAtLeastOneField: 'Select at least one field to export',
  noAccountsToExport: 'No accounts to export',
  copiedAccounts: 'Copied {count} account(s) to the clipboard',
  exportedAccounts: 'Exported {count} account(s)',
  zipExported: 'Exported {count} account(s) as an archive',
  splitExported: 'Exported {count} account(s) as separate files',
  zipDoneWithFiles: '{text} ({count} file(s))',
  includeCredentials: 'Include credentials',
  includeCredentialsHint: 'Includes sensitive data such as tokens; needed for a full import',
  fixedCredentialsWarning:
    'This format always includes credentials such as tokens. Keep the exported file safe and do not upload it anywhere public.',
  copyToClipboard: 'Copy to clipboard',
  copyToClipboardCount: 'Copy to clipboard ({count})',
  exportCount: 'Export ({count})',
  exportAsZip: 'Export as archive',
  splitExport: 'Export one file per account',

  // ============ ExportFieldPicker ============
  fieldsTitle: 'Export fields',
  fieldsHint: '{count} selected · Click to toggle, long-press and drag to reorder',
  restoreDefault: 'Restore defaults',
  fieldViewOnlyTip: 'For viewing only; ignored on import',
  fieldViewOnly: 'View only',

  // ============ KiroToolsCheckModal / utils/kiroToolsCheck ============
  shellTerminal: 'Terminal',
  cliWinNote:
    'The curl … | bash command on the Kiro website homepage is for macOS / Linux. On Windows, use the command above.',
  crewWinNote: 'Download the Kiro Crew installer for Windows from the downloads page on the Kiro website and install it.',
  detectFailed: 'Failed to check the kiro-cli installation',
  titleLoginAll: 'Sign in to all (Kiro IDE + Kiro CLI)',
  titleLoginCli: 'Sign in to Kiro CLI (incl. KiroCrew)',
  cliLoginFailed: 'Failed to sign in to Kiro CLI',
  initNote:
    'Follow the prompts and sign in to any account in the browser. Then come back, click "Check again", and write the account you want to use.',
  guideInstallCli: 'Install kiro-cli',
  guideInstallCliAfter: 'Once installed, come back and click "Check again".',
  guideInitCli: 'Initialize kiro-cli',
  guideInstallCrew: 'Install Kiro Crew (optional)',
  commandCopied: 'Command copied',
  openDirFailed: 'Failed to open the folder',
  loggingInAll: 'Signing in to Kiro IDE and writing kiro-cli credentials…',
  loggingInCli: 'Refreshing the token and writing kiro-cli credentials…',
  detecting: 'Checking whether kiro-cli and Kiro Crew are installed on this computer…',
  detectFailedTitle: 'Installation check failed',
  skipDetectContinue: 'Skip the check and sign in',
  tipCliMissing:
    'Signing in to Kiro CLI requires kiro-cli to be installed on this computer. KiroCrew also signs in through kiro-cli.',
  tipNeedsInit:
    'kiro-cli is installed but has never been run, so it has no credential store on this computer yet. Sign in once as described below to initialize it.',
  tipReady:
    'kiro-cli is installed, so you can sign in now. Kiro Crew is optional; once installed, it uses the same signed-in account automatically.',
  statusNotInstalled: 'Not installed',
  statusNotInitialized: 'Not initialized',
  statusInstalled: 'Installed',
  cliRequired: 'kiro-cli (required)',
  crewOptional: 'Kiro Crew (optional)',
  runIn: 'Run in {shell}:',
  copyCommand: 'Copy command',
  openWebsite: 'Open Kiro website',
  recheckInstalled: 'Installed, check again',
  recheckInitialized: 'Initialized, check again',
  continueLoginAll: 'Continue signing in to all',
  continueLoginCli: 'Continue signing in to Kiro CLI',

  // ============ BatchCreateApiKeyModal ============
  batchApiKeyTitle: 'Bulk create API Keys',
  batchApiKeyAlert:
    'Creates one API Key for each account in list order; a failure on one account does not affect the rest. The full key is shown only once, so copy it or add it to API Keys after it is created.',
  apiKeyNamePlaceholder: 'Key name (leave empty to generate a random name for each)',
  apiKeyCreateFailed: 'Creation failed',
  apiKeyCopied: 'API Key copied',
  apiKeysCopied: 'Copied {count} API Key(s)',
  unsavedCloseTitle: 'The created API Keys have not been saved. Close anyway?',
  unsavedCloseContent:
    'Full API Keys cannot be retrieved again after closing. You can copy them all first, or add them to API Keys.',
  closeAnyway: 'Close anyway',
  totalAccounts: '{count} account(s)',
  statOk: 'Succeeded {count}',
  statFail: 'Failed {count}',
  statPending: 'Not created {count}',
  generatingProgress: 'Creating {current}/{total}',
  rowPending: 'Waiting',
  rowRunning: 'Creating',
  rowDone: 'Created',
  copyApiKey: 'Copy API Key',
  copyAllCount: 'Copy all ({count})',
  addToApiKeys: 'Add to API Keys',
  aborting: 'Stopping',
  abort: 'Stop',
  retryFailedItems: 'Retry failed',
  startGenerate: 'Start creating'
} satisfies Namespace<'accountIo'>

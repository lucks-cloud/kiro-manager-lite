// English · service：账号与 API Key 服务、IPC 处理、表格导出、机器码、数据备份、网络检测
import type { MainNamespace } from '../types'
export default {
  // ============ Common ============
  listSeparator: ', ',
  errorSeparator: '; ',
  unknownError: 'Unknown error',

  // ============ API Keys & gateway (keyService.ts) ============
  regionInvalid: 'Invalid region format. Only lowercase letters, digits and hyphens are allowed',
  regionRequired: 'Region cannot be empty',
  apiKeyPrefixInvalid: 'API Key must start with ksk_',
  apiKeyFormatInvalid: 'Invalid API Key format',
  portInvalid: '{name} port must be an integer between 1024 and 65535',
  portsMustDiffer: 'KRS and CPS ports must be different',
  endpointRepaired: 'Kiro IDE endpoints were changed and have been restored to the local gateway automatically',
  apiKeyExists: 'This API Key already exists',
  apiKeyNotFound: 'API Key not found',
  groupNotFound: 'Group not found',
  activeKeyCannotTrash:
    'The key in use by the takeover cannot be moved to Trash. Select another key or disable the takeover first',
  activeKeyRegionChanged:
    'Current key region changed to {region}. It applies to gateway requests right away; please sync the quota again',
  keyRegionChanged: "Region changed to {region}. Please sync this key's quota again",
  activeKeyCannotDelete: 'This key is selected for the takeover. Select another key or disable the takeover first',
  gatewayNotEnabled: 'The API Key gateway is off. Enable the gateway before switching',
  activeKeyUpdated: 'Takeover key updated. The next gateway request will use the new key',
  apiKeyReplaced: 'The API Key has been deleted or replaced',
  forcedPortsStillBusy:
    'Forcibly took over the Kiro IDE endpoints, but port(s) {ports} are still in use. Close the programs using them manually',
  forcedStoppedGateways: 'Stopped other local gateways (port(s) {ports}) and forcibly took over the Kiro IDE endpoints',
  forcedNoOtherGateway: 'Forcibly took over the Kiro IDE endpoints. No other local gateway process is running',
  addKeyBeforeEnable: 'Add an API Key before enabling the gateway',
  selectKeyBeforeEnable: 'Select an API Key before enabling the gateway',
  kiroIdeNotInstalled: 'Kiro IDE user data folder not found. Install Kiro IDE and launch it once first',
  selectedKeyReplaced: 'The selected API Key has been deleted or replaced. Please select again',
  takeoverEnabled: 'API Key takeover enabled. Restart Kiro IDE for the endpoints to take effect',
  forcedNoteWithEnabled: '{note}. {opened}',
  takeoverDisabled:
    'API Key takeover disabled and the current key cleared. Restart Kiro IDE to restore the official service',
  disableBeforePortChange: 'Disable the takeover before changing ports',
  gatewayConfigSaved: 'Gateway configuration saved',
  takeoverRestoreFailed: 'Failed to restore the previous API Key takeover: {error}',

  // ============ Accounts: verify, refresh, switch, write to Kiro CLI (accountService.ts) ============
  refreshTokenMissing: 'Refresh Token is missing',
  idcClientRequired: 'IdC accounts require both Client ID and Client Secret',
  oidcCredentialsMissing: 'OIDC refresh credentials are missing (clientId / clientSecret)',
  accountNoCredentials: 'The account has no credentials',
  tokenRefreshFailed: 'Token refresh failed',
  tokenRefreshFailedWithReason: 'Token refresh failed: {error}',
  tokenExpiredRefreshFailed: 'Token expired and refresh failed: {error}',
  syncSkipNotActive: 'This account is not the active Kiro IDE account; disk sync skipped',
  syncSkipNoToken: 'kiro-auth-token.json not found locally (IDE not signed in); disk sync skipped',
  syncFailed: 'Disk sync failed: {error}',
  switchRefreshFailed:
    'Token refresh failed. Switching was aborted so that Kiro IDE is not forcibly signed out. Reason: {error}',
  enterpriseArnFound: 'Got the real profileArn of the Enterprise account: {arn}',
  usageNoResult: 'The usage API returned no recognizable result',
  arnCandidateFailed: 'profileArn {arn} failed verification; trying the next candidate',
  arnDefaultWritten: 'Verification did not pass; wrote profileArn by the default rule: {arn}',
  arnOmitted: '(none)',
  staleRegistrationsPruned: 'Removed {count} stale client registration file(s)',
  cliClientRequired: 'IdC / BuilderId accounts require clientId and clientSecret to be written to kiro-cli',
  cliRefreshFailed:
    'Token refresh failed. Writing was aborted so that kiro-cli does not store revoked credentials. Reason: {error}',

  // ============ Machine ID (kiroMachineId.ts) ============
  sharedDeviceIdLabel: 'Shared deviceid',
  machineIdFileLabel: 'machineid file',
  machineIdWriteFailed: 'Failed to write {label}: {error}',
  storageJsonInvalid: 'storage.json is not valid JSON. Writing stopped; check the file first',
  sqliteUnsupported: 'This runtime does not support SQLite, so state.vscdb cannot be processed',
  registryWriteFailed: 'Failed to write to the registry',
  closeIdeFailed: 'Could not close Kiro IDE. Quit it manually and try again',
  kiroDataDirMissing: 'Kiro data folder not found. Install Kiro IDE and launch it once first',
  noMachineIdBackup: 'No backup yet, nothing to restore',

  // ============ Network check (networkCheck.ts) ============
  ipResponseUnrecognized: '{source} returned an unrecognized response',
  ipQueryFailed: 'IP lookup failed: {errors}',
  unknownSiteTarget: 'Unknown test target',
  siteTimeout: 'Connection timed out ({seconds}s)',

  // ============ Data import (dataBackup.ts) ============
  backupUnreadable: 'Cannot read this file: it is not valid JSON or the file is corrupted',
  backupNotOurs: 'This file is not a data file exported by Kiro Manager Lite',

  // ============ IPC: dialogs & errors (ipc.ts) ============
  userCancelled: 'Cancelled by user',
  noLocalKiroLogin: 'No local Kiro sign-in found',
  cliRevealOutOfScope: 'Only files in the kiro-cli data folder can be shown',
  ssoRevealOutOfScope: 'Only credential files in the Kiro SSO cache folder can be shown',
  machineIdInRegistry: 'This item is stored in the registry and has no file',
  unknownConfigFile: 'Unknown configuration file',
  httpOnly: 'Only http/https links are supported',
  nothingToZip: 'Nothing to pack',
  importJsonOnly: 'Only .json data files can be imported',
  pickImportFirst: 'Select a backup file to import first',
  exportLogTitle: 'Export logs',
  exportAccountsTitle: 'Export account data',
  exportZipTitle: 'Export archive',
  exportSheetTitle: 'Export spreadsheet',
  exportDataTitle: 'Export data',
  importDataTitle: 'Import data',
  filterLog: 'Log',
  filterText: 'Text',
  filterExcel: 'Excel workbook',
  filterZip: 'ZIP archive',
  filterAllFiles: 'All files',
  filterAppData: 'Kiro Manager Lite data',
  dataProcessed: 'Data processed',
  devRelaunchUnsupported:
    'Cannot restart automatically in development mode (the dev server exits with the app). Run npm run dev again.'
} satisfies MainNamespace<'service'>

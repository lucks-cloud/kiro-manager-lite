// English · keys：API Key 管理页 views/KeysView.vue 与 stores/keys.ts
import type { Namespace } from '../types'

export default {
  // ============ stores/keys.ts ============
  trashFailed: 'Failed to move to Trash',
  restoreFailed: 'Failed to restore from Trash',
  addFailed: 'Failed to add',
  importFailed: 'Import failed',
  saveFailed: 'Failed to save',
  setRegionFailed: 'Failed to change region',
  deleteFailed: 'Failed to delete',
  setNoteFailed: 'Failed to set note',
  saveGroupsFailed: 'Failed to save groups',
  setGroupFailed: 'Failed to set group',
  switchFailed: 'Failed to switch',
  listModelsFailed: 'Failed to fetch model list',
  syncFailed: 'Sync failed',
  usageSyncBusy: 'API Key usage is syncing, please wait',
  inspectConflictFailed: 'Failed to check takeover status',
  operationFailed: 'Operation failed',
  saveConfigFailed: 'Failed to save configuration',
  detectFailed: 'Detection failed',

  // ============ Gateway card ============
  takeoverTitle: 'API Key takeover',
  statusRunning: 'Running',
  statusStarting: 'Starting',
  statusOff: 'Off',
  endpointsHijackedTip:
    'Kiro IDE reverted the endpoints in settings.json, and the app has rewritten them back to the local gateway. If this notice persists, check that the file is writable.',
  endpointsHijacked: 'Endpoints reverted, restored automatically',
  currentKey: 'Current: {name}',
  noKeySelected: 'No key selected',
  gatewayHint:
    'The API Key does not replace the IDE sign-in account; when enabled, only the AI request quota switches to the current key. Default ports are KRS 19830 / CPS 19831.',
  enableGateway: 'Enable gateway',
  disableGateway: 'Disable gateway',
  configLocked: 'Disable the takeover to change this',
  gatewayPorts: 'Local gateway ports',
  autoRetry: 'Auto-resume on gateway errors',
  autoRetryOn: 'Auto-resume on gateway errors (on)',
  autoRetryOff: 'Auto-resume on gateway errors (off)',

  // ============ Unsupported Kiro version ============
  unsupportedTitle: 'This Kiro version does not support the local gateway',
  unsupportedDetected: 'Detected Kiro {version}, which does not support the local gateway.',
  unsupportedUpgrade: 'Upgrade Kiro to 0.12.xxx or later to use it.',
  unsupportedDesc:
    'Detected Kiro {version}, which does not support the local gateway. Upgrade Kiro to 0.12.xxx or later to use it.',
  unknownVersion: '(unknown version)',
  goDownload: 'Download the new version →',
  goDownloadOfficial: 'Download the latest version from the Kiro website →',
  gotIt: 'Got it',

  // ============ Search scope ============
  scopeAll: 'Smart search',
  scopeAllPlaceholder: 'Search API Key / email / note',
  scopeKeyPlaceholder: 'Search API Key only',
  scopeEmailPlaceholder: 'Search email only',
  scopeNotePlaceholder: 'Search note only',

  // ============ Toolbar & stats bar ============
  batchQuery: 'Bulk lookup',
  addApiKey: 'Add API Key',
  totalCount: '{count} API Key(s)',
  normalCount: 'Normal {count}',
  errorCount: 'Error {count}',
  filteringCount: '{count} filter(s) active',
  filterTitle: 'Filters',
  filter: 'Filter',
  group: 'Groups',
  refreshingCount: 'Refreshing usage/credits for {count} API Key(s)...',
  refreshing: 'Refreshing usage/credits...',
  refreshUsage: 'Refresh usage/credits{suffix}',
  restoreCount: 'Restore from Trash ({count})',
  batchActions: 'Bulk actions ({count})',
  batchTest: 'Bulk health check',
  batchModels: 'Bulk fetch models',
  batchNote: 'Bulk set note',
  batchGroup: 'Bulk set group',
  removePermanentCount: 'Delete permanently ({count})',
  removeCount: 'Delete ({count})',
  selectedCount: '{count} selected',

  // ============ Empty states ============
  trashNoMatch: 'No matching keys in Trash',
  trashEmpty: 'Trash is empty',
  backToList: 'Back to API Keys',
  noMatch: 'No matching keys',
  noKeys: 'No API Keys yet. Add one first',

  // ============ Trash, notes, delete ============
  movedToTrash: 'Moved {count} API Key(s) to Trash',
  movedOutOfTrash: 'Restored {count} API Key(s) from Trash',
  batchNoteSet: 'Set note for {count} key(s)',
  batchNoteCleared: 'Cleared note for {count} key(s)',
  noteSaved: 'Note saved',
  editNoteTitle: 'Edit note',
  notePlaceholder: 'Leave empty for no note',
  batchNotePlaceholder: 'e.g. Local gateway / Watching / Some channel',
  deleted: 'Deleted',
  deletePermanentTitle: 'Permanently delete API Key',
  deleteTitle: 'Delete API Key',
  deletePermanentContent: 'Permanently delete {name}? This cannot be undone.',
  deleteContent: 'Delete {name}? This cannot be undone. You can also move it to Trash first.',
  selectKeyFirst: 'Select API Keys first',
  deletedCount: 'Deleted {count}{failed}',
  deletedFailedSuffix: ', {count} failed',
  deleteManyPermanentTitle: 'Permanently delete {count} API Key(s)',
  deleteManyTitle: 'Delete {count} API Key(s)',
  deleteManyPermanentContent: 'This cannot be undone.',
  deleteManyContent:
    'This cannot be undone. The current key in use by the takeover is protected and will not be deleted. You can also move them to Trash first.',
  fullKeyCopied: 'Full API Key copied',
  addKeyFirst: 'Add an API Key first',

  // ============ Context menu ============
  menuSetNote: 'Set note',
  menuSetGroup: 'Set group',
  menuListModels: 'View available models',
  menuTrash: 'Move to Trash',
  menuRemove: 'Delete this API Key',
  menuRestore: 'Restore from Trash',
  menuRemovePermanent: 'Delete permanently',
  menuRemoveSelectedPermanent: 'Permanently delete selected API Keys ({count})',
  menuRemoveSelected: 'Delete selected API Keys ({count})',
  menuWithCount: '{label} ({count})',
  listModelsQueryFailed: 'Failed to query available models',

  // ============ Gateway toggle & key switch ============
  keyWithNote: '{note} ({key})',
  enableGatewayFailed: 'Failed to enable gateway: {error}',
  gatewayNotEnabledTitle: 'API Key gateway is off',
  enableGatewayTitle: 'Enable API Key gateway',
  disableGatewayTitle: 'Disable API Key gateway',
  confirmSelectContent:
    "The gateway must be enabled before switching to {name}. Enabling it points Kiro IDE's AI request endpoints to the local gateway.",
  confirmEnableContent:
    "Enabling it points Kiro IDE's AI request endpoints to the local gateway and uses the first API Key at the top of the list: {name}",
  confirmDisableContent:
    "Disabling it stops taking over Kiro IDE's AI requests and restores the official endpoints.",
  enableAndUseKey: 'Enable gateway and use this API Key',

  // ============ Restart prompt ============
  takeoverEnabledTitle: 'API Key takeover enabled',
  takeoverDisabledTitle: 'API Key takeover disabled',
  keySwitchedTitle: 'Current API Key switched',
  switchedTo: 'Switched to {name}. Subsequent gateway requests will use this key immediately.',
  newApiKey: 'the new API Key',
  gatewayDisabledNeedRestart:
    'API Key gateway disabled. Kiro IDE must be restarted to reload the restored official endpoints.',
  gatewayDisabledRestored: "API Key gateway disabled. Kiro IDE's official endpoints have been restored.",
  gatewayEnabledWithKey: 'Gateway enabled with {name} as the current API Key.',
  gatewayEnabled: 'API Key gateway enabled.',
  enabledNeedRestart: '{text} Kiro IDE must be restarted to load the local gateway endpoints.',
  enabledMayRestart: '{text} If the current IDE session does not reconnect, restart it to continue.',
  restartLeadKey: 'The credential switch is complete.',
  restartLeadDisabled: "Kiro IDE's AI request endpoints have been restored to the official service.",
  restartLeadEnabled: "Kiro IDE's AI request endpoints now point to the local API Key gateway.",
  restartTipKey:
    'The gateway reads the current key in real time; restarting makes the current IDE session reconnect.',
  restartTipGateway:
    'A running Kiro IDE may still cache the old endpoints. Restart now to make sure the configuration takes full effect.',
  restartLater: 'Restart manually later',
  restartNow: 'Restart Kiro IDE now',
  restartIdeFailed: 'Failed to restart Kiro IDE',

  // ============ Conflict with another local gateway ============
  conflictTitle: 'Kiro IDE is taken over by another local gateway',
  conflictLead:
    "Kiro IDE's AI request endpoints currently point to the local addresses below, which means another gateway or similar tool is taking over:",
  conflictWarning:
    "Forcing the takeover ends the local processes using these ports and rewrites the endpoints to this app's gateway.",
  conflictWarningDesc:
    "The other tool's takeover stops working immediately. If it runs as a Kiro IDE extension, the extension process is ended too, so restart the IDE afterwards.",
  conflictPorts: 'Conflicting ports: {ports}',
  listSeparator: ', ',
  unrecognized: 'Unrecognized',
  appGatewayPorts: "This app's gateway ports: KRS {krs} / CPS {cps}",
  forceTakeover: 'Force close and take over',
  forceTakeoverFailed: 'Force takeover failed: {error}',
  forceTakeoverDone: "Forcibly took over Kiro IDE's AI request endpoints",

  // ============ Usage refresh ============
  syncDone: 'Subscription and quota synced',
  skipInvalidCount: '{count} API Key(s) with invalid credentials',
  skipExhaustedCount: '{count} API Key(s) out of quota',
  clauseSeparator: ', ',
  allSkipped: 'All skipped: {reasons}',
  nothingToRefresh: 'No API Keys to refresh',
  refreshSkippedSuffix: ', {count} skipped',
  refreshDone: 'Usage refresh complete: {success} succeeded, {failed} failed{skipped}',
  refreshAborted: 'Usage refresh stopped: {success} succeeded, {failed} failed{skipped}',

  // ============ Dialogs: region, bulk lookup, gateway config ============
  regionTitle: 'Change region',
  region: 'Region',
  regionChangeWarning:
    "Changing the region clears this key's cached subscription, quota and credit history; it must be synced again.",
  regionRequired: 'Select or enter a region',
  regionChanged: 'Region changed to {region}, quota re-synced',
  batchQueryFields: 'API Key, email, note',
  batchQueryPlaceholder: 'ksk_xxxxxxxx\na@gmail.com\nkeyword in note',
  configTitle: 'Gateway configuration',
  krsPort: 'KRS port (generation plane)',
  cpsPort: 'CPS port (control plane)',
  portHint:
    'Keeping the default ports is recommended. Ports must be integers from 1024–65535, and KRS and CPS must differ.',
  configSaved: 'Gateway configuration saved'
} satisfies Namespace<'keys'>

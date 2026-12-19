// English · proxy：本地反代：proxyServer / proxyUpstream / proxyClients / proxyClientInstall / proxyKeys / proxyConvert 等
import type { MainNamespace } from '../types'
export default {
  // ---- proxyServer.ts ----
  requestBodyTooLarge: 'Request body is too large',
  noAvailableAccount: 'No available accounts',
  modelUnspecified: '(not specified)',
  apiKeyInvalid: 'Invalid API Key',
  missingQueryParam: 'Missing query parameter {name}',
  missingField: 'Missing {name}',
  onlyPost: 'Only POST is accepted',
  onlyGet: 'Only GET is accepted',
  bodyNotJson: 'Request body is not JSON',
  bodyInvalidJson: 'Request body is not valid JSON',
  kiroWebSearchFailed: 'Kiro web search failed: {error}',
  adminApiKeyRequired: 'The admin API requires a valid API Key',
  unsupportedAdminRoute: 'Unsupported admin endpoint: {path}',
  unsupportedPath: 'Unsupported path: {path}',
  fieldEmpty: '{field} must not be empty',
  proxyNotRunning: "The local proxy isn't running. Turn on the switch above first",
  invalidPath: 'Invalid path',
  requestTimeout: 'Request timed out ({seconds}s)',
  portInUse: 'Port {port} is already in use. Try another port',

  // ---- proxyUpstream.ts ----
  poolPickAccountGroup: 'Select an account group under "Specific groups" first',
  poolPickKeyGroup: 'Select an API Key group under "Specific groups" first',
  poolPickAccounts: 'Select accounts under "Specific accounts" first',
  poolPickKeys: 'Select API Keys under "Specific API Keys" first',
  poolGroupNoAccount: 'The selected groups have no available accounts',
  poolGroupNoKey: 'The selected groups have no available API Keys',
  poolSelectedAccountMissing: "The specified accounts don't exist or have been deleted",
  poolSelectedKeyMissing: "The specified API Keys don't exist or have been deleted",
  poolNoAccount: 'No available accounts. Add an account first',
  poolNoKey: 'No available API Keys. Add an API Key first',
  modelListEmpty: 'The upstream returned an empty model list',
  fetchModelsFailed: 'Failed to fetch the model list: {error}',
  noAvailableEndpoint: 'No available endpoints',
  clientDisconnected: 'Client disconnected',
  noResponseBody: 'no response body',
  upstreamEmptyResponse:
    'The upstream returned an empty response. The account may not have access to this model, or its quota is used up',
  refreshCredentialsFailed: 'Failed to refresh credentials: {error}',
  retryRefreshFailed: '{email}: failed to refresh credentials, switching to the next account',
  retryNextMember: '{email}: {reason}, switching to the next account',
  retryRound: '{email}: {reason}, retry {round}/{total}',
  retryExhausted: '{email}: still failing after {count} retries, switching to the next account',

  // ---- proxyKeys.ts ----
  defaultKeyName: 'Default',
  demotedKeyName: 'Previous default Key',
  defaultKeyCannotDisable: "The Key in use can't be disabled. Switch to another Key first",
  keyNotFound: "This Key doesn't exist. It may have been deleted",
  defaultKeyCannotDelete: "The default Key can't be deleted, but you can regenerate it",
  disabledKeyCannotBeDefault: "A disabled Key can't be set as default. Enable it first",
  apiKeyNotConfigured:
    'The local proxy requires an API Key, but none is set. Generate one on the "Local proxy" page',
  keyDisabled: 'API Key "{name}" is disabled',
  keyQuotaExhausted: 'API Key "{name}" has used up its quota ({used} / {limit})',

  // ---- localPorts.ts ----
  portNotOccupied: 'Port {port} is not used by any other process',
  portReleased: 'Port {port} released (previous process PID {pids})',
  portStillOccupied: 'Port {port} is still used by PID {pids}. You may need to close that program manually',
  listSeparator: ', ',

  // ---- proxyLogStore.ts ----
  requestUnfinishedOnExit: 'The request was still in progress when the app quit',

  // ---- proxyClientInstall.ts ----
  installLabelCommand: 'the {binary} command',
  pickExecutableTitle: 'Select the {binary} executable',
  executableFilter: 'Executables',
  pickAppTitle: 'Select {name}',
  appFilter: 'Applications',
  pickInstallDirTitle: 'Select the folder where {exe} is installed',
  pickedPathMissing: "The selected location doesn't exist",
  binaryNotFoundInPicked: 'No {binary} executable found at the selected location',
  pickAppBundle: 'Select a .app application',
  wrongAppPicked: 'The selection is not {name} (bundle id is {id})',
  exeNotFoundInDir: '{exe} not found in the selected folder',

  // ---- proxyClients.ts ----
  appNotFound: "Couldn't find {name}",
  invalidJsonFile: '{file} is not valid JSON. Check it manually first',
  restartUnsupported:
    'Restarting for you is only supported on macOS and Windows. Quit {name} manually and open it again',
  restartUnsupportedDeepseek:
    'Restarting for you is only supported on macOS and Windows. Quit DeepSeek Harness manually and open it again',
  restartUnsupportedClaude:
    'Restarting for you is only supported on macOS and Windows. Fully quit Claude manually and open it again',
  restartUnsupportedCursor:
    'Restarting for you is only supported on macOS and Windows. Fully quit Cursor manually and open it again',
  quitFailed: "{name} didn't quit automatically. Quit it manually and open it again",
  quitFailedTray:
    "{name} didn't quit automatically. Fully quit it manually (including the tray icon) and open it again",
  quitFailedUnsaved:
    "{name} didn't quit automatically (unsaved files may be waiting for your confirmation). Quit it manually and open it again",
  launchFailed: "Couldn't start {name}: {error}",
  workbuddyInvalidJson:
    "{file} is not standard JSON. Writing was stopped so your custom models aren't overwritten. Check this file first",
  workbuddyUnknownFormat: '{file} has an unrecognized format (expected an array or { models: [...] })',
  vscodeInvalidJson:
    "{file} is not standard JSON (comments or trailing commas may have been added by hand). Writing was stopped so your settings aren't overwritten. Check this file first",
  vscodeNotArray: '{file} should be an array',
  cursorInstalling: 'Installing the bundled Cursor++ offline…',
  cursorInstallFailed: 'Could not install Cursor++ offline. Check the Cursor installation path and write permissions.',
  cursorApplyDone: 'Saved the Cursor++ provider.',
  cursorRestoreDone: 'Restored the Cursor++ connection settings.',
  codexAppQuitFailed:
    "The Codex desktop app didn't quit automatically. Fully quit it manually (Cmd+Q) and try again",
  codexAppNotFound: "Couldn't find ChatGPT.app (Codex desktop app). Make sure it's installed in Applications",
  codexAppLaunchUnsupported:
    'Launching for you is only supported on macOS. Fully quit the Codex desktop app manually and open it again',
  systemProxyLoopback:
    "The system proxy ({host}:{port}) forwards local requests to a remote server, so clients can't reach the proxy. In your proxy tool's rules, set 127.0.0.1/8 to DIRECT and try again.",
  runInTerminalManually: 'Run this in a terminal manually: {command}',
  launchNotSupported: "This client can't be launched for you",
  installHintCli: "Couldn't find the {binary} command. To install, run: {command}",
  installHintApp: "Couldn't find {name}. Click the link above to install it.",
  installHintClaudeApp: "Couldn't find the Claude desktop app. Click the link above to install it.",
  installHintCodexApp: "Couldn't find the Codex desktop app (ChatGPT). Click the link above to install it.",
  installHintDeepseek:
    "Couldn't find dsh. To install, run npm i -g @deepseek-ai/dsh, or run npx @deepseek-ai/dsh web once first.",
  installHintDeepseekApp: "Couldn't find the DeepSeek Harness desktop app. Click the link above to install it.",
  deepseekAppNotLaunched: 'Open the DeepSeek Harness desktop app once first so it creates its profile folder',
  installNotDetected: 'No installation of {target} was detected',
  apiKeyRequiredForApply: 'Set an API Key for the proxy before writing client configs',
  noBackup: 'There is no backup to restore',
  clientBackupMoved: 'The client configuration path has changed. The original file and backup are unchanged. Switch back to the original configuration folder and try again.',
  codexGlobalProvider:
    'config.toml sets the global model_provider = "{provider}". Without --profile, codex uses it instead of this proxy.'
} satisfies MainNamespace<'proxy'>

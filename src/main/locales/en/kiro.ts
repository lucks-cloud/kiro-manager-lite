// English · kiro：Kiro 相关能力：权限、对话、CLI 登录、进程控制、联网搜索、API Key、订阅、模型能力、网关统计等
import type { MainNamespace } from '../types'
export default {
  // Common
  listSeparator: ', ',
  errorSeparator: '; ',
  unknownError: 'Unknown error',
  cancelled: 'Canceled',
  noResponseBody: 'no response body',

  // Auto-approve commands: settings.json & permissions.yaml (kiroPermissions.ts)
  permissionsTrustedLabel: 'Kiro IDE setting: kiroAgent.trustedCommands',
  permissionsDenylistNote: 'The command denylist still has {count} item(s), and it takes precedence over allow rules',
  permissionsIdeNotFound: 'Kiro IDE user data folder not found. Skipped this item',
  permissionsSettingsVerifyFailed: 'Kiro settings failed verification after writing: {file}',
  permissionsJsonActive:
    'permissions.json is currently in effect. Once a YAML file is created it takes precedence, so move your rules to permissions.yaml manually first',
  permissionsYamlNoRules:
    'permissions.yaml has no top-level rules key and its format is not recognized. Automatic changes were skipped',
  permissionsYamlLabel: 'Kiro Agent permission rules: permissions.yaml',
  permissionsYamlDenyNote: 'The same config has deny rules for {caps}, which take precedence over allow rules',
  permissionsDenylistReason: 'kiroAgent.commandDenylist has {count} deny rule(s) ({items})',
  permissionsYamlDenyReason: 'permissions.yaml has deny rules for {caps}',
  permissionsNothingWritable: 'No Kiro configuration to write',
  permissionsWriteSettingsFailed: 'Failed to write Kiro settings: {error}',
  permissionsWriteYamlFailed: 'Failed to write permissions.yaml: {error}',
  permissionsWriteNothing: "Couldn't write any Kiro configuration",

  // Chat test & model list (kiroChat.ts)
  chatAllArnRejected: 'All profileArn candidates were rejected',
  rawBodyTruncated: '{body}… (truncated)',
  chatThinkingOnly: 'Only {count} characters of thinking were returned, with no answer text',
  chatEmptyResponse: 'Kiro returned no text, reasoning, or tool calls',
  chatInvalidStream: 'The upstream event stream was incomplete or malformed',
  chatModelRestricted: 'Kiro has temporarily restricted this account’s access to this model due to too many content refusals. Try again later.',
  chatContentFiltered: 'Kiro blocked this request under its content policy. Check your input and conversation history.',
  chatTestFailed: 'Chat test failed',
  chatApiKeyInvalid: 'Invalid API Key format',

  // Open / close / restart Kiro IDE (kiroProcess.ts)
  ideBroughtToFront: 'Kiro IDE brought to the front',
  ideStarted: 'Kiro IDE started',
  crewStarted: 'Kiro Crew started',
  ideExecutableNotFound: "Couldn't find the Kiro IDE executable. Open it manually",
  ideNotRunning: 'Kiro IDE is not running',
  ideClosed: 'Kiro IDE closed',
  ideCloseFailed: "Couldn't close Kiro IDE. Quit it manually",
  ideQuitFailed:
    "Couldn't quit Kiro IDE. Close it manually and open it again. The credentials have already been written to disk",
  ideClosedButNotFound: "Kiro IDE was closed, but its executable couldn't be found. Open it manually",
  ideRestarted: 'Kiro IDE restarted',
  crewRestarted: 'Kiro Crew restarted',
  crewStartFailed: 'Could not start Kiro Crew. Check the desktop installation and open it manually.',

  // Write Kiro CLI credentials (kiroCliAuth.ts)
  cliDbNotFound: 'kiro-cli database not found. Install kiro-cli and run it or sign in at least once first',
  cliKeychainWriteFailed: 'Failed to write keychain item {service}: {error}',
  cliBinaryNotFound: 'kiro-cli executable not found. Verification skipped',
  cliWhoamiFailed: 'whoami failed',
  cliSocialProviderUnsupported: 'Social sign-in only supports Github / Google, got: {provider}',
  cliClientRequired: 'IdC / BuilderId accounts require clientId and clientSecret to be written to kiro-cli',
  cliNoKeychain: "This platform doesn't use a keychain. Only data.sqlite3 is written (kiro-cli reads from it)",
  cliRecognizedAs: 'kiro-cli recognized it as: {type}',
  cliVerifyFailed: 'Verification failed: {error}',

  // KIRO_API_KEY environment variable (kiroCliEnv.ts)
  cliEnvKeyInvalid: 'Invalid API Key format. Nothing was written',
  cliEnvPathChanged: 'The shell configuration directory has changed. The previous configuration and its record were kept. Restore the original directory setting to remove them.',
  cliEnvWindowsLocation: 'Windows user environment variable (works in PowerShell and cmd)',

  // Web search (kiroWebSearch.ts)
  searchQueryEmpty: 'The search query is empty',
  mcpNotJson: 'MCP returned a non-JSON response: {body}',
  mcpToolFailed: 'MCP reported that web_search failed',
  mcpEmptyContent: 'MCP returned empty content',
  mcpResultNotJson: 'The search results returned by MCP are not valid JSON: {body}',
  searchFailed: 'Search failed: {error}',

  // Subscription (kiroSubscription.ts)
  subscriptionNoAccessToken: "The account has no AccessToken, so its subscription can't be queried",
  portalHomeFailed: 'Failed to open the portal home page: HTTP {status}',
  portalNoCsrf: "The portal home page didn't return a CSRF token. The credentials may have expired",
  portalNoUserId: "The portal home page didn't return a UserId. The credentials may have expired",
  subscriptionTypeMissing: 'Subscription type is missing',
  subscriptionAlreadyActive: "This account already has a subscription, so a new subscription link can't be generated",
  subscriptionNoPaymentUrl: "The API didn't return a payment link",

  // Kiro version capability check (kiroCapability.ts)
  capabilityNoInstallDir: 'Kiro installation folder not found. Version capability check skipped',
  capabilityNoExtension: 'kiro-agent extension file not found. Version capability check skipped',
  capabilityNoOverride: "The installed Kiro doesn't read the krsEndpoints / cpsEndpoints endpoint overrides",
  capabilityNoOverrideVersion:
    "The installed Kiro {version} doesn't read the krsEndpoints / cpsEndpoints endpoint overrides",

  // Manage API Keys with account credentials (kiroApiKey.ts)
  accountNoCredentials: 'The account has no credentials',
  controlPlaneFailed: 'Kiro control plane call failed',
  apiKeyNameRequired: 'Key name cannot be empty',
  apiKeyNameTooLong: 'Key name cannot exceed 64 characters',
  apiKeyNoRawKey: 'The upstream reported success but returned no recognizable full API Key. Try again later',
  apiKeyPrefixOnly: 'The upstream returned only the Key prefix, not the full plaintext Key. Try again later',
  apiKeyIdMissing: 'Missing the keyId to delete',

  // API Key gateway & IDE endpoints (keyGateway.ts / kiroSettings.ts)
  gatewayNoApiKey: 'Key gateway: no API Key configured',
  gatewayListenFailed: '{label} failed to listen: {error}',
  portsMustDiffer: 'KRS and CPS ports must be different',
  endpointVerifyFailed:
    'Kiro endpoints failed verification after writing. The original configuration has been restored: {file}',
  gatewayTakenOver:
    'Kiro IDE has been taken over by another local gateway ({endpoints}). Close the other local gateway or similar tool first.',
  gatewayPortInUse: 'Port {port} is already in use by another program or local gateway',
  gatewayCurrentKiro: 'the installed Kiro version',
  gatewayUnsupported:
    "Detected {label}, which doesn't support the local gateway. Upgrade Kiro to 0.12.xxx or later before using it.",

  // Read local Kiro IDE credentials (kiroAuth.ts)
  localTokenMissing: 'kiro-auth-token.json not found or refreshToken missing. Sign in to Kiro IDE first',
  localRegistrationMissing: 'Client registration file not found. Make sure you have signed in to Kiro IDE'
} satisfies MainNamespace<'kiro'>

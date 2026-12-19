import {
  DEFAULT_SETTINGS, DEFAULT_PROXY_CONFIG, DEFAULT_RELAY_SERVER_PORT, DEFAULT_KEY_GATEWAY_DATA,
  type AccountStoreData
} from './types'

export const EMPTY_DATA: AccountStoreData = { version: 1, accounts: [], activeAccountId: null }

// No user data is read while building this object.
export const PROFILE_DEFAULTS = {
  accountData: EMPTY_DATA,
  settings: DEFAULT_SETTINGS,
  keyData: DEFAULT_KEY_GATEWAY_DATA,
  shellApproveBackup: null,
  machineIdBackup: null,
  proxyConfig: DEFAULT_PROXY_CONFIG,
  proxyModels: null,
  proxyCodexTemplate: null,
  proxyClientBackups: {},
  proxyClientPaths: {},
  proxyApiKeys: [],
  proxyPayloadDefault153600: false,
  proxyRequireKeyDefault: false,
  kiroCliEnvBackup: null,
  relayProviders: [],
  relayCurrentId: null,
  relayServerConfig: { port: DEFAULT_RELAY_SERVER_PORT },
  relayClientKeys: {},
  proxyClientConnections: {}
}

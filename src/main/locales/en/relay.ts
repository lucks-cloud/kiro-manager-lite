// English · relay：API反代（第三方模型供应商，经本机转发）：relayProviders / relayServer / proxyClients 的写入
import type { MainNamespace } from '../types'

export default {
  // ---- relayProviders.ts ----
  nameRequired: 'Enter a provider name',
  apiKeyRequired: 'Enter an API Key',
  apiKeyInvalid: 'The API Key must not contain line breaks, tabs or other control characters',
  baseUrlRequired: 'Enter a base URL',
  baseUrlInvalid: 'The base URL must start with http:// or https://',
  websiteUrlInvalid: 'The website link must start with http:// or https://',
  defaultModelNotInList: 'The default model {model} is not in the model list',
  providerNotFound: "Couldn't find this provider. It may have been deleted",
  // ---- One-click setup ----
  noCurrentProvider: 'No provider is selected. Select one in the provider list first',
  noModels: 'Provider "{name}" has no models yet. Fetch or enter the model list first',
  protocolUnsupported: 'Provider "{name}" doesn\'t support the protocol {client} needs ({protocols}), so it can\'t be set up',
  // ---- Model list ----
  fetchModelsHttp: 'Failed to fetch the model list: HTTP {status} {body}',
  fetchModelsNotFound: "The provider doesn't offer a model list endpoint (tried {urls}). Enter the models manually",
  fetchModelsBadJson: "The provider's model list is not valid JSON",
  fetchModelsFailed: 'Failed to fetch the model list: {error}',
  requestTimeout: 'Request timed out ({seconds}s)',
  // ---- relayServer.ts：本机转发服务 ----
  forwardBadKey: 'API proxy: wrong local key. Set up this client again on the API proxy page',
  forwardProviderChanged: 'The provider for {client} has changed. Refresh the model list before retrying.',
  forwardNotConnected: 'API proxy: client {client} is not connected to the API proxy. Set it up again on the API proxy page',
  forwardProviderGone: 'API proxy: this client\'s provider has been deleted. Pick a provider on the API proxy page and set the client up again',
  forwardUpstreamFailed: 'API proxy: cannot reach provider "{name}": {error}',
  forwardClientClosed: 'Client disconnected',
  forwardBodyTooLarge: 'Request body exceeds {mb} MB',
  forwardInterrupted: 'The request had not finished when the app quit',
  forwardPortInUse: 'Port {port} is already in use by another program. Choose another port',
  portInvalid: 'The port must be between 1024 and 65535',
  portSameAsProxy: 'Port {port} is used by the local proxy. Choose another one'
} satisfies MainNamespace<'relay'>

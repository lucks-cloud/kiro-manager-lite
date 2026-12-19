// 한국어 · relay：API反代（第三方模型供应商，经本机转发）：relayProviders / relayServer / proxyClients 的写入
import type { MainNamespace } from '../types'

export default {
  // ---- relayProviders.ts ----
  nameRequired: '공급자 이름을 입력해 주세요',
  apiKeyRequired: 'API Key를 입력해 주세요',
  apiKeyInvalid: 'API Key에는 줄바꿈, 탭 같은 제어 문자를 넣을 수 없습니다',
  baseUrlRequired: '요청 URL을 입력해 주세요',
  baseUrlInvalid: '요청 URL은 http:// 또는 https://로 시작해야 합니다',
  websiteUrlInvalid: '공식 사이트 링크는 http:// 또는 https://로 시작해야 합니다',
  defaultModelNotInList: '기본 모델 {model}이(가) 모델 목록에 없습니다',
  providerNotFound: '이 공급자를 찾을 수 없습니다. 삭제되었을 수 있습니다',
  // ---- 원클릭 설정 ----
  noCurrentProvider: '선택된 공급자가 없습니다. 먼저 공급자 목록에서 하나를 선택해 주세요',
  noModels: '공급자 "{name}"에 아직 모델이 없습니다. 먼저 모델 목록을 가져오거나 입력해 주세요',
  protocolUnsupported: '공급자 "{name}"은(는) {client}에 필요한 프로토콜({protocols})을 지원하지 않아 쓸 수 없습니다',
  // ---- 모델 목록 가져오기 ----
  fetchModelsHttp: '모델 목록을 가져오지 못했습니다: HTTP {status} {body}',
  fetchModelsNotFound: '공급자가 모델 목록 엔드포인트를 제공하지 않습니다(시도한 주소: {urls}). 모델을 직접 입력해 주세요',
  fetchModelsBadJson: '공급자가 반환한 모델 목록이 올바른 JSON이 아닙니다',
  fetchModelsFailed: '모델 목록을 가져오지 못했습니다: {error}',
  requestTimeout: '요청 시간이 초과되었습니다({seconds}초)',
  // ---- relayServer.ts：本机转发服务 ----
  forwardBadKey: 'API 프록시: 로컬 Key가 올바르지 않습니다. "API 프록시" 페이지에서 이 클라이언트를 다시 설정하세요',
  forwardProviderChanged: '{client}의 공급자가 변경되었습니다. 모델 목록을 새로 고친 후 다시 시도하세요.',
  forwardNotConnected: 'API 프록시: 클라이언트 {client}가 API 프록시에 연결되어 있지 않습니다. "API 프록시" 페이지에서 다시 설정하세요',
  forwardProviderGone: 'API 프록시: 이 클라이언트가 연결된 제공업체가 삭제되었습니다. "API 프록시" 페이지에서 제공업체를 골라 다시 설정하세요',
  forwardUpstreamFailed: 'API 프록시: 제공업체 "{name}"에 연결할 수 없습니다: {error}',
  forwardClientClosed: '클라이언트 연결이 끊겼습니다',
  forwardBodyTooLarge: '요청 본문이 {mb}MB를 넘습니다',
  forwardInterrupted: '앱을 종료할 때 요청이 끝나지 않았습니다',
  forwardPortInUse: '포트 {port}를 다른 프로그램이 사용 중입니다. 다른 포트를 고르세요',
  portInvalid: '포트는 1024~65535 사이여야 합니다',
  portSameAsProxy: '포트 {port}는 로컬 프록시가 사용 중입니다. 다른 포트를 고르세요'
} satisfies MainNamespace<'relay'>

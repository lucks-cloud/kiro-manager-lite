// 한국어 · kiro：Kiro 相关能力：权限、对话、CLI 登录、进程控制、联网搜索、API Key、订阅、模型能力、网关统计等
import type { MainNamespace } from '../types'
export default {
  // ============ 공통 ============
  listSeparator: ', ',
  errorSeparator: '; ',
  unknownError: '알 수 없는 오류',
  cancelled: '취소됨',
  noResponseBody: '응답 본문 없음',

  // ============ 명령 자동 승인: settings.json과 permissions.yaml (kiroPermissions.ts) ============
  permissionsTrustedLabel: 'Kiro IDE 설정: kiroAgent.trustedCommands',
  permissionsDenylistNote: '명령 거부 목록에 아직 {count}개 항목이 있으며, 허용보다 우선합니다',
  permissionsIdeNotFound: 'Kiro IDE 사용자 데이터 폴더를 찾을 수 없어 이 항목을 건너뛰었습니다',
  permissionsSettingsVerifyFailed: 'Kiro 설정을 기록한 후 검증에 실패했습니다: {file}',
  permissionsJsonActive:
    '현재 적용 중인 파일은 permissions.json입니다. YAML을 만들면 그쪽이 우선하므로 먼저 규칙을 permissions.yaml로 직접 옮기세요',
  permissionsYamlNoRules: 'permissions.yaml에 최상위 rules 키가 없어 형식을 인식할 수 없으므로 자동 수정을 건너뛰었습니다',
  permissionsYamlLabel: 'Kiro Agent 권한 규칙: permissions.yaml',
  permissionsYamlDenyNote: '같은 설정에 {caps}에 대한 deny 규칙이 있으며, 허용보다 우선합니다',
  permissionsDenylistReason: 'kiroAgent.commandDenylist에 거부 규칙이 {count}개 있습니다({items})',
  permissionsYamlDenyReason: 'permissions.yaml에 {caps}에 대한 deny 규칙이 있습니다',
  permissionsNothingWritable: '기록할 수 있는 Kiro 설정이 없습니다',
  permissionsWriteSettingsFailed: 'Kiro 설정 기록 실패: {error}',
  permissionsWriteYamlFailed: 'permissions.yaml 기록 실패: {error}',
  permissionsWriteNothing: 'Kiro 설정을 하나도 기록하지 못했습니다',

  // ============ 대화 테스트와 모델 목록 (kiroChat.ts) ============
  chatAllArnRejected: '모든 profileArn 후보가 거부되었습니다',
  rawBodyTruncated: '{body}… (잘림)',
  chatThinkingOnly: '사고 내용 {count}자만 반환되었고 본문이 없습니다',
  chatEmptyResponse: 'API가 빈 응답을 반환했습니다. 계정에 이 모델의 호출 권한이 없을 수 있습니다',
  chatKeyEmptyResponse:
    'API가 빈 응답을 반환했습니다. Key에 이 모델의 호출 권한이 없거나 한도를 모두 사용했을 수 있습니다',
  chatTestFailed: '대화 테스트 실패',
  chatApiKeyInvalid: 'API Key 형식이 올바르지 않습니다',

  // ============ Kiro IDE 열기 / 닫기 / 다시 시작 (kiroProcess.ts) ============
  ideBroughtToFront: 'Kiro IDE를 앞으로 가져왔습니다',
  ideStarted: 'Kiro IDE를 실행했습니다',
  ideExecutableNotFound: 'Kiro IDE 실행 파일을 찾을 수 없습니다. 직접 여세요',
  ideNotRunning: 'Kiro IDE가 실행 중이 아닙니다',
  ideClosed: 'Kiro IDE를 종료했습니다',
  ideCloseFailed: 'Kiro IDE를 종료하지 못했습니다. 직접 종료하세요',
  ideQuitFailed: 'Kiro IDE를 종료하지 못했습니다. 직접 닫은 후 다시 여세요. 자격 증명은 이미 디스크에 기록되었습니다',
  ideClosedButNotFound: 'Kiro IDE를 종료했지만 실행 파일을 찾을 수 없습니다. 직접 여세요',
  ideRestarted: 'Kiro IDE를 다시 시작했습니다',

  // ============ Kiro CLI 자격 증명 기록 (kiroCliAuth.ts) ============
  cliDbNotFound: 'kiro-cli 데이터베이스를 찾을 수 없습니다. 먼저 kiro-cli를 설치하고 한 번 이상 실행 / 로그인하세요',
  cliKeychainWriteFailed: '키체인 {service} 기록 실패: {error}',
  cliBinaryNotFound: 'kiro-cli 실행 파일을 찾을 수 없어 검증을 건너뛰었습니다',
  cliWhoamiFailed: 'whoami 실행 실패',
  cliSocialProviderUnsupported: '소셜 로그인은 Github / Google만 지원합니다. 받은 값: {provider}',
  cliClientRequired: 'IdC / BuilderId 계정을 kiro-cli에 기록하려면 clientId와 clientSecret이 필요합니다',
  cliNoKeychain: '이 플랫폼에서는 키체인에 기록하지 않고 data.sqlite3에만 기록합니다(kiro-cli가 여기서 읽습니다)',
  cliRecognizedAs: 'kiro-cli 인식 결과: {type}',
  cliVerifyFailed: '검증 실패: {error}',

  // ============ KIRO_API_KEY 환경 변수 (kiroCliEnv.ts) ============
  cliEnvKeyInvalid: 'API Key 형식이 올바르지 않아 기록하지 않았습니다',
  cliEnvPathChanged: '셸 설정 디렉터리가 변경되어 이전 설정과 기록이 보존되었습니다. 원래 디렉터리 설정으로 복원한 후 삭제하세요.',
  cliEnvWindowsLocation: 'Windows 사용자 환경 변수(PowerShell / cmd 공통)',

  // ============ 웹 검색 (kiroWebSearch.ts) ============
  searchQueryEmpty: '검색어가 비어 있습니다',
  mcpNotJson: 'MCP 응답이 JSON이 아닙니다: {body}',
  mcpToolFailed: 'MCP가 web_search 실행 실패를 반환했습니다',
  mcpEmptyContent: 'MCP 응답 내용이 비어 있습니다',
  mcpResultNotJson: 'MCP가 반환한 검색 결과가 올바른 JSON이 아닙니다: {body}',
  searchFailed: '검색 실패: {error}',

  // ============ 구독 (kiroSubscription.ts) ============
  subscriptionNoAccessToken: '계정에 AccessToken이 없어 구독을 조회할 수 없습니다',
  portalHomeFailed: '포털 홈페이지를 열지 못했습니다: HTTP {status}',
  portalNoCsrf: '포털 홈페이지가 CSRF token을 반환하지 않았습니다. 자격 증명이 만료되었을 수 있습니다',
  portalNoUserId: '포털 홈페이지가 UserId를 발급하지 않았습니다. 자격 증명이 만료되었을 수 있습니다',
  subscriptionTypeMissing: '구독 유형이 없습니다',
  subscriptionAlreadyActive: '이 계정은 이미 구독 중이므로 새 구독 링크를 생성할 수 없습니다',
  subscriptionNoPaymentUrl: 'API가 결제 링크를 반환하지 않았습니다',

  // ============ Kiro 버전 기능 확인 (kiroCapability.ts) ============
  capabilityNoInstallDir: 'Kiro 설치 폴더를 찾을 수 없어 버전 기능 확인을 건너뛰었습니다',
  capabilityNoExtension: 'kiro-agent 확장 파일을 찾을 수 없어 버전 기능 확인을 건너뛰었습니다',
  capabilityNoOverride: '현재 Kiro에서는 krsEndpoints / cpsEndpoints 엔드포인트 재정의를 읽지 않습니다',
  capabilityNoOverrideVersion: '현재 Kiro {version}에서는 krsEndpoints / cpsEndpoints 엔드포인트 재정의를 읽지 않습니다',

  // ============ 계정 자격 증명으로 API Key 관리 (kiroApiKey.ts) ============
  accountNoCredentials: '계정에 자격 증명이 없습니다',
  controlPlaneFailed: 'Kiro 컨트롤 플레인 호출 실패',
  apiKeyNameRequired: 'Key 이름은 비워 둘 수 없습니다',
  apiKeyNameTooLong: 'Key 이름은 64자를 넘을 수 없습니다',
  apiKeyNoRawKey: '업스트림이 성공을 반환했지만 인식할 수 있는 전체 API Key가 없습니다. 잠시 후 다시 시도하세요',
  apiKeyPrefixOnly: '업스트림이 Key 접두사만 반환하고 전체 평문은 반환하지 않았습니다. 잠시 후 다시 시도하세요',
  apiKeyIdMissing: '삭제할 keyId가 없습니다',

  // ============ API Key 게이트웨이와 IDE 엔드포인트 (keyGateway.ts / kiroSettings.ts) ============
  gatewayNoApiKey: 'Key 게이트웨이: API Key가 설정되지 않았습니다',
  gatewayListenFailed: '{label} 수신 대기 실패: {error}',
  portsMustDiffer: 'KRS 포트와 CPS 포트는 같을 수 없습니다',
  endpointVerifyFailed: 'Kiro 엔드포인트를 기록한 후 검증에 실패하여 원래 설정으로 복원했습니다: {file}',
  gatewayTakenOver:
    'Kiro IDE가 다른 로컬 게이트웨이에 연결되어 있습니다({endpoints}). 먼저 다른 로컬 게이트웨이나 비슷한 도구를 종료하세요.',
  gatewayPortInUse: '포트 {port}을(를) 다른 프로그램이나 로컬 게이트웨이가 사용 중입니다',
  gatewayCurrentKiro: '현재 Kiro 버전',
  gatewayUnsupported:
    '{label}이(가) 감지되었습니다. 이 버전은 로컬 게이트웨이를 지원하지 않습니다. Kiro를 0.12.xxx 이상으로 업그레이드한 뒤 사용하세요.',

  // ============ 로컬 Kiro IDE 자격 증명 읽기 (kiroAuth.ts) ============
  localTokenMissing: 'kiro-auth-token.json을 찾을 수 없거나 refreshToken이 없습니다. 먼저 Kiro IDE에서 로그인하세요',
  localRegistrationMissing: '클라이언트 등록 파일을 찾을 수 없습니다. Kiro IDE에서 로그인을 완료했는지 확인하세요'
} satisfies MainNamespace<'kiro'>

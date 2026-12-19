// 한국어 · proxy：本地反代：proxyServer / proxyUpstream / proxyClients / proxyClientInstall / proxyKeys / proxyConvert 等
import type { MainNamespace } from '../types'
export default {
  // ---- proxyServer.ts ----
  requestBodyTooLarge: '요청 본문이 너무 큽니다',
  noAvailableAccount: '사용 가능한 계정이 없습니다',
  modelUnspecified: '(지정 안 됨)',
  apiKeyInvalid: 'API Key가 올바르지 않습니다',
  missingQueryParam: '쿼리 매개변수 {name}이(가) 없습니다',
  missingField: '{name}이(가) 없습니다',
  onlyPost: 'POST만 허용됩니다',
  onlyGet: 'GET만 허용됩니다',
  bodyNotJson: '요청 본문이 JSON이 아닙니다',
  bodyInvalidJson: '요청 본문이 올바른 JSON이 아닙니다',
  kiroWebSearchFailed: 'Kiro 웹 검색 실패: {error}',
  adminApiKeyRequired: '관리 API에는 유효한 API Key가 필요합니다',
  unsupportedAdminRoute: '지원하지 않는 관리 엔드포인트: {path}',
  unsupportedPath: '지원하지 않는 경로: {path}',
  fieldEmpty: '{field}은(는) 비워 둘 수 없습니다',
  proxyNotRunning: '로컬 프록시가 실행 중이 아닙니다. 먼저 위의 스위치를 켜 주세요',
  invalidPath: '경로가 올바르지 않습니다',
  requestTimeout: '요청 시간이 초과되었습니다({seconds}초)',
  portInUse: '포트 {port}이(가) 이미 사용 중입니다. 다른 포트로 다시 시도해 주세요',

  // ---- proxyUpstream.ts ----
  poolPickAccountGroup: '먼저 "그룹 지정"에서 계정 그룹을 선택해 주세요',
  poolPickKeyGroup: '먼저 "그룹 지정"에서 API Key 그룹을 선택해 주세요',
  poolPickAccounts: '먼저 "계정 지정"에서 계정을 선택해 주세요',
  poolPickKeys: '먼저 "API Key 지정"에서 API Key를 선택해 주세요',
  poolGroupNoAccount: '선택한 그룹에 사용 가능한 계정이 없습니다',
  poolGroupNoKey: '선택한 그룹에 사용 가능한 API Key가 없습니다',
  poolSelectedAccountMissing: '지정한 계정이 없거나 삭제되었습니다',
  poolSelectedKeyMissing: '지정한 API Key가 없거나 삭제되었습니다',
  poolNoAccount: '사용 가능한 계정이 없습니다. 먼저 계정을 추가해 주세요',
  poolNoKey: '사용 가능한 API Key가 없습니다. 먼저 API Key를 추가해 주세요',
  modelListEmpty: '업스트림이 빈 모델 목록을 반환했습니다',
  fetchModelsFailed: '모델 목록을 가져오지 못했습니다: {error}',
  noAvailableEndpoint: '사용 가능한 엔드포인트가 없습니다',
  clientDisconnected: '클라이언트 연결이 끊어졌습니다',
  noResponseBody: '응답 본문 없음',
  upstreamEmptyResponse:
    '업스트림이 빈 응답을 반환했습니다. 계정에 이 모델의 권한이 없거나 한도를 모두 사용했을 수 있습니다',
  refreshCredentialsFailed: '자격 증명 갱신 실패: {error}',
  retryRefreshFailed: '{email}: 자격 증명 갱신에 실패해 다음 계정으로 전환합니다',
  retryNextMember: '{email}: {reason}, 다음 계정으로 전환합니다',
  retryRound: '{email}: {reason}, {round}/{total}번째 재시도',
  retryExhausted: '{email}: {count}번 재시도해도 실패해 다음 계정으로 전환합니다',

  // ---- proxyKeys.ts ----
  defaultKeyName: '기본',
  demotedKeyName: '이전 기본 Key',
  defaultKeyCannotDisable: '사용 중인 Key는 비활성화할 수 없습니다. 먼저 다른 Key로 전환해 주세요',
  keyNotFound: '이 Key가 없습니다. 삭제되었을 수 있습니다',
  defaultKeyCannotDelete: '기본 Key는 삭제할 수 없지만 다시 생성할 수 있습니다',
  disabledKeyCannotBeDefault: '비활성화된 Key는 기본으로 설정할 수 없습니다. 먼저 활성화해 주세요',
  apiKeyNotConfigured:
    '로컬 프록시에 API Key가 필요하지만 아직 설정되지 않았습니다. "로컬 프록시" 페이지에서 생성해 주세요',
  keyDisabled: 'API Key "{name}"이(가) 비활성화되었습니다',
  keyQuotaExhausted: 'API Key "{name}"의 한도를 모두 사용했습니다({used} / {limit})',

  // ---- localPorts.ts ----
  portNotOccupied: '포트 {port}을(를) 사용하는 다른 프로세스가 없습니다',
  portReleased: '포트 {port}을(를) 해제했습니다(기존 프로세스 PID {pids})',
  portStillOccupied: '포트 {port}을(를) 아직 PID {pids}이(가) 사용 중입니다. 해당 프로그램을 직접 종료해야 할 수 있습니다',
  listSeparator: ', ',

  // ---- proxyLogStore.ts ----
  requestUnfinishedOnExit: '앱이 종료될 때 요청이 완료되지 않았습니다',

  // ---- proxyClientInstall.ts ----
  installLabelCommand: '{binary} 명령',
  pickExecutableTitle: '{binary} 실행 파일 선택',
  executableFilter: '실행 파일',
  pickAppTitle: '{name} 선택',
  appFilter: '응용 프로그램',
  pickInstallDirTitle: '{exe}이(가) 있는 설치 폴더 선택',
  pickedPathMissing: '선택한 위치가 없습니다',
  binaryNotFoundInPicked: '선택한 위치에서 {binary} 실행 파일을 찾지 못했습니다',
  pickAppBundle: '.app 앱을 선택해 주세요',
  wrongAppPicked: '선택한 항목은 {name}이(가) 아닙니다(bundle id: {id})',
  exeNotFoundInDir: '선택한 폴더에서 {exe}을(를) 찾지 못했습니다',

  // ---- proxyClients.ts ----
  appNotFound: '{name}을(를) 찾을 수 없습니다',
  invalidJsonFile: '{file}은(는) 올바른 JSON이 아닙니다. 먼저 직접 확인해 주세요',
  restartUnsupported:
    '앱에서 다시 시작하기는 현재 macOS와 Windows만 지원합니다. {name}을(를) 직접 종료한 뒤 다시 열어 주세요',
  restartUnsupportedDeepseek:
    '앱에서 다시 시작하기는 현재 macOS와 Windows만 지원합니다. 직접 종료한 뒤 DeepSeek Harness를 다시 열어 주세요',
  restartUnsupportedClaude:
    '앱에서 다시 시작하기는 현재 macOS와 Windows만 지원합니다. 직접 완전히 종료한 뒤 Claude를 다시 열어 주세요',
  restartUnsupportedCursor:
    '앱에서 다시 시작하기는 현재 macOS와 Windows만 지원합니다. Cursor를 직접 완전히 종료한 뒤 다시 열어 주세요',
  quitFailed: '{name}을(를) 자동으로 종료하지 못했습니다. 직접 종료한 뒤 다시 열어 주세요',
  quitFailedTray: '{name}을(를) 자동으로 종료하지 못했습니다. 트레이 아이콘까지 직접 완전히 종료한 뒤 다시 열어 주세요',
  quitFailedUnsaved:
    '{name}을(를) 자동으로 종료하지 못했습니다(저장하지 않은 파일이 확인을 기다리고 있을 수 있습니다). 직접 종료한 뒤 다시 열어 주세요',
  launchFailed: '{name}을(를) 시작할 수 없습니다: {error}',
  workbuddyInvalidJson:
    '{file}은(는) 표준 JSON이 아닙니다. 사용자 지정 모델을 덮어쓰지 않도록 쓰기를 중단했습니다. 먼저 이 파일을 확인해 주세요',
  workbuddyUnknownFormat: '{file}의 형식을 인식할 수 없습니다(배열 또는 { models: [...] } 형식이어야 합니다)',
  vscodeInvalidJson:
    '{file}은(는) 표준 JSON이 아닙니다(주석이나 후행 쉼표를 직접 추가했을 수 있습니다). 설정을 덮어쓰지 않도록 쓰기를 중단했습니다. 먼저 이 파일을 확인해 주세요',
  vscodeNotArray: '{file}은(는) 배열이어야 합니다',
  cursorInstalling: '내장된 Cursor++를 오프라인으로 설치하는 중…',
  cursorInstallFailed: 'Cursor++ 오프라인 설치에 실패했습니다. Cursor 설치 경로와 쓰기 권한을 확인하세요.',
  cursorApplyDone: 'Cursor++ 공급자 설정을 저장했습니다.',
  cursorRestoreDone: 'Cursor++ 연결 설정을 복원했습니다.',
  codexAppQuitFailed:
    'Codex 데스크톱 앱을 자동으로 종료하지 못했습니다. 직접 완전히 종료(Cmd+Q)한 뒤 다시 시도해 주세요',
  codexAppNotFound:
    'ChatGPT.app(Codex 데스크톱 앱)을 찾을 수 없습니다. "응용 프로그램"에 설치되어 있는지 확인해 주세요',
  codexAppLaunchUnsupported:
    '앱에서 실행하기는 현재 macOS만 지원합니다. 직접 완전히 종료한 뒤 Codex 데스크톱 앱을 다시 열어 주세요',
  systemProxyLoopback:
    '시스템 프록시({host}:{port})가 로컬 요청을 원격으로 전달하고 있어 클라이언트가 프록시에 연결할 수 없습니다. 프록시 도구의 규칙에서 127.0.0.1/8을 DIRECT(직접 연결)로 설정한 뒤 다시 시도해 주세요.',
  runInTerminalManually: '터미널에서 직접 실행해 주세요: {command}',
  launchNotSupported: '이 클라이언트는 앱에서 실행하기를 지원하지 않습니다',
  installHintCli: '{binary} 명령을 찾을 수 없습니다. 설치: {command}',
  installHintApp: '{name}을(를) 찾을 수 없습니다. 위의 링크를 눌러 바로 설치할 수 있습니다.',
  installHintClaudeApp: 'Claude 데스크톱 앱을 찾을 수 없습니다. 위의 링크를 눌러 바로 설치할 수 있습니다.',
  installHintCodexApp: 'Codex 데스크톱 앱(ChatGPT)을 찾을 수 없습니다. 위의 링크를 눌러 바로 설치할 수 있습니다.',
  installHintDeepseek:
    'dsh를 찾을 수 없습니다. 설치: npm i -g @deepseek-ai/dsh 또는 먼저 npx @deepseek-ai/dsh web을 한 번 실행하세요.',
  installHintDeepseekApp: 'DeepSeek Harness 데스크톱 앱을 찾을 수 없습니다. 위의 링크를 눌러 바로 설치할 수 있습니다.',
  deepseekAppNotLaunched: '먼저 DeepSeek Harness 데스크톱 앱을 한 번 열어 profile 폴더가 만들어지게 해 주세요',
  installNotDetected: '{target}의 설치를 감지하지 못했습니다',
  apiKeyRequiredForApply: '먼저 프록시의 API Key를 설정한 뒤 클라이언트 설정을 써 주세요',
  noBackup: '백업이 없어 복원할 수 없습니다',
  clientBackupMoved: '클라이언트 설정 파일 경로가 변경되었습니다. 원본 파일과 백업은 그대로 보존되었습니다. 기존 설정 폴더로 다시 전환한 후 재시도하세요.',
  codexGlobalProvider:
    'config.toml에 전역 model_provider = "{provider}"가 설정되어 있어 --profile 없이 실행하면 이 프록시 대신 그쪽을 사용합니다.'
} satisfies MainNamespace<'proxy'>

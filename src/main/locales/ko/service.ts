// 한국어 · service：账号与 API Key 服务、IPC 处理、表格导出、机器码、数据备份、网络检测
import type { MainNamespace } from '../types'
export default {
  // ============ 공통 ============
  listSeparator: ', ',
  errorSeparator: '; ',
  unknownError: '알 수 없는 오류',

  // ============ API Key와 게이트웨이 (keyService.ts) ============
  regionInvalid: '리전 형식이 올바르지 않습니다. 영문 소문자, 숫자, 하이픈만 사용할 수 있습니다',
  regionRequired: '리전은 비워 둘 수 없습니다',
  apiKeyPrefixInvalid: 'API Key는 ksk_로 시작해야 합니다',
  apiKeyFormatInvalid: 'API Key 형식이 올바르지 않습니다',
  portInvalid: '{name} 포트는 1024–65535 사이의 정수여야 합니다',
  portsMustDiffer: 'KRS 포트와 CPS 포트는 같을 수 없습니다',
  endpointRepaired: 'Kiro IDE 엔드포인트가 변경된 것을 감지해 로컬 게이트웨이로 자동 복원했습니다',
  apiKeyExists: '이미 존재하는 API Key입니다',
  apiKeyNotFound: '해당 API Key를 찾을 수 없습니다',
  groupNotFound: '해당 그룹을 찾을 수 없습니다',
  activeKeyCannotTrash: '인수 중에 사용 중인 Key는 휴지통으로 옮길 수 없습니다. 먼저 다른 Key를 선택하거나 인수를 끄세요',
  activeKeyRegionChanged:
    '현재 Key의 리전을 {region}(으)로 변경했습니다. 이후 게이트웨이 요청에 즉시 적용됩니다. 한도를 다시 동기화하세요',
  keyRegionChanged: '리전을 {region}(으)로 변경했습니다. 이 Key의 한도를 다시 동기화하세요',
  activeKeyCannotDelete: '이 Key는 인수용 Key로 선택되어 있습니다. 먼저 다른 Key를 선택하거나 인수를 끄세요',
  gatewayNotEnabled: 'API Key 게이트웨이가 꺼져 있습니다. 게이트웨이를 켠 후 전환하세요',
  activeKeyUpdated: '인수용 Key를 업데이트했습니다. 다음 게이트웨이 요청부터 새 Key를 사용합니다',
  apiKeyReplaced: 'API Key가 삭제되었거나 교체되었습니다',
  forcedPortsStillBusy:
    'Kiro IDE 엔드포인트를 강제로 인수했지만 {ports} 포트가 아직 사용 중입니다. 해당 프로그램을 직접 종료하세요',
  forcedStoppedGateways: '다른 로컬 게이트웨이(포트 {ports})를 종료하고 Kiro IDE 엔드포인트를 강제로 인수했습니다',
  forcedNoOtherGateway: 'Kiro IDE 엔드포인트를 강제로 인수했습니다. 실행 중인 다른 로컬 게이트웨이 프로세스는 없습니다',
  addKeyBeforeEnable: '먼저 API Key를 추가한 후 게이트웨이를 켜세요',
  selectKeyBeforeEnable: '먼저 API Key를 선택한 후 게이트웨이를 켜세요',
  kiroIdeNotInstalled: 'Kiro IDE 사용자 데이터 폴더를 찾을 수 없습니다. 먼저 Kiro IDE를 설치하고 한 번 실행하세요',
  selectedKeyReplaced: '선택한 API Key가 삭제되었거나 교체되었습니다. 다시 선택하세요',
  takeoverEnabled: 'API Key 인수를 켰습니다. 엔드포인트를 적용하려면 Kiro IDE를 다시 시작하세요',
  forcedNoteWithEnabled: '{note}. {opened}',
  takeoverDisabled: 'API Key 인수를 끄고 현재 Key를 지웠습니다. 공식 서비스로 되돌리려면 Kiro IDE를 다시 시작하세요',
  disableBeforePortChange: '먼저 인수를 끈 후 포트를 변경하세요',
  gatewayConfigSaved: '게이트웨이 설정을 저장했습니다',
  takeoverRestoreFailed: '이전 API Key 인수를 복원하지 못했습니다: {error}',

  // ============ 계정: 검증, 갱신, 전환, Kiro CLI 기록 (accountService.ts) ============
  refreshTokenMissing: 'Refresh Token이 없습니다',
  idcClientRequired: 'IdC 계정에는 Client ID와 Client Secret이 모두 필요합니다',
  oidcCredentialsMissing: 'OIDC 갱신 자격 증명(clientId / clientSecret)이 없습니다',
  accountNoCredentials: '계정에 자격 증명이 없습니다',
  tokenRefreshFailed: 'Token 갱신에 실패했습니다',
  tokenRefreshFailedWithReason: 'Token 갱신에 실패했습니다: {error}',
  tokenExpiredRefreshFailed: 'Token이 만료되었고 갱신에도 실패했습니다: {error}',
  syncSkipNotActive: '이 계정은 Kiro IDE에서 현재 사용 중인 계정이 아니므로 디스크 동기화를 건너뛰었습니다',
  syncSkipNoToken: '로컬에서 kiro-auth-token.json을 찾을 수 없어(IDE 로그인 안 됨) 디스크 동기화를 건너뛰었습니다',
  syncFailed: '디스크 동기화에 실패했습니다: {error}',
  switchRefreshFailed:
    'Token 갱신에 실패했습니다. Kiro IDE가 강제로 로그아웃되지 않도록 전환을 중단했습니다. 원인: {error}',
  enterpriseArnFound: 'Enterprise 계정의 실제 profileArn을 가져왔습니다: {arn}',
  usageNoResult: '사용량 API가 인식할 수 있는 결과를 반환하지 않았습니다',
  arnCandidateFailed: 'profileArn {arn} 검증에 실패했습니다. 다음 후보를 시도합니다',
  arnDefaultWritten: '실제 검증을 통과하지 못해 기본 규칙에 따라 profileArn을 기록했습니다: {arn}',
  arnOmitted: '(기록 안 함)',
  staleRegistrationsPruned: '오래된 클라이언트 등록 파일 {count}개를 정리했습니다',
  cliClientRequired: 'IdC / BuilderId 계정을 kiro-cli에 기록하려면 clientId와 clientSecret이 필요합니다',
  cliRefreshFailed:
    'Token 갱신에 실패했습니다. kiro-cli에 무효한 자격 증명이 저장되지 않도록 기록을 중단했습니다. 원인: {error}',

  // ============ 머신 ID (kiroMachineId.ts) ============
  sharedDeviceIdLabel: '공유 deviceid',
  machineIdFileLabel: 'machineid 파일',
  machineIdWriteFailed: '{label} 기록 실패: {error}',
  storageJsonInvalid: 'storage.json이 올바른 JSON이 아니어서 기록을 중단했습니다. 먼저 이 파일을 확인하세요',
  sqliteUnsupported: '현재 실행 환경은 SQLite를 지원하지 않아 state.vscdb를 처리할 수 없습니다',
  registryWriteFailed: '레지스트리에 기록하지 못했습니다',
  closeIdeFailed: 'Kiro IDE를 종료하지 못했습니다. 직접 종료한 후 다시 시도하세요',
  kiroDataDirMissing: 'Kiro 데이터 폴더를 찾을 수 없습니다. 먼저 Kiro IDE를 설치하고 한 번 실행하세요',
  noMachineIdBackup: '백업이 없어 복원할 수 없습니다',

  // ============ 네트워크 진단 (networkCheck.ts) ============
  ipResponseUnrecognized: '{source}의 응답을 인식할 수 없습니다',
  ipQueryFailed: 'IP 조회에 실패했습니다: {errors}',
  unknownSiteTarget: '알 수 없는 테스트 대상입니다',
  siteTimeout: '연결 시간 초과({seconds}s)',

  // ============ 데이터 가져오기 (dataBackup.ts) ============
  backupUnreadable: '이 파일을 읽을 수 없습니다. 올바른 JSON이 아니거나 파일이 손상되었습니다',
  backupNotOurs: '이 파일은 Kiro Manager Lite에서 내보낸 데이터 파일이 아닙니다',

  // ============ IPC: 대화 상자와 오류 (ipc.ts) ============
  userCancelled: '사용자가 취소했습니다',
  noLocalKiroLogin: '로컬에 Kiro 로그인 상태가 없습니다',
  cliRevealOutOfScope: 'kiro-cli 데이터 폴더 안의 파일만 표시할 수 있습니다',
  ssoRevealOutOfScope: 'Kiro SSO 캐시 폴더 안의 자격 증명 파일만 표시할 수 있습니다',
  machineIdInRegistry: '이 항목은 레지스트리에 저장되어 있어 해당 파일이 없습니다',
  unknownConfigFile: '알 수 없는 설정 파일입니다',
  httpOnly: 'http/https 링크만 지원합니다',
  nothingToZip: '압축할 내용이 없습니다',
  importJsonOnly: '.json 데이터 파일만 가져올 수 있습니다',
  pickImportFirst: '먼저 가져올 백업 파일을 선택하세요',
  exportLogTitle: '로그 내보내기',
  exportAccountsTitle: '계정 데이터 내보내기',
  exportZipTitle: '압축 파일 내보내기',
  exportSheetTitle: '표 내보내기',
  exportDataTitle: '데이터 내보내기',
  importDataTitle: '데이터 가져오기',
  filterLog: '로그',
  filterText: '텍스트',
  filterExcel: 'Excel 통합 문서',
  filterZip: '압축 파일',
  filterAllFiles: '모든 파일',
  filterAppData: 'Kiro Manager Lite 데이터',
  dataProcessed: '데이터 처리가 완료되었습니다',
  devRelaunchUnsupported:
    '개발 모드에서는 자동으로 다시 시작할 수 없습니다(dev server가 앱과 함께 종료됨). npm run dev를 다시 실행하세요.'
} satisfies MainNamespace<'service'>

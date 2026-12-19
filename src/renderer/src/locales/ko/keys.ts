// 한국어 · keys：API Key 管理页 views/KeysView.vue 与 stores/keys.ts
import type { Namespace } from '../types'

export default {
  // ============ stores/keys.ts ============
  trashFailed: '휴지통으로 이동하지 못했습니다',
  restoreFailed: '휴지통에서 복원하지 못했습니다',
  addFailed: '추가하지 못했습니다',
  importFailed: '가져오기에 실패했습니다',
  saveFailed: '저장하지 못했습니다',
  setRegionFailed: '리전을 변경하지 못했습니다',
  deleteFailed: '삭제하지 못했습니다',
  setNoteFailed: '메모를 설정하지 못했습니다',
  saveGroupsFailed: '그룹을 저장하지 못했습니다',
  setGroupFailed: '그룹을 설정하지 못했습니다',
  switchFailed: '전환하지 못했습니다',
  listModelsFailed: '모델 목록을 가져오지 못했습니다',
  syncFailed: '동기화에 실패했습니다',
  usageSyncBusy: 'API Key 사용량을 동기화하는 중입니다. 잠시 기다려 주세요',
  inspectConflictFailed: '인수 상태를 확인하지 못했습니다',
  operationFailed: '작업에 실패했습니다',
  saveConfigFailed: '구성을 저장하지 못했습니다',
  detectFailed: '감지에 실패했습니다',

  // ============ 게이트웨이 카드 ============
  takeoverTitle: 'API Key 인수',
  statusRunning: '실행 중',
  statusStarting: '시작 중',
  statusOff: '꺼짐',
  endpointsHijackedTip:
    'Kiro IDE가 settings.json의 엔드포인트를 되돌려서 앱이 자동으로 로컬 게이트웨이로 다시 기록했습니다. 이 알림이 계속 사라지지 않으면 해당 파일에 쓰기 권한이 있는지 확인하세요.',
  endpointsHijacked: '엔드포인트가 되돌려져 자동으로 복원했습니다',
  currentKey: '현재: {name}',
  noKeySelected: 'Key 선택 안 됨',
  gatewayHint:
    'API Key는 IDE 로그인 계정을 대체하지 않습니다. 켜면 AI 요청 한도만 현재 Key로 전환됩니다. 기본 포트는 KRS 19830 / CPS 19831입니다.',
  enableGateway: '게이트웨이 켜기',
  disableGateway: '게이트웨이 끄기',
  configLocked: '인수를 끈 후에 변경할 수 있습니다',
  gatewayPorts: '로컬 게이트웨이 포트',
  autoRetry: '게이트웨이 오류 시 자동 이어가기',
  autoRetryOn: '게이트웨이 오류 시 자동 이어가기(켜짐)',
  autoRetryOff: '게이트웨이 오류 시 자동 이어가기(꺼짐)',

  // ============ 로컬 게이트웨이를 지원하지 않는 버전 ============
  unsupportedTitle: '현재 Kiro 버전은 로컬 게이트웨이를 지원하지 않습니다',
  unsupportedDetected: 'Kiro {version}이(가) 감지되었습니다. 이 버전은 로컬 게이트웨이를 지원하지 않습니다.',
  unsupportedUpgrade: 'Kiro를 0.12.xxx 이상으로 업그레이드한 후 사용하세요.',
  unsupportedDesc:
    'Kiro {version}이(가) 감지되었습니다. 이 버전은 로컬 게이트웨이를 지원하지 않습니다. Kiro를 0.12.xxx 이상으로 업그레이드한 후 사용하세요.',
  unknownVersion: '(알 수 없는 버전)',
  goDownload: '새 버전 다운로드 →',
  goDownloadOfficial: 'Kiro 공식 사이트에서 최신 버전 다운로드 →',
  gotIt: '알겠습니다',

  // ============ 검색 범위 ============
  scopeAll: '스마트 검색',
  scopeAllPlaceholder: 'API Key / 이메일 / 메모 검색',
  scopeKeyPlaceholder: 'API Key만 검색',
  scopeEmailPlaceholder: '이메일만 검색',
  scopeNotePlaceholder: '메모만 검색',

  // ============ 도구 모음과 통계 표시줄 ============
  batchQuery: '일괄 조회',
  addApiKey: 'API Key 추가',
  totalCount: 'API Key {count}개',
  normalCount: '정상 {count}',
  errorCount: '이상 {count}',
  filteringCount: '필터 {count}개 적용 중',
  filterTitle: '필터 조건',
  filter: '필터',
  group: '그룹',
  refreshingCount: 'API Key {count}개의 사용량/크레딧을 새로 고치는 중...',
  refreshing: '사용량/크레딧을 새로 고치는 중...',
  refreshUsage: '사용량/크레딧 새로 고침{suffix}',
  restoreCount: '휴지통에서 복원({count}개)',
  batchActions: '일괄 작업({count}개)',
  batchTest: '일괄 상태 확인',
  batchModels: '모델 일괄 가져오기',
  batchNote: '메모 일괄 설정',
  batchGroup: '그룹 일괄 설정',
  removePermanentCount: '영구 삭제({count}개)',
  removeCount: '삭제({count}개)',
  selectedCount: '{count}개 선택됨',

  // ============ 빈 상태 ============
  trashNoMatch: '휴지통에 조건에 맞는 Key가 없습니다',
  trashEmpty: '휴지통이 비어 있습니다',
  backToList: 'API Key 목록으로 돌아가기',
  noMatch: '일치하는 Key가 없습니다',
  noKeys: '아직 API Key가 없습니다. 먼저 추가하세요',

  // ============ 휴지통, 메모, 삭제 ============
  movedToTrash: 'API Key {count}개를 휴지통으로 이동했습니다',
  movedOutOfTrash: 'API Key {count}개를 휴지통에서 복원했습니다',
  batchNoteSet: 'Key {count}개에 메모를 설정했습니다',
  batchNoteCleared: 'Key {count}개의 메모를 지웠습니다',
  noteSaved: '메모를 저장했습니다',
  editNoteTitle: '메모 편집',
  notePlaceholder: '비워 두면 메모 없음',
  batchNotePlaceholder: '예: 로컬 게이트웨이 / 관찰 중 / 특정 채널',
  deleted: '삭제했습니다',
  deletePermanentTitle: 'API Key 영구 삭제',
  deleteTitle: 'API Key 삭제',
  deletePermanentContent: '{name}을(를) 영구 삭제할까요? 삭제 후에는 복구할 수 없습니다.',
  deleteContent: '{name}을(를) 삭제할까요? 이 작업은 되돌릴 수 없습니다. 먼저 휴지통으로 옮길 수도 있습니다.',
  selectKeyFirst: '먼저 API Key를 선택하세요',
  deletedCount: '{count}개를 삭제했습니다{failed}',
  deletedFailedSuffix: ' ({count}개 실패)',
  deleteManyPermanentTitle: 'API Key {count}개 영구 삭제',
  deleteManyTitle: 'API Key {count}개 삭제',
  deleteManyPermanentContent: '삭제 후에는 복구할 수 없습니다.',
  deleteManyContent:
    '삭제 후에는 복구할 수 없습니다. 인수 중 사용 중인 현재 Key는 보호되어 삭제되지 않습니다. 먼저 휴지통으로 옮길 수도 있습니다.',
  fullKeyCopied: '전체 API Key를 복사했습니다',
  addKeyFirst: '먼저 API Key를 추가하세요',

  // ============ 오른쪽 클릭 메뉴 ============
  menuSetNote: '메모 설정',
  menuSetGroup: '그룹 설정',
  menuListModels: '사용 가능한 모델 조회',
  menuTrash: '휴지통으로 이동',
  menuRemove: '이 API Key 삭제',
  menuRestore: '휴지통에서 복원',
  menuRemovePermanent: '영구 삭제',
  menuRemoveSelectedPermanent: '선택한 API Key 영구 삭제({count}개)',
  menuRemoveSelected: '선택한 API Key 삭제({count}개)',
  menuWithCount: '{label}({count}개)',
  listModelsQueryFailed: '사용 가능한 모델을 조회하지 못했습니다',

  // ============ 게이트웨이 켜기/끄기, Key 전환 ============
  keyWithNote: '{note} ({key})',
  enableGatewayFailed: '게이트웨이를 켜지 못했습니다: {error}',
  gatewayNotEnabledTitle: 'API Key 게이트웨이가 꺼져 있습니다',
  enableGatewayTitle: 'API Key 게이트웨이 켜기',
  disableGatewayTitle: 'API Key 게이트웨이 끄기',
  confirmSelectContent:
    '{name}(으)로 전환하려면 먼저 게이트웨이를 켜야 합니다. 켜면 Kiro IDE의 AI 요청 엔드포인트가 로컬 게이트웨이로 전환됩니다.',
  confirmEnableContent:
    '켜면 Kiro IDE의 AI 요청 엔드포인트가 로컬 게이트웨이로 전환되고, 목록 맨 위의 첫 번째 API Key를 사용합니다: {name}',
  confirmDisableContent: '끄면 Kiro IDE의 AI 요청 인수를 중지하고 공식 엔드포인트를 복원합니다.',
  enableAndUseKey: '게이트웨이를 켜고 이 API Key 사용',

  // ============ 재시작 안내 ============
  takeoverEnabledTitle: 'API Key 인수를 켰습니다',
  takeoverDisabledTitle: 'API Key 인수를 껐습니다',
  keySwitchedTitle: '현재 API Key를 전환했습니다',
  switchedTo: '{name}(으)로 전환했습니다. 이후 게이트웨이 요청은 즉시 이 Key를 사용합니다.',
  newApiKey: '새 API Key',
  gatewayDisabledNeedRestart:
    'API Key 게이트웨이를 껐습니다. 복원된 공식 엔드포인트를 다시 불러오려면 Kiro IDE를 재시작해야 합니다.',
  gatewayDisabledRestored: 'API Key 게이트웨이를 껐습니다. Kiro IDE의 공식 엔드포인트가 복원되었습니다.',
  gatewayEnabledWithKey: '게이트웨이를 켜고 {name}을(를) 현재 API Key로 설정했습니다.',
  gatewayEnabled: 'API Key 게이트웨이를 켰습니다.',
  enabledNeedRestart: '{text} 로컬 게이트웨이 엔드포인트를 불러오려면 Kiro IDE를 재시작해야 합니다.',
  enabledMayRestart: '{text} 현재 IDE 세션이 다시 연결되지 않으면 재시작한 후 계속 사용하세요.',
  restartLeadKey: '자격 증명 전환이 완료되었습니다.',
  restartLeadDisabled: 'Kiro IDE의 AI 요청 엔드포인트가 공식 서비스로 복원되었습니다.',
  restartLeadEnabled: 'Kiro IDE의 AI 요청 엔드포인트가 로컬 API Key 게이트웨이로 설정되었습니다.',
  restartTipKey: '게이트웨이는 현재 Key를 실시간으로 읽습니다. 재시작하면 IDE의 현재 세션이 다시 연결됩니다.',
  restartTipGateway:
    '이미 실행 중인 Kiro IDE는 이전 엔드포인트를 캐시하고 있을 수 있습니다. 설정이 완전히 적용되도록 지금 재시작하는 것을 권장합니다.',
  restartLater: '나중에 직접 재시작',
  restartNow: '지금 Kiro IDE 재시작',
  restartIdeFailed: 'Kiro IDE를 재시작하지 못했습니다',

  // ============ 다른 로컬 게이트웨이와의 충돌 ============
  conflictTitle: 'Kiro IDE가 다른 로컬 게이트웨이에 인수되어 있습니다',
  conflictLead:
    'Kiro IDE의 AI 요청 엔드포인트가 현재 아래 로컬 주소를 가리키고 있습니다. 다른 게이트웨이나 유사한 도구가 인수 중입니다:',
  conflictWarning:
    '강제 인수하면 이 포트를 사용하는 로컬 프로세스를 종료하고 엔드포인트를 이 앱의 게이트웨이로 다시 씁니다.',
  conflictWarningDesc:
    '다른 도구의 인수는 즉시 해제됩니다. Kiro IDE 확장 프로그램으로 실행 중이라면 확장 프로세스도 함께 종료되므로 이후 IDE를 재시작하는 것을 권장합니다.',
  conflictPorts: '충돌 포트: {ports}',
  listSeparator: ', ',
  unrecognized: '확인 불가',
  appGatewayPorts: '이 앱의 게이트웨이 포트: KRS {krs} / CPS {cps}',
  forceTakeover: '강제 종료 후 인수',
  forceTakeoverFailed: '강제 인수에 실패했습니다: {error}',
  forceTakeoverDone: 'Kiro IDE의 AI 요청 엔드포인트를 강제로 인수했습니다',

  // ============ 사용량 새로 고침 ============
  syncDone: '구독과 한도를 동기화했습니다',
  skipInvalidCount: '자격 증명이 무효한 API Key {count}개',
  skipExhaustedCount: '한도를 모두 사용한 API Key {count}개',
  clauseSeparator: ', ',
  allSkipped: '모두 건너뛰었습니다: {reasons}',
  nothingToRefresh: '새로 고칠 API Key가 없습니다',
  refreshSkippedSuffix: ', 건너뜀 {count}',
  refreshDone: '사용량 새로 고침 완료: 성공 {success}, 실패 {failed}{skipped}',
  refreshAborted: '사용량 새로 고침 중단됨: 성공 {success}, 실패 {failed}{skipped}',

  // ============ 대화상자: 리전 변경, 일괄 조회, 게이트웨이 구성 ============
  regionTitle: '리전 변경',
  region: '리전',
  regionChangeWarning:
    '리전을 변경하면 이 Key에 캐시된 구독, 한도, 크레딧 기록이 지워지며 다시 동기화해야 합니다.',
  regionRequired: '리전을 선택하거나 입력하세요',
  regionChanged: '리전을 {region}(으)로 변경하고 한도를 다시 동기화했습니다',
  batchQueryFields: 'API Key, 이메일, 메모',
  batchQueryPlaceholder: 'ksk_xxxxxxxx\na@gmail.com\n메모의 키워드',
  configTitle: '게이트웨이 구성',
  krsPort: 'KRS 포트(생성 플레인)',
  cpsPort: 'CPS 포트(컨트롤 플레인)',
  portHint:
    '기본 포트를 유지하는 것을 권장합니다. 포트는 1024–65535 사이의 정수여야 하며 KRS와 CPS는 같을 수 없습니다.',
  configSaved: '게이트웨이 구성을 저장했습니다'
} satisfies Namespace<'keys'>

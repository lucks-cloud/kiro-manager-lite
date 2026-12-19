// 한국어 · app：应用外壳与杂项：导航、标题栏、路由标题、主页、关于页、App.vue、utils/、composables/、stores/update 与 refreshLog
import type { Namespace } from '../types'
export default {
  // ============ 내비게이션 및 라우트 제목 ============
  navHome: '홈',
  navAccounts: '계정 관리',
  navAccountsCount: '계정 관리 ({count}개)',
  navKeys: 'API Key 관리',
  navKeysCount: 'API Key 관리 ({count}개)',
  navProxy: 'LLM 게이트웨이',
  navProxyLocal: '로컬 프록시',
  navProxyRelay: 'API 프록시',
  navTools: '도구',
  navLogs: '로그',
  navSettings: '설정',
  navAbout: '정보',
  themeLightMode: '라이트 모드',
  themeDarkMode: '다크 모드',
  backHome: '홈으로 돌아가기',
  newVersionBadge: '새 버전',
  sidebarExpand: '사이드바 펼치기',
  sidebarCollapse: '사이드바 접기',

  // ============ 제목 표시줄: 백그라운드 작업 ============
  taskImportValidation: '일괄 가져오기 검증 중',
  taskKeyRefresh: '계정 토큰 갱신 중',
  taskUsageRefresh: '계정 사용량 및 크레딧 새로 고침 중',
  taskFullRefresh: '계정 토큰 및 크레딧 새로 고침 중',
  taskApiKeyUsageRefresh: 'API Key 사용량 새로 고침 중',
  taskViewResult: '이번 새로 고침 결과 보기',
  taskAborting: '중지하는 중…',
  taskAbort: '중지',
  abortRefreshTitle: '이번 새로 고침을 중지할까요?',
  abortRefreshContent:
    '{task}, {done}/{total} 완료. 중지하면 남은 계정은 이번에 새로 고치지 않으며, 이미 새로 고친 결과는 유지됩니다.',
  abortKeyRefreshTitle: '이번 API Key 새로 고침을 중지할까요?',
  abortKeyRefreshContent:
    '{done}/{total} 완료. 중지하면 남은 API Key는 이번에 새로 고치지 않으며, 이미 새로 고친 결과는 유지됩니다.',

  // ============ 제목 표시줄: 현재 계정 / API Key ============
  viewAccountDetail: '클릭하여 계정 상세 정보 보기',
  ideAccount: 'IDE: {account}',
  ideNoMatch: 'IDE와 일치하는 계정 없음',
  cliAccount: 'Kiro CLI: {account}',
  cliNoMatch: 'Kiro CLI와 일치하는 계정 없음',
  redetect: '다시 감지',
  currentApiKey: '현재 API Key: {key}',
  gatewayDetecting: 'API Key 게이트웨이 확인 중',
  currentApiKeyPending: '현재 API Key: {key} (IDE 요청으로 확인 대기 중)',
  gatewayNoKey: '게이트웨이가 IDE를 인계받았지만 API Key가 선택되지 않았습니다',
  selectedKeyTakeoverError: '선택한 API Key: {key}; IDE 인계 상태 이상',
  gatewayNotTakenOver: 'API Key 게이트웨이가 켜져 있지만 IDE 엔드포인트가 인계되지 않았습니다',
  gatewayOff: 'API Key 게이트웨이가 꺼져 있습니다',

  // ============ App.vue: 종료 확인 ============
  quitTitle: 'Kiro Manager Lite 종료',
  quitContent: '종료하면 자동 새로 고침과 IDE 자동 연장이 모두 중지되고 트레이 아이콘도 함께 닫힙니다.',
  quitOk: '종료',

  // ============ utils/format ============
  never: '없음',
  statusNormal: '정상',
  statusExpired: '만료됨',
  statusError: '이상',
  statusBanned: '정지됨',
  statusUnchecked: '미확인',

  // ============ utils/ui ============
  labelValue: '{label}: {value}',
  confirmDeleteOk: '삭제',
  moveToTrash: '휴지통으로 이동',
  useApiKeyTitle: '이 API Key 사용 (현재 키로 설정)',
  useApiKeyContent: '{label}을(를) 사용하고 현재 API Key로 설정할까요?',
  useApiKeyOk: '현재 키로 설정',

  // ============ utils/tray ============
  tokenMinutesLeft: '{count}분 남음',
  tokenHoursLeft: '{count}시간 남음',
  trayNoActive: '로그인된 계정이 없습니다',
  trayRefreshed: '현재 계정 정보를 새로 고쳤습니다',
  refreshFailed: '새로 고침 실패',
  trayNoUsable: '전환할 수 있는 정상 계정이 없습니다',
  trayNoOther: '전환할 수 있는 다른 계정이 없습니다',
  traySwitched: '{email}(으)로 전환했습니다. Kiro IDE를 다시 시작하면 적용됩니다',
  switchFailed: '전환 실패',

  // ============ utils/groups, batchRun, batchQuery, freshAccount ============
  groupNameEmpty: '그룹 이름을 입력하세요',
  groupNameExists: '그룹 "{name}"이(가) 이미 있습니다',
  batchAborted: '중지됨',
  batchAborting: '중지하는 중입니다. 진행 중인 요청이 돌아오기를 기다리는 중…',
  batchQueryResult: '키워드 {count}개 일괄 조회: {hits}개 결과 있음',
  batchQueryResultMissing: '키워드 {count}개 일괄 조회: {hits}개 결과 있음, {missing}개 찾을 수 없음',
  refreshTokenFailed: '토큰 갱신 실패: {error}',

  // ============ utils/appInfo ============
  appTagline:
    'Kiro 다중 계정 / API Key 관리 · Kiro IDE / CLI / Crew 빠른 로그인 · 로컬 프록시 및 클라이언트 연동 · 로컬 게이트웨이 및 호출 통계 · 토큰/크레딧 자동 새로 고침 · 도구 · 내장 비공개 브라우저 · 트레이 상주',

  // ============ utils/listSort ============
  sortCreatedAt: '추가 시간',
  sortEmail: '이메일 알파벳순',
  sortUsage: '사용률',
  sortUsedCredits: '사용 크레딧',
  sortRemainingCredits: '남은 크레딧',
  sortRecent30: '최근 30분 크레딧 사용량',
  sortRecent60: '최근 1시간 크레딧 사용량',
  sortRecentDay: '최근 24시간 크레딧 사용량',
  sortReset: '초기화까지 남은 일수',
  sortToken: 'Token 유효 기간',
  sortDesc: '내림차순',
  sortAsc: '오름차순',
  sortLabel: '{field} · {dir}',

  // ============ composables/useChatTest ============
  chatTestDefaultPrompt: '당신의 정확한 모델 이름과 현재 정확한 시간을 출력해 주세요!',
  chatTestInputRequired: '보낼 내용을 입력하세요',
  chatTestModelRequired: '모델을 선택하세요',
  chatTestFirstByte: '첫 응답 {ms} ms',
  chatTestTotalTime: '총 소요 {ms} ms',
  chatTestChars: '총 {count}자',
  chatTestThinkingChars: '사고 {count}자',

  // ============ composables/useListSelection ============
  batchScopeSuffix: ' ({count}개)',

  // ============ 홈 ============
  homeWelcome: '{greeting}, Kiro Manager Lite에 오신 것을 환영합니다',
  greetNight: '밤이 깊었네요',
  greetMorning: '좋은 아침입니다',
  greetForenoon: '좋은 아침입니다',
  greetNoon: '안녕하세요',
  greetAfternoon: '좋은 오후입니다',
  greetEvening: '좋은 저녁입니다',
  homeStatTotal: '자격 증명 총수',
  homeStatAccounts: '계정 수',
  homeStatKeys: 'API Key 수',
  homeAccountQuota: '계정 한도 통계',
  homeKeyQuota: 'API Key 한도 통계',
  quotaNounAccount: '계정',
  quotaNounKey: 'API Key',
  homeInUse: '현재 사용 중',
  homeCardKeyTitle: 'Kiro API Key (게이트웨이)',
  homeIdeEmpty: 'Kiro IDE에 로그인된 계정이 관리 중인 계정이 아닙니다',
  homeCliEmpty: 'Kiro CLI / Crew에 관리 중인 계정으로 로그인되어 있지 않습니다',
  homeKeyEmpty: '로컬 게이트웨이가 꺼져 있거나 아직 API Key를 선택하지 않았습니다',
  goAccounts: '계정 관리로 이동',
  goKeys: 'API Key 관리로 이동',
  tokenUnknown: 'Token 알 수 없음',
  tokenExpired: 'Token 만료됨',
  tokenMinutes: 'Token {count}분',
  tokenHours: 'Token {count}시간',
  groupTagTitle: '그룹: {name}',
  ideInUse: 'IDE 사용 중',
  cliInUse: 'CLI 사용 중',
  gatewayInUse: '게이트웨이 사용 중',
  usageUpdatedAt: '사용량 및 크레딧 업데이트: {time}',
  subscriptionDaysLeft: '구독 {days}일 남음',
  tierUnknown: '등급 알 수 없음',
  notSynced: '아직 동기화되지 않음',
  quotaResetInDays: '한도 {days}일 후 초기화',
  quotaResetUnknown: '초기화 시간 알 수 없음',
  homeCardViewDetail: '{name} 상세 정보 보기',
  homeCardNote: '메모: {note}',
  quotaBasedOn: '유효한 {noun} {count}개 기준',
  quotaTotal: '총 한도',
  quotaUsed: '사용됨',
  quotaAvailable: '사용 가능 한도',
  quotaUsageRate: '사용률',
  quotaProgress: '전체 사용 진행률',
  quotaOverWarning:
    '{noun} {count}개의 사용 크레딧이 현재 한도를 초과했습니다(합계 {excess}). 대부분 요금제 하향 때문이며, 사용 가능 한도는 0으로 계산합니다',
  quotaEmpty: '한도가 있는 {noun}이(가) 아직 없습니다',

  // ============ 정보 ============
  aboutVersion: '버전 {version}',
  aboutCheckUpdate: '업데이트 확인',
  aboutChangelog: '변경 로그',
  aboutJumpVersion: '버전으로 이동',
  aboutChangelogFailed: '변경 로그를 불러오지 못했습니다',
  aboutJoinGroup: '커뮤니티 참여',
  aboutVersionInfo: '버전 정보',
  aboutAppVersion: '앱 버전',
  aboutPlatform: '플랫폼',
  aboutTechStack: '기술 스택',
  aboutIntroTitle: '이 앱에 대하여',
  aboutIntroText:
    '이 앱은 Electron + Vue 3 + TypeScript로 개발되었으며 Windows, macOS, Linux를 지원합니다. 모든 계정 데이터는 암호화되어 이 기기에 저장되며 어떤 서버에도 업로드되지 않습니다.',
  aboutFeatures: '주요 기능',
  colon: ':',
  featureAccountsName: '다중 계정 관리',
  featureAccountsDesc:
    'Google / GitHub / Builder ID / Enterprise SSO 온라인 로그인, OIDC 자격 증명, 로컬 로그인 상태 읽기 등 다섯 가지 추가 방식. 검색, 다중 조건 필터(총 크레딧 및 남은 크레딧 포함), 정렬과 일괄 작업이 수천 개 계정에서도 매끄럽습니다',
  featureKeysName: 'API Key 관리',
  featureKeysDesc:
    'ksk_로 시작하는 Kiro API Key를 관리하고 리전별 한도 동기화, 상태 확인, 크레딧 기록 조회를 지원합니다. 계정 자격 증명으로 API Key를 직접 발급할 수 있으며 일괄 생성도 가능합니다',
  featureGroupsName: '그룹 및 표시',
  featureGroupsDesc:
    '계정과 API Key가 하나의 사용자 지정 그룹을 공유하며, 카드·컴팩트 카드·목록 세 가지 보기를 전환할 수 있고 선택이 기억됩니다',
  featureQuickLoginName: '빠른 로그인',
  featureQuickLoginDesc:
    '클릭 한 번으로 계정을 Kiro IDE에 기록하고(저장 전에 profileArn을 실제로 검증하며 IDE 자동 재시작 가능), Kiro CLI와 Kiro Crew에도 클릭 한 번으로 로그인합니다. 로그인 전에 로컬 설치 여부를 먼저 확인합니다',
  featureRefreshName: '새로 고침 및 연장',
  featureRefreshDesc:
    '토큰과 크레딧은 각각의 일정에 따라 자동으로 새로 고치며, IDE 현재 계정의 Token은 만료되기 전에 자동으로 연장해 저장하므로 로그아웃되지 않습니다',
  featureChatTestName: '스트리밍 상태 확인',
  featureChatTestDesc:
    '실제 대화로 상태를 확인합니다. 모델 검색과 하위 메뉴의 추론 수준 선택을 지원하며, 공식 서버로 보낸 모든 요청과 원본 응답을 확인할 수 있습니다',
  featureSubscriptionName: '구독 및 공식 사이트',
  featureSubscriptionDesc:
    '구독 상태와 가입 가능한 요금제 확인, Stripe 청구 페이지 열기, 구독 링크 일괄 생성. 내장 비공개 브라우저로 로그인 없이 Kiro 공식 사이트 관리 화면에 들어갑니다',
  featureProxyName: '로컬 프록시',
  featureProxyDesc:
    '계정 풀 또는 API Key 풀을 OpenAI / Anthropic / Gemini 호환 API로 변환합니다. 라운드 로빈 선택, 실패 시 다른 계정으로 재시도, 웹 검색 대행을 지원하며 요청 로그와 키별 사용량 통계를 제공합니다',
  featureClientsName: '클라이언트 연동',
  featureClientsDesc:
    'Claude Code, Codex, Cursor, VS Code 등 12개 CLI·데스크톱 클라이언트에 클릭 한 번으로 설정을 기록합니다. 기록 전에 전체 백업하며 클릭 한 번으로 복원할 수 있습니다',
  featureGatewayName: '로컬 게이트웨이',
  featureGatewayDesc:
    'Kiro IDE의 AI 요청을 지정한 API Key로 인계하며, 실행 중에도 언제든 키를 바꿀 수 있습니다. 실제 요청 기준으로 요청 수, 성공률, 크레딧을 집계하고 호출 기록을 다시 볼 수 있습니다. 선택적으로 오류 시 자동 이어 받기를 켜면 상태 코드, 횟수, 간격에 따라 재시도합니다',
  featureUsageName: '사용량 및 기록',
  featureUsageDesc: '새로 고칠 때마다 크레딧 변화를 기록하며 추세 그래프, 상세 표, Excel 내보내기를 제공합니다',
  featureImportExportName: '가져오기 / 내보내기',
  featureImportExportDesc:
    '카드 코드, JSON, CSV, TXT를 서로 변환할 수 있으며, 여러 파일을 한 번에 가져오거나 나누어 압축 파일로 내보낼 수 있습니다',
  featureToolsName: '도구',
  featureToolsDesc:
    'AI 작업 자동 승인, 머신 ID 초기화 및 복원, Kiro UA 헤더 버전(공식 실제 조합으로 Kiro IDE / AWS SDK 버전 전환), 아웃바운드 도메인 통계, 출구 IP 및 웹사이트 연결 확인',
  featurePrivacyName: '개인정보 가리기',
  featurePrivacyDesc:
    '이메일, 닉네임, API Key, 메모, 그룹 태그를 클릭 한 번으로 가립니다. 계정과 API Key별로 가릴 항목을 따로 선택할 수 있어 스크린샷과 화면 녹화도 안심입니다',
  featureLogsName: '로그',
  featureLogsDesc: '메인 프로세스와 화면 로그를 하나의 타임라인에 표시하며, 수준·분류·키워드·시간으로 필터링하고 내보낼 수 있습니다',
  featureSettingsName: '개인 설정',
  featureSettingsDesc:
    '테마와 강조 색상, 좌우 / 상하 레이아웃, 컨트롤 크기, 네트워크 프록시(HTTP / SOCKS5), 내장 브라우저 지역, 예약 백업 및 초기화',
  featureUpdateName: '앱 내 업데이트',
  featureUpdateDesc:
    '새 버전을 앱 안에서 바로 다운로드하고 SHA-256을 검증한 뒤 설치합니다. 다운로드 진행률을 표시하며 언제든 취소할 수 있습니다',
  featureDesktopName: '데스크톱 경험',
  featureDesktopDesc:
    '시스템 트레이 상주(현재 계정 보기, 새로 고침, 계정 전환), 닫기 동작 설정, 사용자 지정 프로토콜 실행, 단일 인스턴스 잠금',
  aboutAuthor: '제작자',
  aboutAuthorAvatar: '제작자 아바타',
  aboutGithubHome: 'GitHub 프로필',
  aboutSponsor: '후원하기',
  aboutSponsorText: '이 프로젝트는 무료 오픈 소스입니다. 도움이 되었다면 제작자에게 커피 한 잔 사 주세요. 전적으로 자율입니다.',
  sponsorWechat: 'WeChat',
  sponsorAlipay: 'Alipay',
  aboutSponsorQrAlt: '{name} 결제 QR 코드',
  aboutCredits: '감사의 말 및 라이선스',
  aboutCreditsText:
    '이 프로젝트는 AGPL-3.0 라이선스로 공개된 오픈 소스입니다. 먼저 길을 연 다음 오픈 소스 프로젝트에 감사드립니다. 이 프로젝트는 이들을 바탕으로 배우고 참고하여 다시 구현했습니다:',
  creditAccountManager: 'Kiro 다중 계정 관리자. 이 프로젝트 계정 관리 API 구현의 출처입니다(AGPL-3.0)',
  creditKiroGo: 'Kiro 계정을 OpenAI / Anthropic 호환 API로 변환하는 Go 서비스',
  creditKiroRs: 'Rust로 작성된 Anthropic Claude API 호환 프록시로, 요청을 Kiro API로 변환합니다',
  creditNewApi: '모델, 앱, 에이전트를 연결하는 AI 게이트웨이',
  creditSub2api: '구독 할당량을 배분·관리하는 AI API 게이트웨이 플랫폼',
  creditKiro: 'Kiro 공식 저장소',
  aboutCheckEmpty: '유효한 버전 확인 결과를 받지 못했습니다. 잠시 후 다시 시도하세요',
  aboutChecking: '업데이트 확인 중',
  aboutCheckingDetail: 'GitHub에 연결하여 최신 버전을 가져오는 중입니다. 잠시 기다려 주세요…',
  aboutCheckFailed: '업데이트 확인 실패',
  aboutCheckFailedDetail: '잠시 후 다시 시도하거나 프로젝트 페이지에서 최신 버전을 직접 다운로드하세요.',
  aboutUpToDate: '최신 버전입니다',
  aboutCurrentVersion: '현재 버전 v{version}',
  aboutCheckingFooter: '확인 중입니다. 닫지 마세요…',
  aboutRecheck: '다시 확인',
  aboutManualUpdate: '직접 업데이트',
  aboutGotIt: '확인',
  aboutGroupTitle: '사용자 커뮤니티',
  aboutGroupQrAlt: 'QQ 그룹 QR 코드',
  aboutGroupTip: 'QQ로 스캔하여 그룹에 참여하세요'
} satisfies Namespace<'app'>

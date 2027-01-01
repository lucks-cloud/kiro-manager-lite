// 한국어 · settings: 설정 화면 views/SettingsView.tsx
import type { Namespace } from '../types'
export default {
  appearanceTitle: '인터페이스 및 표시',
  language: '표시 언어',
  languageSystem: '시스템 설정 따르기 ({name})',
  languageHint:
    '변경 즉시 적용됩니다. "시스템 설정 따르기"는 OS의 기본 언어를 사용하며, 목록에 없으면 English로 표시합니다',

  // 인터페이스 및 표시
  themeMode: '테마',
  themeAuto: '자동',
  themeLight: '라이트',
  themeDark: '다크',
  themeModeHint: '인터페이스 테마를 선택합니다. "자동"은 시스템의 라이트 / 다크 설정을 따릅니다',
  primaryColor: '테마 색상',
  colorViolet: '보라색',
  colorSkyBlue: '하늘색',
  colorCyan: '청록색',
  colorEmerald: '비취색',
  colorAmber: '호박색',
  colorSakura: '벚꽃색',
  colorVermilion: '주홍색',
  primaryColorHint: '버튼, 링크, 선택 상태에 쓰이는 강조 색상을 선택합니다',
  layoutMode: '레이아웃',
  layoutSide: '사이드바',
  layoutTop: '상단 바',
  layoutModeHint: '사이드바는 내비게이션을 왼쪽에, 상단 바는 창 상단에 두어 콘텐츠 영역이 더 넓어집니다',
  fontMode: '글꼴',
  fontSans: '고딕체',
  fontSerif: '명조체',
  radiusMode: '모서리 둥글기',
  componentSize: '컨트롤 크기',
  sizeDefault: '기본 크기',
  sizeLarge: '큰 크기',
  privacyMode: '개인정보 가리기',
  privacyModeHint: '목록과 상세 정보에서 이메일, 닉네임, API Key 등 개인정보를 가립니다',
  usagePrecision: '크레딧 소수 2자리',

  // 자동 갱신의 다음 실행
  nextRefreshOff: '꺼짐, 자동으로 실행되지 않음',
  nextRefreshRunning: '이번 회차 실행 중…',
  countdownMinutes: '{minutes}분 {seconds}초 후',
  countdownSeconds: '{seconds}초 후',
  nextRefreshAt: '다음 갱신 {time} ({countdown})',

  // 계정 갱신과 API Key 갱신 공용
  taskManager: '작업 관리',
  autoRefreshUsage: '사용량 자동 갱신',
  skipExhausted: '소진 시 건너뛰기',
  autoRefreshTrashed: '휴지통 자동 갱신',
  autoRefreshTrashedHint: '위에서 해당 항목의 자동 갱신도 켜야 합니다. 수동 갱신에는 영향을 주지 않습니다.',
  creditUsageLabel: '크레딧 사용량',
  usageApi: '사용량 API',
  usageApiRest: 'REST (q.*.amazonaws.com)',
  usageApiRestRecommended: 'REST (q.*.amazonaws.com, 권장)',
  usageApiCbor: 'CBOR (app.kiro.dev 포털)',
  usageApiManagementRecommended: '관리 API (management.*.kiro.dev, 권장)',
  usageRefreshInterval: '사용량 갱신 간격',
  concurrency: '동시 실행 수',
  throttle: '빈도 제한',
  throttleRule: '{count} 갱신할 때마다 {wait} 대기 후 계속',
  throttleCountUnit: '개',
  throttleHint: '대기를 0으로 하면 제한하지 않습니다',
  confirmBeforeDelete: '삭제 전 확인',

  // 계정 갱신
  accountRefreshTitle: '계정 갱신',
  autoRefreshKey: '토큰 자동 갱신',
  autoRefreshKeyHint: '30분 안에 만료되는 계정만 갱신해 불필요한 Refresh Token 교체를 피합니다',
  proactiveRenewal: 'IDE 사전 갱신',
  proactiveRenewalHint:
    'IDE 활성 계정의 token이 ~15분 남으면 미리 refresh해서 Kiro IDE가 직접 refresh하지 않도록 합니다',
  autoRefreshUsageHint:
    '아래 사용량 갱신 간격과 동시 실행 수에 따라 계정의 크레딧 사용량과 구독 정보를 주기적으로 가져옵니다',
  refreshKeyLabel: '토큰',
  skipExhaustedCredits: '크레딧 잔량',
  skipExhaustedHint:
    '크레딧을 모두 사용한 계정은 켜 둔 항목을 갱신하지 않고, 한도 초기화 시간이 되면 자동으로 재개합니다. IDE 현재 계정의 토큰은 그대로 갱신합니다',
  keyRefreshInterval: '토큰 갱신 간격',
  keyRefreshIntervalHint: '곧 만료될 토큰을 확인하는 주기',
  usageRefreshIntervalHint: '크레딧 사용량과 구독 정보를 가져오는 주기',
  concurrencyHint: '동시 실행 수가 너무 높으면 속도 제한을 받기 쉽습니다',
  accountTipScope:
    '토큰 자동 갱신은 30분 안에 만료되는 계정만 처리합니다. 사용량 자동 갱신은 차단된 계정과 자격 증명이 유효하지 않은 계정을 건너뜁니다. 둘 다 가장 오래 확인하지 않은 계정부터 갱신하며, 속도는 동시 실행 수와 위의 빈도 제한으로 정해집니다.',
  accountTipSkipExhausted:
    '"소진 시 건너뛰기"의 "토큰"과 "크레딧 잔량" 스위치는 자동 갱신과 계정을 선택하지 않은 전체 갱신에 적용되며, 사용한 크레딧이 총 한도에 도달했고 아직 초기화 시간이 되지 않은 계정만 대상입니다. 초과 요금을 켠 계정은 소진으로 보지 않습니다. 둘 다 켜면 이런 계정은 통째로 건너뜁니다. "토큰과 크레딧"을 함께 갱신할 때 하나만 켜져 있으면 다른 항목만 갱신합니다. 선택한 계정의 갱신이나 카드의 개별 갱신은 영향을 받지 않으므로, 구독을 업그레이드하거나 한도를 추가한 뒤에는 수동으로 한 번 갱신하세요.',
  accountTipIdeAccount:
    'IDE에 현재 로그인된 계정에는 "소진 시 건너뛰기"의 "토큰" 스위치가 적용되지 않습니다. 저장된 자격 증명이 무효가 되지 않도록 평소처럼 토큰을 갱신합니다. 크레딧 사용량만 갱신할 때도 조회 과정에서 만료된 토큰을 한 번 자동으로 갱신할 수 있습니다.',
  accountTipLanes:
    '토큰 갱신과 사용량 갱신은 각자의 채널과 타이머로 동작해 동시에 진행할 수 있으며, 같은 계정이 양쪽에서 동시에 갱신되지는 않습니다.',
  accountTipManyAccounts:
    '계정이 많으면 사용량 갱신 간격을 늘리는 것이 좋습니다. 전체 사용량 조회 요청 수는 계정 수에 비례해 늘어납니다.',
  accountTipStartup:
    '시작할 때 마지막 갱신 후 간격이 지났다면 바로 갱신을 시작합니다. 진행 상황과 빈도 제한 대기 카운트다운은 상단 진행 표시줄에 나타나며 언제든 중지할 수 있습니다.',
  accountTipOverlap:
    '사용량 갱신 시각에 이전 사용량 갱신(자동 또는 수동)이 아직 끝나지 않았으면 이번 회차는 건너뛰고 다음 간격으로 미루므로 두 회차가 겹치지 않습니다. 토큰 갱신 시각에 이전 토큰 갱신이 끝나지 않았으면 끝나는 즉시 이어서 실행합니다.',
  accountTipThrottle:
    '빈도 제한은 수동·자동 토큰 갱신과 사용량 갱신 모두에 적용되며 동시 실행 수와는 무관합니다. 설정한 개수만큼 갱신하면 진행 중인 요청이 모두 돌아온 뒤 일시 정지합니다. 작업 회차마다 따로 셉니다.',
  accountTipMissedRounds:
    '창을 트레이로 최소화했거나 컴퓨터가 절전에서 깨어난 뒤 놓친 회차는 자동으로 다시 실행되므로 창을 다시 열 필요가 없습니다.',
  accountTipProactiveRenewal:
    '사전 갱신은 IDE에서 현재 활성화된 계정 하나에만 타이머를 유지하며, 갱신에 성공하면 디스크에 다시 쓰고 화면을 새로 고칩니다. 그 계정이 더 이상 IDE 현재 계정이 아니면 자동으로 멈추고 IDE 자체에 맡깁니다.',

  // API Key 갱신
  apiKeyRefreshTitle: 'API Key 갱신',
  apiKeyAutoRefreshUsageHint: 'API Key의 구독 유형과 크레딧 사용량을 주기적으로 동기화합니다. 기본으로 켜져 있습니다',
  apiKeySkipExhaustedHint: '크레딧을 모두 사용한 API Key는 사용량을 갱신하지 않고, 한도 초기화 시간이 되면 자동으로 재개합니다',
  apiKeyUsageRefreshIntervalHint: '기본값은 5분마다 동기화',
  apiKeyConcurrencyHint: '배치마다 동시에 동기화하는 API Key 수입니다. 너무 높으면 속도 제한을 받기 쉽습니다',
  apiKeyConfirmBeforeDeleteHint: 'API Key를 삭제하기 전에 확인 창을 띄웁니다',
  apiKeyTipStartup:
    '처음 켰거나 마지막 동기화 후 간격이 지났다면 앱 시작 후 자동으로 한 회차를 실행합니다. 진행 상황과 대기 카운트다운은 상단 진행 표시줄에 나타나며 언제든 중지할 수 있습니다.',
  apiKeyTipOrder: '자동 동기화는 가장 오래 확인하지 않은 Key부터 갱신하며, 자격 증명이 무효한 Key는 건너뜁니다.',
  apiKeyTipUsageApi:
    '세 가지 사용량 API는 같은 한도를 반환합니다. 관리 API는 Kiro IDE가 API Key를 쓸 때 사용하는 API로, 기본값입니다. REST는 Key가 속한 리전만 조회할 수 있고, CBOR는 웹 포털을 거칩니다. REST나 CBOR를 선택했을 때 API가 거부하면(400 / 401 / 403) 자동으로 관리 API로 다시 조회합니다.',
  apiKeyTipSkipExhausted:
    '"소진 시 건너뛰기"는 자동 동기화와 선택하지 않은 상태의 전체 갱신에 적용됩니다. 사용한 크레딧이 총 한도에 도달했고 아직 초기화 시간이 되지 않은 Key는 건너뜁니다. 선택한 Key의 갱신이나 카드의 개별 갱신은 영향을 받지 않으므로, 구독을 업그레이드하거나 한도를 추가한 뒤에는 수동으로 한 번 갱신하세요.',
  apiKeyTipThrottle:
    '빈도 제한은 수동·자동 동기화 모두에 적용되며 동시 실행 수와는 무관합니다. 설정한 개수만큼 갱신하면 진행 중인 요청이 모두 돌아온 뒤 일시 정지합니다. 실행 시각에 이전 회차가 끝나지 않았으면 이번 회차는 건너뛰고 다음 간격으로 미룹니다.',
  apiKeyTipMissedRounds: '창을 트레이로 최소화했거나 컴퓨터가 절전에서 깨어난 뒤 놓친 회차는 자동으로 다시 실행됩니다.',
  apiKeyTipFailure: '동기화에 실패하면 마지막으로 성공한 구독과 한도를 유지하고 오류 상태만 업데이트합니다.',

  // 네트워크 프록시
  proxyTitle: '네트워크 프록시',
  proxyEnabled: '프록시 사용',
  proxyUrl: '프록시 주소',
  proxySaved: '프록시 주소를 저장했습니다',
  testConnection: '연결 테스트',
  proxySaveFailed: '프록시 주소를 저장하지 못했습니다. 다시 시도해 주세요.',
  proxyTestTitle: '프록시 연결 테스트',
  proxyTestHint: '저장된 프록시만 사용하며 프록시 사용 설정은 변경하지 않습니다.',
  proxyTimeout: '한 번 자동으로 다시 시도했지만 연결 시간이 초과되었습니다',
  proxyIpRateLimited: '테스트 사이트의 요청 한도 초과',
  proxyIpForbidden: '테스트 사이트에서 접근을 거부했습니다',
  proxyTipFormat:
    'http / https / socks5 / socks5h를 지원하며 사용자 이름과 비밀번호를 포함할 수 있습니다(예: socks5h://사용자 이름:비밀번호@호스트:포트). 프로토콜을 생략하면 http로 처리합니다(예: 127.0.0.1:7890).',
  proxyTipProxied:
    '프록시를 거치는 요청: 계정 토큰 갱신, 크레딧 사용량과 구독 조회, 온라인 로그인, 계정과 API Key의 상태 확인 대화, API Key 사용량 동기화, API Key 신청, 로컬 프록시의 업스트림 전달, 웹 검색, 네트워크 진단, 앱 업데이트 확인 및 다운로드.',
  proxyTipDirect: 'API Key 게이트웨이는 채팅을 업스트림에 직접 전송합니다. 모델 목록 조회는 클라우드 설정을 따릅니다. 내장 브라우저는 시스템 프록시를 사용합니다.',
  proxyTipFallback:
    '스위치를 끄거나 주소를 비워 두면 API 요청은 환경 변수 HTTPS_PROXY / HTTP_PROXY를 사용하고, 둘 다 없으면 직접 연결합니다.',
  proxyTipSocks:
    'socks5와 socks5h는 동작이 같습니다. 대상 도메인은 모두 프록시가 확인하며 로컬에서는 DNS 조회를 하지 않습니다. 사용자 이름이나 비밀번호에 @ : / 같은 특수 문자가 있으면 먼저 URL 인코딩하세요(예: @는 %40).',
  proxyTipApply: '저장하면 바로 적용되며 재시작할 필요가 없습니다. 실제 출구 IP는 "도구 → 네트워크 진단"에서 확인할 수 있습니다.',

  cloudTitle: '클라우드를 통한 사용 가능한 모델 조회 및 테스트 대화',
  cloudEnabled: '클라우드 사용',
  cloudConfirmTitle: '활성화 안내',
  cloudAcknowledge: '확인 후 활성화',
  cloudScope: '모델 조회와 앱 내 상태 확인 창의 테스트 대화만 아래 클라우드 주소를 사용합니다. 계정 및 API Key를 로컬에서 검증한 후 사용 가능한 모델을 자동으로 조회합니다.',
  cloudReconfirm: '현재 주소를 수정하거나 삭제하면 중계가 꺼집니다. 다시 활성화할 때 주소와 모드를 확인하세요.',
  cloudToggleFailed: '클라우드 설정을 변경하지 못했습니다. 현재 주소를 확인한 후 다시 시도하세요.',
  cloudUrl: '클라우드 주소',
  cloudInvalid: 'HTTPS 주소를 입력하세요. 포트는 지정할 수 있지만 인증 정보, 경로, 매개변수는 제외하세요.',
  cloudSaved: '클라우드 주소를 저장했습니다',
  cloudSaveFailed: '클라우드 주소를 저장하지 못했습니다',
  cloudConnected: '클라우드를 통해 Kiro에 연결했습니다({ms}ms)',
  cloudFailed: 'Kiro에 연결할 수 없습니다. 네트워크를 확인하거나 다른 주소를 사용하세요.',
  cloudAddressCheckFailed: '주소 검증에 실패했습니다. 이 주소에 중계 또는 직접 연결 서비스가 올바르게 배포되었는지 확인하세요.',
  cloudOfficial: '공식',
  cloudRelay: '중계',
  cloudDirect: '직접 연결',
  cloudRelayHint: '중계는 이중 TLS를 사용합니다. 앱은 HTTPS로 중계 서버에 연결한 다음 터널 안에서 Kiro 또는 AWS와 직접 TLS 연결을 설정하며, 중계 서버는 암호화된 데이터만 전달합니다.',
  cloudDirectHint: '직접 연결 모드는 HTTPS와 AES-256-GCM을 사용합니다. 서버는 요청을 복호화하여 토큰, API Key 및 테스트 대화를 읽을 수 있습니다. 신뢰할 수 있는 서비스만 사용하세요.',
  cloudCustom: '사용자 지정',
  cloudAdd: '클라우드 주소 추가',
  cloudEdit: '클라우드 주소 편집',
  cloudEditHint: '연결 테스트에 성공하면 기존 주소가 새 주소로 바뀝니다.',
  cloudDelete: '클라우드 주소 삭제',
  cloudDeleteConfirm: '사용자 지정 주소 {url}을(를) 삭제하시겠습니까?',
  cloudDeleteActive: '현재 사용 중인 주소입니다. 삭제하면 클라우드 기능이 꺼지고 시스템 기본 주소 {url}(으)로 돌아갑니다.',
  cloudDeleted: '클라우드 주소를 삭제했습니다',
  cloudDeleteFailed: '클라우드 주소를 삭제할 수 없습니다',
  cloudDuplicate: '이미 등록된 주소입니다. 목록에서 선택하세요.',
  cloudTesting: '연결 테스트 중',
  cloudAddHint: '연결 테스트에 성공하면 주소가 목록에 추가됩니다. 목록에서 선택하고 확인하여 활성화하세요.',
  cloudPurpose:
    '모델 조회 및 앱 내 테스트 대화에 클라우드를 사용합니다. 계정이나 API Key 추가 및 가져오기 후의 모델 조회에도 적용됩니다. {guide}',
  cloudGuide: '두 모드 안내와 배포 가이드 보기',
  cloudHint: '주소를 선택하고 확인하면 주소가 저장되고 클라우드가 활성화됩니다. 사용자 지정 옆의 추가를 눌러 자체 중계 서버를 추가할 수 있습니다.',
  cloudPrivacy: '로그인, 자격 증명 검증, 정기 토큰 갱신 및 사용량 조회는 로컬 네트워크를 사용합니다. 로컬 프록시 및 API Key 게이트웨이의 모델 조회에는 이 설정을 적용하며 외부 클라이언트 대화는 항상 로컬 네트워크를 사용합니다.',

  // 내장 브라우저
  browserTitle: '내장 브라우저',
  browserLocale: '브라우저 지역',
  browserLocaleCustom: '사용자 지정…',
  browserLocaleApplyHint: '앱을 재시작할 필요가 없습니다. 열려 있는 페이지는 새로고침하면 적용됩니다.',
  customLocaleTag: '사용자 지정 태그',
  customLocalePlaceholder: '예: zh-Hant-HK',
  customLocaleCurrent: '저장된 설정: {locale}',
  browserTipScope:
    '내장 브라우저와 팝업 창에 적용됩니다. 지역 설정은 기본 언어를 지정하며, 표시할 통화는 각 사이트에서 결정합니다.',
  browserTipSearch:
    '드롭다운에서 지역 이름이나 언어 태그로 검색할 수 있습니다. "사용자 지정"을 선택하면 임의의 BCP 47 태그를 입력할 수 있습니다.',
  browserTipApply:
    '저장하면 새 요청의 Accept-Language 헤더와 새 페이지에서 인식하는 브라우저 언어에 선택한 지역이 반영됩니다.',
  browserTipIndependent: '이 앱 자체의 표시 언어는 바뀌지 않으며, 계정이 속한 AWS 리전에도 영향을 주지 않습니다.',
  browserTimeZone: '브라우저 시간대',
  browserZoneSystem: '시스템 시간대 사용',
  browserZoneFixed: '사용자 지정 시간대',
  browserZoneSearch: '주요 도시 또는 IANA 시간대 이름으로 검색하거나, 사용자 지정을 선택해 직접 입력하세요.',
  browserZoneInvalid: 'Asia/Seoul 등 유효한 IANA 시간대 이름을 입력하세요.',
  browserZoneSaveFailed: '브라우저 시간대를 저장하지 못했습니다. 다시 시도하세요.',
  browserZoneTip: '브라우저는 기본적으로 시스템 시간대를 따릅니다. 시간대를 변경하면 내장 브라우저와 팝업에만 적용되며 컴퓨터 시간은 바뀌지 않습니다.',
  zoneShanghai: '상하이',
  zoneHongKong: '홍콩',
  zoneTaipei: '타이베이',
  zoneTokyo: '도쿄',
  zoneSeoul: '서울',
  zoneSingapore: '싱가포르',
  zoneHoChiMinh: '호찌민',
  zoneLosAngeles: '로스앤젤레스',
  zoneDenver: '덴버',
  zoneChicago: '시카고',
  zoneNewYork: '뉴욕',
  zoneLondon: '런던',
  zoneParis: '파리',
  zoneBerlin: '베를린',
  zoneSydney: '시드니',

  // 일괄 가져오기
  importTitle: '일괄 가져오기',
  importConcurrency: '동시 실행 수',
  importConcurrencyHint: '동시에 검증하는 계정 수입니다. 너무 크면 API 속도 제한에 걸릴 수 있습니다',
  importTipRange:
    '권장 범위는 10-100입니다. 너무 크면 "검증 실패"가 대량으로 생길 수 있고, 너무 작으면 가져오기가 느려집니다.',
  importTipBatches: '수천 건을 가져올 때도 이 동시 실행 수로 나누어 검증하며, 모든 요청을 한꺼번에 보내지 않습니다.',
  importTipIndependent: '"계정 갱신"의 동시 실행 수와는 별개이며 서로 영향을 주지 않습니다.',

  // 시스템 트레이
  trayTitle: '시스템 트레이',
  trayEnabled: '트레이 사용',
  trayEnabledHint: '시스템 트레이에 아이콘을 표시합니다',
  closeAction: '닫기 버튼 동작',
  closeActionHint: '닫기 버튼을 클릭했을 때의 동작',
  closeAsk: '매번 묻기',
  closeMinimize: '트레이로 최소화',
  closeQuit: '앱 종료',
  trayTipClick: '트레이 아이콘을 클릭하면 빠른 패널이 열리고 두 번 클릭하면 기본 창이 표시됩니다.',
  trayTipRightClick: '마우스 오른쪽 버튼을 클릭하면 계정 새로 고침, 계정 전환, 이메일 복사 또는 앱 종료를 할 수 있습니다.',
  trayTipMenu: '패널에는 로그인한 IDE, CLI 및 Crew 계정만 표시됩니다. 계정을 선택하면 세부 정보가 열립니다.',

  // 데이터 관리
  dataTitle: '데이터 관리',
  dataDir: '데이터 폴더',
  importExport: '가져오기/내보내기',
  exportData: '데이터 내보내기',
  importData: '데이터 가져오기',
  resetData: '초기화',
  backupScope: '계정, Kiro API Key, 계정과 API Key의 사용량 기록, 로컬 프록시의 API Key',
  dataTipExportScope: '내보내는 내용: {scope}. 설정 항목, 리버스 프록시 수신 설정 등은 포함되지 않습니다.',
  dataTipPlaintext:
    '평문 .json 파일로 내보내며 계정 자격 증명과 각종 API Key가 들어 있습니다. 안전하게 보관하고 다른 사람에게 보내지 마세요.',
  dataTipImport:
    '이 앱에서 내보낸 .json 파일만 가져올 수 있으며, 이 기기의 해당 계정, API Key, 사용량 기록, 리버스 프록시 API Key를 교체하고 나머지 데이터는 그대로 둡니다. 완료되면 앱이 자동으로 재시작됩니다. 백업 폴더의 파일도 바로 가져올 수 있습니다.',
  dataTipReset:
    '초기화는 먼저 이 앱이 바꾼 외부 설정(머신 ID, Kiro IDE 엔드포인트, AI 작업 자동 승인, 기록한 데스크톱 agent)을 되돌린 다음, 모든 데이터, 로그, 기록과 백업 폴더를 지워 처음 설치한 상태로 만듭니다. 완료되면 앱이 자동으로 재시작됩니다.',
  exportFailed: '내보내기 실패',
  exported: '데이터를 내보냈습니다',
  readBackupFailed: '백업을 읽지 못했습니다',
  importAccounts: '계정 {count}개',
  importApiKeys: 'Kiro API Key {count}개',
  importProxyKeys: '리버스 프록시 API Key {count}개',
  importUsageHistory: '사용량 기록',
  listSeparator: ', ',
  importExportedAt: '내보낸 시간: {time}',
  importExportedAtVersion: '내보낸 시간: {time} (v{version})',
  importIncludes: '포함: {items}',
  importNothing: '가져올 수 있는 내용 없음',
  importReplaceNote:
    '파일에 포함된 부분은 이 기기의 해당 데이터를 교체하고, 포함되지 않은 부분과 설정 등 다른 데이터는 그대로 유지됩니다. 완료되면 앱이 자동으로 재시작됩니다.',
  importNewerSchema:
    '이 파일은 더 새로운 버전의 앱에서 만들어졌습니다. 이 버전이 인식하는 부분은 그대로 가져오고 나머지는 무시합니다.',
  importOk: '가져오고 재시작',
  importFailed: '가져오기 실패',
  resetContent:
    '모든 계정, API Key, 설정, 로컬 프록시 설정과 리버스 프록시 API Key, 로그, 기록, 백업 폴더의 모든 백업을 삭제해 처음 설치한 상태로 만듭니다.',
  resetIrreversible: '이 작업은 되돌릴 수 없으며, 완료되면 앱이 자동으로 재시작됩니다.',
  resetOk: '초기화 확인',
  resetFailed: '초기화 실패',

  // 예약 백업
  backupTitle: '예약 백업',
  backupEnabledHint: '켜면 아래 주기에 따라 조용히 백업하며, 내용은 "데이터 내보내기"와 완전히 같습니다',
  backupCycle: '실행 주기',
  backupHourUnit: '시',
  backupMinuteUnit: '분',
  monthDay: '{day}일',
  backupNextRun: '· 다음 실행 {time}',
  backupKeep: '보관 개수',
  backupKeepPrefix: '최신',
  backupKeepSuffix: '개',
  backupKeepHint: '초과한 오래된 백업은 다음 백업 후 자동으로 삭제됩니다',
  backupDir: '백업 폴더',
  backupStatus: '마지막 백업: {last} · 현재 {count}개',
  backupLastError: '({error})',
  backupNever: '아직 백업한 적 없음',
  backupLastFailed: '{time} (실패)',
  backupNow: '지금 백업',
  openBackupDir: '백업 폴더 열기',
  backupFailed: '백업 실패',
  backupFailedReason: '백업 실패: {error}',
  backupDone: '백업 폴더에 백업했습니다',
  backupTipContent:
    '백업 파일은 "데이터 내보내기"와 완전히 같으며(평문 .json) 자격 증명도 들어 있으니 안전하게 보관하세요.',
  backupTipMissed:
    '앱이 꺼져 있거나 컴퓨터가 절전 중일 때 놓친 백업은 다음 시작이나 절전 해제 후 한 번만 보충하며, 놓친 횟수만큼 반복하지 않습니다.'
} satisfies Namespace<'settings'>

// 한국어 · accountIo：账号的导入 / 导出 / 字段选择 / Kiro 工具检测 / 批量生成 API Key
import type { Namespace } from '../types'

export default {
  // ============ 两个导入弹窗共用 ============
  kindFullBackup: '전체 백업',
  kindCredentialItems: '자격 증명 항목',
  noValidCredentials: '유효한 자격 증명을 찾지 못했습니다. 형식을 확인하세요',
  exportFailed: '내보내기 실패',
  failedExported: '실패한 계정 {count}개를 내보냈습니다',
  failedFilename: 'kiro-failed-{stamp}-{count}개.json',
  retryFailed: '실패 항목 재시도',
  exportFailedJson: '실패 항목 JSON 내보내기',
  rowWaiting: '가져오기 대기 중',
  rowImporting: '가져오는 중',
  rowImported: '가져옴',
  rowSkipped: '건너뜀',
  importFinished: '가져오기 완료',
  importEmpty: '일치하는 항목이 없습니다',
  noEmail: '이메일 미제공',
  startImport: '가져오기 시작',

  // ============ ImportAccountsFileModal ============
  importFileTitle: '파일에서 계정 가져오기',
  kindUnparsable: '해석할 수 없음',
  fileAlreadyAdded: '{name}은(는) 이미 목록에 있습니다',
  fileEmpty: '파일 내용이 비어 있습니다',
  filesStillReading: '아직 읽는 중인 파일이 있습니다. 잠시 기다려 주세요',
  addFilesFirst: '가져올 파일을 먼저 추가하세요',
  fileCountTag: '파일 {files}개 · 총 {count}건',
  dropTitle: '클릭하여 선택하거나 파일을 여기로 끌어다 놓으세요',
  dropHint:
    '여러 파일을 한 번에 선택할 수 있으며 목록 순서대로 가져옵니다. 지원 형식: 전체 백업 JSON, 간소화 JSON, 카드 키 TXT, CSV',
  fileMeta: '{kind} · {count}건 · {size}',
  reading: '읽는 중…',
  skipTag: '건너뜀',
  fileCredentialHint:
    '자격 증명 항목은 가져올 때 온라인으로 검증하고 사용량을 가져옵니다. 동시 실행 수 {concurrency} (설정에서 변경 가능)',
  startImportFiles: '가져오기 시작 (파일 {count}개)',

  // ============ ImportAccountsTextModal ============
  importTextTitle: '텍스트를 붙여넣어 계정 가져오기',
  textPlaceholder:
    '다음 형식 중 하나를 지원합니다:\n\n' +
    '1) 카드 키: 이메일----비밀번호----RefreshToken----ClientId----ClientSecret----로그인 방식\n' +
    '2) 간소화 JSON 배열: [{ "email": "a@b.c", "refreshToken": "...", "provider": "BuilderId" }]\n' +
    '3) 이 앱에서 내보낸 전체 JSON (사용량, 구독 스냅샷 포함)\n' +
    '4) CSV (헤더 행 포함) / TXT (이메일,RefreshToken,닉네임,로그인 방식)',
  pasteFirst: '가져올 내용을 먼저 붙여넣으세요',
  detectedAs: '인식된 형식: {kind}',
  itemCount: '총 {count}건',
  textCredentialHint:
    '· 가져올 때 온라인으로 검증하고 사용량을 가져옵니다. 동시 실행 수 {concurrency} (설정에서 변경 가능)',

  // ============ ExportAccountsModal ============
  exportTitle: '계정 내보내기',
  scopeSelected: '선택한 {count}개',
  scopeAll: '전체 {count}개',
  noFieldsChecked: '선택한 필드가 없습니다',
  formatJsonDesc: '전체 데이터로, 가져오기에 사용할 수 있으며 Kiro Manager Lite와 완벽하게 호환됩니다.',
  formatOidc: '간소화 JSON (호환성 높음)',
  formatOidcDesc: '주요 Kiro 계정 관리 도구와 호환되며, 일괄 추가에 붙여넣을 수도 있습니다.',
  formatKami: '카드 키',
  formatCsvDesc: '{fields}, Excel 호환',
  formatClipboard: '클립보드',
  checkAtLeastOneField: '내보낼 필드를 하나 이상 선택하세요',
  noAccountsToExport: '내보낼 계정이 없습니다',
  copiedAccounts: '계정 {count}개를 클립보드에 복사했습니다',
  exportedAccounts: '계정 {count}개를 내보냈습니다',
  zipExported: '계정 {count}개를 압축 파일로 내보냈습니다',
  splitExported: '계정 {count}개를 개별 파일로 나누어 내보냈습니다',
  zipDoneWithFiles: '{text} (파일 {count}개)',
  includeCredentials: '자격 증명 포함',
  includeCredentialsHint: 'Token 등 민감한 데이터가 포함되며, 전체 가져오기에 사용할 수 있습니다',
  fixedCredentialsWarning:
    '이 형식에는 Token 등 자격 증명이 항상 포함됩니다. 내보낸 파일은 안전하게 보관하고 공개된 곳에 업로드하지 마세요.',
  copyToClipboard: '클립보드에 복사',
  copyToClipboardCount: '클립보드에 복사 ({count}개)',
  exportCount: '내보내기 ({count}개)',
  exportAsZip: '압축 파일로 내보내기',
  splitExport: '계정별로 나누어 내보내기',

  // ============ ExportFieldPicker ============
  fieldsTitle: '내보낼 필드',
  fieldsHint: '{count}개 선택됨 · 클릭하여 선택, 길게 눌러 끌어서 순서 변경',
  restoreDefault: '기본값 복원',
  fieldViewOnlyTip: '보기 전용이며 가져올 때는 읽지 않습니다',
  fieldViewOnly: '보기용',

  // ============ KiroToolsCheckModal / utils/kiroToolsCheck ============
  shellTerminal: '터미널',
  cliWinNote: '공식 사이트 첫 페이지의 curl … | bash는 macOS / Linux용입니다. Windows에서는 위 명령을 사용하세요.',
  crewWinNote: '공식 사이트 다운로드 페이지에서 Kiro Crew Windows 설치 프로그램을 내려받아 설치하세요.',
  detectFailed: 'kiro-cli 설치 상태를 확인하지 못했습니다',
  titleLoginAll: '모두 로그인 (Kiro IDE + Kiro CLI)',
  titleLoginCli: 'Kiro CLI 로그인 (KiroCrew 포함)',
  cliLoginFailed: 'Kiro CLI 로그인 실패',
  initNote:
    '안내에 따라 브라우저에서 아무 계정으로나 로그인하면 됩니다. 로그인한 뒤 돌아와 "다시 확인"을 누르고, 사용할 계정을 기록하세요.',
  guideInstallCli: 'kiro-cli 설치',
  guideInstallCliAfter: '설치한 뒤 돌아와 "다시 확인"을 누르세요.',
  guideInitCli: 'kiro-cli 초기화',
  guideInstallCrew: 'Kiro Crew 설치 (선택)',
  commandCopied: '명령을 복사했습니다',
  openDirFailed: '폴더를 열지 못했습니다',
  loggingInAll: 'Kiro IDE에 로그인하고 kiro-cli 자격 증명을 기록하는 중…',
  loggingInCli: 'Token을 갱신하고 kiro-cli 자격 증명을 기록하는 중…',
  detecting: '이 컴퓨터에 kiro-cli와 Kiro Crew가 설치되어 있는지 확인하는 중…',
  detectFailedTitle: '설치 확인 실패',
  skipDetectContinue: '확인을 건너뛰고 로그인 계속',
  tipCliMissing:
    'Kiro CLI에 로그인하려면 먼저 이 컴퓨터에 kiro-cli를 설치해야 합니다. KiroCrew도 kiro-cli를 통해 로그인합니다.',
  tipNeedsInit:
    'kiro-cli는 설치되어 있지만 아직 한 번도 실행되지 않아 이 컴퓨터에 자격 증명 저장소가 없습니다. 아래 방법으로 한 번 로그인해 초기화하세요.',
  tipReady:
    'kiro-cli가 설치되어 있어 바로 로그인할 수 있습니다. Kiro Crew는 선택 사항이며, 설치하면 같은 로그인 계정을 자동으로 사용합니다.',
  statusNotInstalled: '미설치',
  statusNotInitialized: '초기화 안 됨',
  statusInstalled: '설치됨',
  cliRequired: 'kiro-cli (필수)',
  crewOptional: 'Kiro Crew (선택)',
  runIn: '{shell}에서 실행:',
  copyCommand: '명령 복사',
  openWebsite: '공식 사이트 열기',
  recheckInstalled: '설치 완료, 다시 확인',
  recheckInitialized: '초기화 완료, 다시 확인',
  continueLoginAll: '모두 로그인 계속',
  continueLoginCli: 'Kiro CLI 로그인 계속',

  // ============ BatchCreateApiKeyModal ============
  batchApiKeyTitle: 'API Key 일괄 생성',
  batchApiKeyAlert:
    '목록 순서대로 계정마다 API Key를 하나씩 생성하며, 한 계정이 실패해도 나머지 계정에는 영향이 없습니다. 전체 Key는 이번 한 번만 표시되므로 생성 후 복사하거나 API Key 관리에 추가하세요.',
  apiKeyNamePlaceholder: '키 이름 (비워 두면 각각 무작위로 생성)',
  apiKeyCreateFailed: '생성 실패',
  apiKeyCopied: 'API Key를 복사했습니다',
  apiKeysCopied: 'API Key {count}개를 복사했습니다',
  unsavedCloseTitle: '생성한 API Key를 아직 저장하지 않았습니다. 닫을까요?',
  unsavedCloseContent:
    '닫으면 전체 API Key를 다시 확인할 수 없습니다. 먼저 모두 복사하거나 API Key 관리에 추가하세요.',
  closeAnyway: '그래도 닫기',
  totalAccounts: '계정 {count}개',
  statOk: '성공 {count}',
  statFail: '실패 {count}',
  statPending: '미생성 {count}',
  generatingProgress: '생성 중 {current}/{total}',
  rowPending: '생성 대기',
  rowRunning: '생성 중',
  rowDone: '생성됨',
  copyApiKey: 'API Key 복사',
  copyAllCount: '모두 복사 ({count})',
  addToApiKeys: 'API Key 관리에 추가',
  aborting: '중지하는 중',
  abort: '중지',
  retryFailedItems: '실패 항목 재시도',
  startGenerate: '생성 시작'
} satisfies Namespace<'accountIo'>

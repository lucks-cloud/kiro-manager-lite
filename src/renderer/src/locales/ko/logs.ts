// 한국어 · logs：系统日志页 views/LogsView.tsx
import type { Namespace } from '../types'
export default {
  rangeAll: '전체 기간',
  rangeLast5Minutes: '최근 5분',
  rangeLastHour: '최근 1시간',
  rangeLast6Hours: '최근 6시간',
  rangeLast24Hours: '최근 24시간',
  limitRows: '{n}행',
  limitRowsK: '{n}K행',
  allCategories: '모든 분류',
  searchPlaceholder: '메시지, 분류로 검색…',
  allLevels: '전체 {count}',

  followOff: '자동 따라가기가 꺼져 있습니다. 클릭하면 켜집니다',
  followPaused: '자동 따라가기 켜짐, 위로 스크롤하는 동안 일시 정지',
  followOn: '최신 로그 자동 따라가기',
  downloadFiltered: '현재 필터 결과 다운로드',
  openLogDir: '로그 폴더 열기',
  clearLogs: '로그 비우기',

  meta: '{matched}건 일치, 최신 {shown}건 표시',
  metaLimitHint: '(오른쪽 위에서 행 수 상한을 바꿀 수 있습니다)',
  noMatch: '현재 필터와 일치하는 로그가 없습니다',
  empty: '아직 로그가 없습니다',
  backToLatest: '최신으로',

  loadFailed: '로그를 읽지 못했습니다',
  exportFailed: '내보내기 실패',
  exportEmpty: '현재 필터에 내보낼 로그가 없습니다',
  saveFailed: '저장 실패',
  exported: '로그를 내보냈습니다',
  clearTitle: '로그 비우기',
  clearContent: '디스크에 보관된 로그 조각도 함께 삭제되며, 되돌릴 수 없습니다.',
  clearFailed: '비우기 실패',
  cleared: '로그를 비웠습니다'
} satisfies Namespace<'logs'>

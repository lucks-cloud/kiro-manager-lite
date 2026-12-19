// Tiếng Việt · logs：系统日志页 views/LogsView.tsx
import type { Namespace } from '../types'
export default {
  rangeAll: 'Mọi thời gian',
  rangeLast5Minutes: '5 phút gần đây',
  rangeLastHour: '1 giờ gần đây',
  rangeLast6Hours: '6 giờ gần đây',
  rangeLast24Hours: '24 giờ gần đây',
  limitRows: '{n} dòng',
  limitRowsK: '{n}K dòng',
  allCategories: 'Mọi danh mục',
  searchPlaceholder: 'Tìm theo thông điệp, danh mục…',
  allLevels: 'Tất cả {count}',

  followOff: 'Đã tắt tự động theo dõi, bấm để bật',
  followPaused: 'Đã bật tự động theo dõi, tạm dừng khi cuộn lên xem',
  followOn: 'Tự động theo dõi nhật ký mới nhất',
  downloadFiltered: 'Tải kết quả lọc hiện tại',
  openLogDir: 'Mở thư mục nhật ký',
  clearLogs: 'Xóa sạch nhật ký',

  meta: 'Khớp {matched} dòng, hiển thị {shown} dòng mới nhất',
  metaLimitHint: '(có thể chỉnh giới hạn số dòng ở góc trên bên phải)',
  noMatch: 'Không có nhật ký nào khớp với bộ lọc hiện tại',
  empty: 'Chưa có nhật ký',
  backToLatest: 'Mới nhất',

  loadFailed: 'Không đọc được nhật ký',
  exportFailed: 'Xuất thất bại',
  exportEmpty: 'Bộ lọc hiện tại không có nhật ký để xuất',
  saveFailed: 'Lưu thất bại',
  exported: 'Đã xuất nhật ký',
  clearTitle: 'Xóa sạch nhật ký',
  clearContent: 'Các phân đoạn nhật ký đã lưu trữ trên đĩa cũng sẽ bị xóa. Thao tác này không thể hoàn tác.',
  clearFailed: 'Xóa sạch thất bại',
  cleared: 'Đã xóa sạch nhật ký'
} satisfies Namespace<'logs'>

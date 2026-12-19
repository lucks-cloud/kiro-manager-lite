// Tiếng Việt · keys：API Key 管理页 views/KeysView.vue 与 stores/keys.ts
import type { Namespace } from '../types'

export default {
  // ============ stores/keys.ts ============
  trashFailed: 'Không thể chuyển vào thùng rác',
  restoreFailed: 'Không thể khôi phục từ thùng rác',
  addFailed: 'Thêm thất bại',
  importFailed: 'Nhập thất bại',
  saveFailed: 'Lưu thất bại',
  setRegionFailed: 'Không thể đổi khu vực',
  deleteFailed: 'Xóa thất bại',
  setNoteFailed: 'Không thể đặt ghi chú',
  saveGroupsFailed: 'Không thể lưu nhóm',
  setGroupFailed: 'Không thể đặt nhóm',
  switchFailed: 'Chuyển thất bại',
  listModelsFailed: 'Không lấy được danh sách mô hình',
  syncFailed: 'Đồng bộ thất bại',
  usageSyncBusy: 'Đang đồng bộ mức sử dụng API Key, vui lòng chờ',
  inspectConflictFailed: 'Không kiểm tra được trạng thái tiếp quản',
  operationFailed: 'Thao tác thất bại',
  saveConfigFailed: 'Không thể lưu cấu hình',
  detectFailed: 'Phát hiện thất bại',

  // ============ Thẻ gateway ============
  takeoverTitle: 'Tiếp quản bằng API Key',
  statusRunning: 'Đang chạy',
  statusStarting: 'Đang khởi động',
  statusOff: 'Chưa bật',
  endpointsHijackedTip:
    'Kiro IDE đã đổi lại endpoint trong settings.json, ứng dụng đã tự động ghi lại về gateway cục bộ. Nếu thông báo này không biến mất trong thời gian dài, hãy kiểm tra xem tệp có ghi được không.',
  endpointsHijacked: 'Endpoint bị ghi đè, đã tự động khôi phục',
  currentKey: 'Hiện tại: {name}',
  noKeySelected: 'Chưa chọn Key',
  gatewayHint:
    'API Key không thay thế tài khoản đăng nhập IDE; sau khi bật, chỉ hạn mức yêu cầu AI được chuyển sang Key hiện tại. Cổng mặc định là KRS 19830 / CPS 19831.',
  enableGateway: 'Bật gateway',
  disableGateway: 'Tắt gateway',
  configLocked: 'Tắt tiếp quản để thay đổi',
  gatewayPorts: 'Cổng gateway cục bộ',
  autoRetry: 'Tự động tiếp tục khi gateway lỗi',
  autoRetryOn: 'Tự động tiếp tục khi gateway lỗi (đã bật)',
  autoRetryOff: 'Tự động tiếp tục khi gateway lỗi (chưa bật)',

  // ============ Phiên bản không hỗ trợ gateway cục bộ ============
  unsupportedTitle: 'Phiên bản Kiro hiện tại không hỗ trợ gateway cục bộ',
  unsupportedDetected: 'Phát hiện Kiro {version}, phiên bản này không hỗ trợ gateway cục bộ.',
  unsupportedUpgrade: 'Vui lòng nâng cấp Kiro lên 0.12.xxx trở lên rồi sử dụng.',
  unsupportedDesc:
    'Phát hiện Kiro {version}, phiên bản này không hỗ trợ gateway cục bộ. Vui lòng nâng cấp Kiro lên 0.12.xxx trở lên rồi sử dụng.',
  unknownVersion: '(phiên bản không rõ)',
  goDownload: 'Tải phiên bản mới →',
  goDownloadOfficial: 'Tải phiên bản mới nhất từ Trang chủ Kiro →',
  gotIt: 'Đã hiểu',

  // ============ Phạm vi tìm kiếm ============
  scopeAll: 'Tìm kiếm thông minh',
  scopeAllPlaceholder: 'Tìm API Key / email / ghi chú',
  scopeKeyPlaceholder: 'Chỉ tìm API Key',
  scopeEmailPlaceholder: 'Chỉ tìm email',
  scopeNotePlaceholder: 'Chỉ tìm ghi chú',

  // ============ Thanh công cụ và thống kê ============
  batchQuery: 'Tra cứu hàng loạt',
  addApiKey: 'Thêm API Key',
  totalCount: 'Tổng {count} API Key',
  normalCount: 'Bình thường {count}',
  errorCount: 'Bất thường {count}',
  filteringCount: 'Đang lọc {count} điều kiện',
  filterTitle: 'Điều kiện lọc',
  filter: 'Lọc',
  group: 'Nhóm',
  refreshingCount: 'Đang làm mới mức sử dụng/credits của {count} API Key...',
  refreshing: 'Đang làm mới mức sử dụng/credits...',
  refreshUsage: 'Làm mới mức sử dụng/credits{suffix}',
  restoreCount: 'Khôi phục từ thùng rác ({count})',
  batchActions: 'Thao tác hàng loạt ({count})',
  batchTest: 'Kiểm tra hoạt động hàng loạt',
  batchModels: 'Lấy mô hình hàng loạt',
  batchNote: 'Đặt ghi chú hàng loạt',
  batchGroup: 'Đặt nhóm hàng loạt',
  removePermanentCount: 'Xóa vĩnh viễn ({count})',
  removeCount: 'Xóa ({count})',
  selectedCount: 'Đã chọn {count}',

  // ============ Trạng thái trống ============
  trashNoMatch: 'Không có Key nào phù hợp trong thùng rác',
  trashEmpty: 'Thùng rác trống',
  backToList: 'Quay lại danh sách API Key',
  noMatch: 'Không có Key phù hợp',
  noKeys: 'Chưa có API Key, vui lòng thêm trước',

  // ============ Thùng rác, ghi chú, xóa ============
  movedToTrash: 'Đã chuyển {count} API Key vào thùng rác',
  movedOutOfTrash: 'Đã khôi phục {count} API Key từ thùng rác',
  batchNoteSet: 'Đã đặt ghi chú cho {count} Key',
  batchNoteCleared: 'Đã xóa ghi chú của {count} Key',
  noteSaved: 'Đã lưu ghi chú',
  editNoteTitle: 'Sửa ghi chú',
  notePlaceholder: 'Để trống nếu không có ghi chú',
  batchNotePlaceholder: 'Ví dụ: Gateway cục bộ / Đang theo dõi / Kênh nào đó',
  deleted: 'Đã xóa',
  deletePermanentTitle: 'Xóa vĩnh viễn API Key',
  deleteTitle: 'Xóa API Key',
  deletePermanentContent: 'Xóa vĩnh viễn {name}? Sau khi xóa sẽ không thể khôi phục.',
  deleteContent: 'Xóa {name}? Thao tác này không thể hoàn tác; bạn cũng có thể chuyển vào thùng rác trước.',
  selectKeyFirst: 'Vui lòng chọn API Key trước',
  deletedCount: 'Đã xóa {count}{failed}',
  deletedFailedSuffix: ', thất bại {count}',
  deleteManyPermanentTitle: 'Xóa vĩnh viễn {count} API Key',
  deleteManyTitle: 'Xóa {count} API Key',
  deleteManyPermanentContent: 'Sau khi xóa sẽ không thể khôi phục.',
  deleteManyContent:
    'Sau khi xóa sẽ không thể khôi phục; Key hiện tại đang dùng để tiếp quản sẽ được bảo vệ và không bị xóa. Bạn cũng có thể chuyển vào thùng rác trước.',
  fullKeyCopied: 'Đã sao chép toàn bộ API Key',
  addKeyFirst: 'Vui lòng thêm API Key trước',

  // ============ Menu chuột phải ============
  menuSetNote: 'Đặt ghi chú',
  menuSetGroup: 'Đặt nhóm',
  menuListModels: 'Xem mô hình khả dụng',
  menuTrash: 'Chuyển vào thùng rác',
  menuRemove: 'Xóa API Key này',
  menuRestore: 'Khôi phục từ thùng rác',
  menuRemovePermanent: 'Xóa vĩnh viễn',
  menuRemoveSelectedPermanent: 'Xóa vĩnh viễn API Key đã chọn ({count})',
  menuRemoveSelected: 'Xóa API Key đã chọn ({count})',
  menuWithCount: '{label} ({count})',
  listModelsQueryFailed: 'Không truy vấn được mô hình khả dụng',

  // ============ Bật/tắt gateway, chuyển Key ============
  keyWithNote: '{note} ({key})',
  enableGatewayFailed: 'Bật gateway thất bại: {error}',
  gatewayNotEnabledTitle: 'Gateway API Key chưa bật',
  enableGatewayTitle: 'Bật gateway API Key',
  disableGatewayTitle: 'Tắt gateway API Key',
  confirmSelectContent:
    'Cần bật gateway trước khi chuyển sang {name}. Sau khi bật, endpoint yêu cầu AI của Kiro IDE sẽ chuyển sang gateway cục bộ.',
  confirmEnableContent:
    'Sau khi bật, endpoint yêu cầu AI của Kiro IDE sẽ chuyển sang gateway cục bộ và dùng API Key đầu tiên ở đầu danh sách: {name}',
  confirmDisableContent:
    'Sau khi tắt, sẽ ngừng tiếp quản yêu cầu AI của Kiro IDE và khôi phục endpoint chính thức.',
  enableAndUseKey: 'Bật gateway và dùng API Key này',

  // ============ Nhắc khởi động lại ============
  takeoverEnabledTitle: 'Đã bật tiếp quản bằng API Key',
  takeoverDisabledTitle: 'Đã tắt tiếp quản bằng API Key',
  keySwitchedTitle: 'Đã chuyển API Key hiện tại',
  switchedTo: 'Đã chuyển sang {name}, các yêu cầu gateway tiếp theo sẽ dùng Key này ngay.',
  newApiKey: 'API Key mới',
  gatewayDisabledNeedRestart:
    'Đã tắt gateway API Key. Cần khởi động lại Kiro IDE để tải lại endpoint chính thức đã khôi phục.',
  gatewayDisabledRestored: 'Đã tắt gateway API Key, endpoint chính thức của Kiro IDE đã được khôi phục.',
  gatewayEnabledWithKey: 'Đã bật gateway và đặt {name} làm API Key hiện tại.',
  gatewayEnabled: 'Đã bật gateway API Key.',
  enabledNeedRestart: '{text} Cần khởi động lại Kiro IDE để tải endpoint gateway cục bộ.',
  enabledMayRestart: '{text} Nếu phiên IDE hiện tại không kết nối lại, hãy khởi động lại để tiếp tục.',
  restartLeadKey: 'Đã chuyển thông tin xác thực xong.',
  restartLeadDisabled: 'Endpoint yêu cầu AI của Kiro IDE đã được khôi phục về dịch vụ chính thức.',
  restartLeadEnabled: 'Endpoint yêu cầu AI của Kiro IDE đã được cấu hình thành gateway API Key cục bộ.',
  restartTipKey:
    'Gateway đọc Key hiện tại theo thời gian thực; khởi động lại sẽ giúp phiên IDE hiện tại kết nối lại.',
  restartTipGateway:
    'Kiro IDE đang chạy có thể vẫn lưu đệm endpoint cũ, nên khởi động lại ngay để cấu hình có hiệu lực hoàn toàn.',
  restartLater: 'Khởi động lại thủ công sau',
  restartNow: 'Khởi động lại Kiro IDE ngay',
  restartIdeFailed: 'Khởi động lại Kiro IDE thất bại',

  // ============ Xung đột với gateway cục bộ khác ============
  conflictTitle: 'Kiro IDE đã bị gateway cục bộ khác tiếp quản',
  conflictLead:
    'Endpoint yêu cầu AI của Kiro IDE hiện trỏ tới các địa chỉ cục bộ bên dưới, nghĩa là có gateway hoặc công cụ tương tự khác đang tiếp quản:',
  conflictWarning:
    'Tiếp quản cưỡng bức sẽ kết thúc các tiến trình cục bộ đang chiếm các cổng này và ghi lại endpoint về gateway của ứng dụng này.',
  conflictWarningDesc:
    'Việc tiếp quản của công cụ khác sẽ mất hiệu lực ngay; nếu nó chạy dưới dạng tiện ích mở rộng của Kiro IDE, tiến trình tiện ích cũng sẽ bị kết thúc, nên khởi động lại IDE sau đó.',
  conflictPorts: 'Cổng xung đột: {ports}',
  listSeparator: ', ',
  unrecognized: 'Không xác định',
  appGatewayPorts: 'Cổng gateway của ứng dụng: KRS {krs} / CPS {cps}',
  forceTakeover: 'Buộc đóng và tiếp quản',
  forceTakeoverFailed: 'Tiếp quản cưỡng bức thất bại: {error}',
  forceTakeoverDone: 'Đã tiếp quản cưỡng bức endpoint yêu cầu AI của Kiro IDE',

  // ============ Làm mới mức sử dụng ============
  syncDone: 'Đã đồng bộ gói đăng ký và hạn mức',
  skipInvalidCount: '{count} API Key có thông tin xác thực đã mất hiệu lực',
  skipExhaustedCount: '{count} API Key đã hết hạn mức',
  clauseSeparator: ', ',
  allSkipped: 'Đã bỏ qua tất cả: {reasons}',
  nothingToRefresh: 'Không có API Key nào để làm mới',
  refreshSkippedSuffix: ', bỏ qua {count}',
  refreshDone: 'Làm mới mức sử dụng hoàn tất: thành công {success}, thất bại {failed}{skipped}',
  refreshAborted: 'Đã dừng làm mới mức sử dụng: thành công {success}, thất bại {failed}{skipped}',

  // ============ Hộp thoại: đổi khu vực, tra cứu hàng loạt, cấu hình gateway ============
  regionTitle: 'Đổi khu vực',
  region: 'Khu vực',
  regionChangeWarning:
    'Sau khi đổi khu vực, gói đăng ký, hạn mức và lịch sử credits đã lưu đệm của Key này sẽ bị xóa và cần đồng bộ lại.',
  regionRequired: 'Vui lòng chọn hoặc nhập khu vực',
  regionChanged: 'Đã đổi khu vực thành {region} và đồng bộ lại hạn mức',
  batchQueryFields: 'API Key, email, ghi chú',
  batchQueryPlaceholder: 'ksk_xxxxxxxx\na@gmail.com\ntừ khóa trong ghi chú',
  configTitle: 'Cấu hình gateway',
  krsPort: 'Cổng KRS (tầng sinh nội dung)',
  cpsPort: 'Cổng CPS (tầng điều khiển)',
  portHint:
    'Nên giữ cổng mặc định; cổng phải là số nguyên từ 1024–65535 và KRS, CPS không được trùng nhau.',
  configSaved: 'Đã lưu cấu hình gateway'
} satisfies Namespace<'keys'>

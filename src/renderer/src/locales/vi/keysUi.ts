// Tiếng Việt · keysUi：API Key 相关组件 components/keys/*
import type { Namespace } from '../types'
export default {
  // ============ Dùng chung ============
  region: 'Khu vực',
  currentInUse: 'Đang dùng',
  switchToKey: 'Chuyển sang Key này',
  editNote: 'Sửa ghi chú',
  exportFailed: 'Xuất thất bại',
  abort: 'Dừng',
  unknownError: 'Lỗi không xác định',
  successRate: 'Tỷ lệ thành công',
  requests: 'Yêu cầu',
  credits: 'Credits',
  requestCount: 'Số yêu cầu',
  creditsConsumed: 'Credits đã dùng',

  // ============ AddApiKeyModal ============
  addTitle: 'Thêm Kiro API Key',
  addRegionHint: 'Mỗi Key có thể thuộc khu vực khác nhau, chọn sai sẽ khiến việc tra hạn mức và gửi yêu cầu thất bại',
  addNotePlaceholder: 'Ví dụ: Key chính',
  addSuccess: 'Đã thêm và xác minh API Key',
  addVerifyFailed: 'Đã lưu Key nhưng xác minh từ xa thất bại: {error}',

  // ============ ImportApiKeysModal ============
  importTitle: 'Nhập API Key hàng loạt',
  importRegionHint: 'Các Key trong lô này dùng chung khu vực này, sau khi nhập có thể chỉnh từng Key trên thẻ',
  importPlaceholder: 'Mỗi dòng một API Key bắt đầu bằng ksk_, tự động bỏ qua dòng trống và mục trùng lặp',

  // ============ ExportApiKeysModal ============
  exportTitle: 'Xuất API Key',
  exportScopeSelected: 'Đã chọn {count}',
  exportScopeAll: 'Tất cả {count}',
  exportFormatKeyRegion: 'APIKey-Khu vực',
  exportFormatKeyRegionDesc: 'Mỗi dòng apikey----khu vực, có thể nhập lại và khôi phục khu vực',
  exportFormatKeyDesc: 'Mỗi dòng một Key đầy đủ, tiện dán dùng ngay',
  exportCredentialWarning:
    'Cả hai định dạng đều chứa API Key đầy đủ có thể dùng ngay. Hãy bảo quản cẩn thận sau khi xuất, không tải lên nơi công khai.',
  exportCopy: 'Sao chép vào bộ nhớ tạm',
  exportCopyCount: 'Sao chép vào bộ nhớ tạm ({count})',
  exportSaveCount: 'Xuất ({count})',
  exportEmpty: 'Không có API Key nào để xuất',
  exportCopied: 'Đã sao chép {count} API Key vào bộ nhớ tạm',
  exportDone: 'Đã xuất {count} API Key',

  // ============ BatchKeyModelsModal ============
  modelsAlert:
    'Lần lượt truy vấn các mô hình khả dụng của từng API Key theo thứ tự danh sách, một Key lỗi không ảnh hưởng các Key sau. Các gói đăng ký khác nhau có thể dùng được các mô hình khác nhau.',
  modelsEmpty: 'Không có API Key nào trong nhóm này',
  modelsGone: 'Các API Key này không còn trong danh sách',
  copyFullKeyTip: 'Nhấp để sao chép API Key đầy đủ',
  keyCopied: 'Đã sao chép API Key',

  // ============ ApiKeyTestModal ============
  testTitle: 'Kiểm tra hoạt động API Key',
  testCurrentKey: 'API Key hiện tại: {key}',
  testOkLabel: 'API Key dùng được',
  testLoadingModels: 'Đang lấy các mô hình khả dụng của Key này từ Kiro…',
  testModelsFailed: 'Không lấy được danh sách mô hình',
  testNoModels: 'Kiro không trả về mô hình khả dụng nào',
  testModelLabel: 'Mô hình ({count})',
  testReloadModels: 'Tải lại danh sách mô hình',
  testInputLabel: 'Nội dung gửi',
  testWaiting: 'Đang chờ mô hình phản hồi…',
  testOutputHint: 'Sau khi nhấp “Bắt đầu kiểm tra”, phản hồi dạng luồng sẽ hiển thị tại đây theo thời gian thực',
  testStart: 'Bắt đầu kiểm tra',
  testFailed: 'Kiểm tra thất bại',

  // ============ ApiKeyBatchTestModal ============
  batchTestTitle: 'Kiểm tra hoạt động API Key hàng loạt',
  batchTestWarning: 'Kiểm tra hàng loạt sẽ gửi một cuộc hội thoại thật cho mỗi Key, có thể tiêu tốn hạn mức',
  batchTestWarningDesc:
    'Chỉ những Key thực sự dùng được mới tiêu tốn hạn mức (mỗi Key tính một yêu cầu, lời nhắc đã rút ngắn tối đa); Key đã hết hiệu lực hoặc bị chặn sẽ bị phía upstream từ chối ngay, không phát sinh tiêu tốn. Để tránh bị coi là hoạt động bất thường, các Key được kiểm tra lần lượt theo thứ tự danh sách.',
  batchTestTotal: 'Tổng {count}',
  batchTestOkCount: 'Dùng được {count}',
  batchTestFailCount: 'Thất bại {count}',
  batchTestPendingCount: 'Chưa kiểm tra {count}',
  batchTestProgress: 'Đang kiểm tra {done}/{total}',
  batchTestFinished: 'Đã xong',
  batchTestWaiting: 'Chờ kiểm tra',
  batchTestTesting: 'Đang kiểm tra',
  batchTestOk: 'Dùng được',
  batchTestFailed: 'Kiểm tra hoạt động thất bại',
  batchTestEmpty: 'Chưa thêm API Key nào',
  batchTestStart: 'Bắt đầu kiểm tra',
  batchTestRestart: 'Kiểm tra lại',

  // ============ GatewayRetryModal ============
  retryTitle: 'Tự động thử lại khi Gateway gặp lỗi',
  retryDesc:
    'Khi bật, Gateway API Key gặp giới hạn tốc độ của Kiro sẽ tự chờ rồi gửi lại, cuộc hội thoại không bị ngắt và không cần bấm tiếp tục thủ công.',
  retryHint:
    'Khi giới hạn tốc độ, Kiro sẽ trả về {error} và IDE nhận được sẽ ngắt câu trả lời hiện tại. Gateway chặn loại lỗi này trước khi chuyển phản hồi cho IDE rồi gửi lại bằng {sameKey}, {noSwap}, hạn mức tiêu tốn vẫn tính cho Key hiện tại. Nếu hạn mức của chu kỳ này đã dùng hết thì sẽ không thử lại mà chuyển thẳng lỗi để bạn kịp phát hiện.',
  retryHintSameKey: 'cùng một API Key',
  retryHintNoSwap: 'không đổi sang Key khác',
  retryMaxAttempts: 'Thử lại tối đa',
  retryTimesUnit: 'lần',
  retryInterval: 'Khoảng cách',
  retryResetRecommended: 'Khôi phục đề xuất',
  retryStatusesTitle: 'Tự động thử lại khi gặp các lỗi sau',
  retrySelectedCount: 'Đã chọn {count}',
  retryMeta: 'Thay đổi được lưu ngay và có hiệu lực tức thì kể cả khi Gateway đang chạy',
  retryEnabled: 'Đã bật: Gateway sẽ tự động thử lại khi gặp các lỗi đã chọn, không đổi Key',
  retryDisabled: 'Đã tắt: lỗi sẽ được chuyển thẳng cho Kiro IDE',
  retryResetDone: 'Đã khôi phục các mã trạng thái đề xuất',

  // ============ KiroCliConnectModal ============
  cliTitle: 'Kết nối Kiro CLI bằng API Key',
  cliLead:
    'Kiro CLI đăng nhập bằng cách đọc biến môi trường {env}, không cần trình duyệt, phù hợp cho CI/CD và script tự động hóa.',
  cliAutoTitle: 'Ghi một chạm',
  cliAutoDescWindows: 'Ghi vào biến môi trường người dùng của Windows, các cửa sổ PowerShell, cmd mở mới đều dùng được',
  cliAutoDescUnix: 'Ghi vào tệp khởi động của shell (zsh / bash / fish), các cửa sổ terminal mở mới đều dùng được',
  cliWrittenThis: 'Đã ghi Key này',
  cliWrittenOther: 'Hiện đang ghi một Key khác: {key}',
  cliNotWritten: 'Chưa ghi',
  cliWrite: 'Ghi',
  cliReplace: 'Đổi sang Key này',
  cliRemove: 'Gỡ bỏ',
  cliReopenHintWindows:
    'Terminal đang mở sẵn sẽ không tự áp dụng, cần mở terminal mới; terminal mở từ trình soạn thảo đang chạy như VS Code cần khởi động lại trình soạn thảo trước.',
  cliReopenHintUnix:
    'Terminal đang mở sẵn sẽ không tự áp dụng, cần mở terminal mới; hoặc chạy source ~/.zshrc (bash là ~/.bashrc) trong terminal hiện tại.',
  cliManualTitle: 'Thiết lập thủ công',
  cliManualDesc: 'Sao chép vào terminal và chạy một lần, các terminal mở sau này cũng đều có hiệu lực',
  cliShellZsh: 'macOS (zsh)',
  cliShellBash: 'Linux (bash)',
  cliHintZsh: 'Thêm vào ~/.zshrc (shell mặc định của macOS). Hoàn tác: xóa dòng này trong ~/.zshrc',
  cliHintBash: 'Thêm vào ~/.bashrc (shell mặc định của đa số bản phân phối Linux). Hoàn tác: xóa dòng này trong ~/.bashrc',
  cliHintPowershell:
    'Ghi vào biến môi trường người dùng của Windows, cả PowerShell và cmd đều đọc được. Hoàn tác: thay Key ở dòng đầu bằng $null rồi chạy lại',
  cliHintCmd:
    'Ghi vào biến môi trường người dùng của Windows, cả cmd và PowerShell đều đọc được. Hoàn tác: xóa KIRO_API_KEY trong “Chỉnh sửa biến môi trường cho tài khoản của bạn”',
  cliNoteNonInteractive:
    'API Key chỉ hỗ trợ chế độ không tương tác ({cmd}), hội thoại tương tác vẫn cần đăng nhập bằng trình duyệt',
  cliNoteLoggedIn:
    'Nếu đã đăng nhập bằng {login}, CLI sẽ ưu tiên dùng phiên đăng nhập chứ không dùng Key này; có thể chạy {whoami} để xem phương thức đang có hiệu lực',
  cliNotePlans: 'Chỉ dùng được với gói đăng ký Kiro Pro, Pro+, Pro Max, Power, tiêu tốn Credits của gói đó',
  cliNotePlaintext:
    'Key được lưu dạng văn bản thuần ở các vị trí trên và là thông tin xác thực có hiệu lực lâu dài, đừng commit vào kho mã; nếu bị lộ, hãy thu hồi trong bảng điều khiển web của Kiro',
  cliViewDocs: 'Xem tài liệu chính thức của Kiro',
  cliWriteFailed: 'Ghi thất bại: {error}',
  cliRemoveFailed: 'Gỡ bỏ thất bại: {error}',
  cliWrittenDone: 'Đã ghi, mở terminal mới là có thể dùng kiro-cli ngay',
  cliRemoved: 'Đã gỡ bỏ KIRO_API_KEY',
  cliCommandCopied: 'Đã sao chép lệnh (gồm API Key đầy đủ)',

  // ============ KeyCard ============
  cardUpdatedAt: 'Mức sử dụng và Credits cập nhật lúc {time}',
  cardNotSynced: 'Chưa đồng bộ',
  cardNoGatewayRequests: 'Key này chưa gửi yêu cầu nào qua Gateway cục bộ',
  cardRequestTip: 'Yêu cầu hội thoại {requests} lần: thành công {succeeded} / thất bại {failed}',
  cardAuxRequestTip:
    'Ngoài ra có {aux} yêu cầu phụ (/mcp, danh sách mô hình, v.v.), thất bại {auxFailed} lần, không tính vào tỷ lệ thành công',
  cardCreditTip:
    'Tổng tiêu tốn qua Gateway {amount}{unit} (theo sự kiện tính phí của máy chủ)\nNhấp để xem biểu đồ và chi tiết Credits đã dùng',
  cardEmail: 'Email: {email}',
  cardNote: 'Ghi chú: {note}',
  cardTierUnknown: 'Chưa rõ cấp',
  cardGroupTitle: 'Nhóm: {name}',
  cardRegionTip: '{region}, nhấp để đổi khu vực',
  cardUsageTip: 'Nhấp để xem biến động Credits',
  cardUsage: 'Mức sử dụng',
  cardResetRemaining: 'Còn {days} ngày nữa hạn mức được đặt lại',
  cardResetOn: 'Đặt lại {date}',
  cardUsedTotal: 'Đã dùng / tổng hạn mức',
  cardSuccessRateTip: 'Tỷ lệ phản hồi 2xx trên tổng số yêu cầu, nhấp để xem biểu đồ tỷ lệ thành công',
  cardRpmTip:
    'Số yêu cầu gửi qua Gateway trong một phút gần nhất (tính lại sau khi khởi động lại), nhấp để xem biểu đồ lượng yêu cầu',
  cardSyncTip: 'Làm mới mức sử dụng và Credits',
  cardTestTip: 'Kiểm tra hoạt động (gửi một cuộc hội thoại thật)',
  cardCopyTip: 'Sao chép API Key đầy đủ',
  cardCliTip: 'Kết nối Kiro CLI bằng API Key này',

  // ============ GatewayHistoryModal ============
  historyTitle: 'Lịch sử gọi Gateway',
  historyTitleWithLabel: 'Lịch sử gọi Gateway · {label}',
  historyColTime: 'Thời gian (theo phút)',
  historySucceeded: 'Thành công',
  historyFailed: 'Thất bại',
  historyChatRequests: 'Yêu cầu hội thoại',
  historySucceededFailed: 'Thành công / thất bại',
  historyTotalCredits: 'Tổng Credits',
  historyAvgActive: 'TB mỗi phút hoạt động',
  historyPerMinute: 'lần/phút',
  historyLoading: 'Đang đọc…',
  historyEmpty: 'Key này chưa có lượt gọi nào qua Gateway',
  historyTipRequests: 'Yêu cầu {requests} · Thành công {succeeded}',
  historyTipCredits: 'Credits {credits}',
  historyResetTitle: 'Xóa thống kê Gateway của Key này',
  historyResetContent:
    'Thao tác này đồng thời xóa số yêu cầu, tỷ lệ thành công, Credits đã dùng tích lũy và toàn bộ biểu đồ lịch sử. Không thể hoàn tác.',
  historyResetDone: 'Đã xóa thống kê Gateway của Key này',

  // ============ ApiKeyDetailDrawer ============
  detailTitle: 'Chi tiết API Key',
  detailRefreshUsage: 'Làm mới mức sử dụng',
  detailTest: 'Kiểm tra hoạt động',
  detailWarning: 'API Key có thể gọi trực tiếp dịch vụ chính thức của Kiro, đừng chia sẻ cho người khác.',
  detailFullCredential: 'Thông tin xác thực đầy đủ',
  detailBasicInfo: 'Thông tin cơ bản',
  detailStatusError: 'Bất thường',
  detailStatusNormal: 'Bình thường',
  detailStatusUnchecked: 'Chưa kiểm tra',
  detailEdit: 'Sửa',
  detailCreatedAt: 'Thời gian thêm',
  detailLastSynced: 'Đồng bộ lần cuối',
  detailSubscription: 'Gói đăng ký',
  detailPlan: 'Gói',
  detailNextReset: 'Lần đặt lại tiếp theo',
  detailResetInDays: '(sau {days} ngày)',
  detailCreditsUsage: 'Credits và mức sử dụng',
  detailTotalCredits: 'Tổng {credits} Credits',
  detailBaseQuota: 'Hạn mức cơ bản',
  detailQuota: 'Hạn mức',
  detailBonusQuota: 'Hạn mức thưởng',
  detailBonusExpires: '(hết hạn {date})',
  detailRegionTitle: 'Đổi khu vực',
  detailRegionWarning:
    'Sau khi đổi khu vực, gói đăng ký, hạn mức và lịch sử Credits đã lưu tạm của Key này sẽ bị xóa và cần đồng bộ lại.',
  detailRegionRequired: 'Hãy chọn hoặc nhập khu vực',
  detailRegionChanged: 'Đã đổi khu vực sang {region} và đồng bộ lại hạn mức',
  detailSynced: 'Đã cập nhật gói đăng ký và hạn mức',
  detailKeyCopied: 'Đã sao chép API Key đầy đủ',
  detailEmailCopied: 'Đã sao chép email',
  detailExported: 'Đã xuất',

  // ============ ApiKeyFilterPanel ============
  filterMatched: 'Khớp {count} API Key'
} satisfies Namespace<'keysUi'>

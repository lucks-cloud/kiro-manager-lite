// Tiếng Việt · tools：常用工具 components/tools/* 与 views/ToolDetailView.vue、views/ToolsView.vue
import type { Namespace } from '../types'

export default {
  // ============ Trang công cụ và trang chi tiết ============
  toolsHome: 'Công cụ',
  notFoundTitle: 'Không tìm thấy công cụ này',
  notFoundDesc: 'Có thể công cụ đã bị gỡ bỏ hoặc đổi tên',
  backToTools: 'Quay lại Công cụ',
  openDirFailed: 'Không mở được thư mục',

  // ============ Danh sách công cụ: tiêu đề và mô tả thẻ (registry.ts) ============
  autoApproveTitle: 'Tự động đồng ý thao tác AI',
  autoApproveDesc:
    'Kiro chạy lệnh terminal, đọc/ghi tệp, gửi yêu cầu mạng và tìm kiếm mà không hiện hộp xác nhận cho từng thao tác; tắt đi sẽ khôi phục cấu hình ban đầu',
  machineIdTitle: 'Đặt lại và khôi phục Machine ID',
  machineIdDesc: 'Tạo một bộ định danh thiết bị mới cho Kiro IDE, hoặc ghi lại Machine ID gốc đã sao lưu',
  kiroVersionTitle: 'Phiên bản trong header UA của Kiro',
  kiroVersionDesc:
    'Tùy chỉnh phiên bản Kiro IDE và AWS SDK được báo trong UA của yêu cầu, dùng chung cho reverse proxy, kiểm tra hoạt động, mức sử dụng và gateway',
  outboundTitle: 'Thống kê tên miền kết nối ra ngoài',
  outboundDesc:
    'Ghi lại mọi tên miền mà ứng dụng đã truy cập, loại trùng theo tên máy chủ đầy đủ, có thể xem chi tiết kết nối ra ngoài của từng tên miền',
  networkTitle: 'Kiểm tra mạng',
  networkDesc: 'Xem IP đầu ra hiện tại và kiểm tra khả năng kết nối cùng độ trễ tới các trang web phổ biến',
  creditsTitle: 'Máy tính credits theo gói',
  creditsDesc:
    'Dựa trên thời gian còn lại của tháng hiện tại theo UTC, tính chi phí tháng này và credits nhận được khi nâng cấp từ Free lên từng gói; hỗ trợ chọn thời điểm',

  // ============ Tự động đồng ý thao tác AI ============
  autoApproveCardTitle: 'Tự động đồng ý thao tác AI (lệnh / tệp / mạng)',
  autoApprovePartial: 'Có hiệu lực một phần',
  autoApproveCardDesc:
    'Khi bật, Kiro chạy lệnh terminal, đọc/ghi tệp, gửi yêu cầu mạng và tìm kiếm web mà không hiện hộp xác nhận cho từng thao tác, cho phép thực hiện ngay.',
  autoApproveHint:
    'Các phiên bản Kiro dùng hai cơ chế khác nhau, công cụ này ghi vào cả hai để bao quát: 0.x dùng thiết lập IDE {trusted} (thêm mục ký tự đại diện {wildcard} và tạm thời xóa trống {denylist} có độ ưu tiên cao hơn, chỉ áp dụng cho lệnh terminal); 1.0+ dùng {permissions} (thêm quy tắc allow {tools} không có match). Cấu hình ban đầu của bạn được sao lưu đầy đủ và sẽ được khôi phục khi tắt.',
  autoApproveDenyConflict: 'Có quy tắc từ chối với độ ưu tiên cao hơn, lệnh vẫn có thể bị chặn',
  autoApproveExternalAllow:
    'Phát hiện quy tắc cho phép do chính bạn cấu hình (shell, đọc/ghi tệp, yêu cầu mạng và tìm kiếm đều là allow không có match), nên các thao tác này vốn đã không hiện hộp xác nhận. Các quy tắc này không thuộc ứng dụng này và sẽ không bị thay đổi khi tắt.',
  autoApproveUnavailable: 'Không khả dụng',
  autoApproveApplied: 'Đã có hiệu lực',
  autoApproveNotWritten: 'Chưa ghi',
  autoApproveNoRestartTip: 'Thay đổi có hiệu lực ngay trong Kiro, không cần khởi động lại',
  autoApproveRecheck: 'Kiểm tra lại',
  autoApproveReadFailed: 'Không đọc được cấu hình quyền',
  autoApproveRechecked: 'Đã kiểm tra lại cấu hình quyền',
  autoApproveFileMissing: 'Tệp này chưa tồn tại, đã mở thư mục chứa nó',
  autoApproveEnableFailed: 'Không bật được',
  autoApproveEnabled: 'Đã bật, có hiệu lực ngay trong Kiro, không cần khởi động lại',
  autoApproveDisableFailed: 'Không tắt được',
  autoApproveDisabledRestored: 'Đã tắt và khôi phục cấu hình trước khi bật',
  autoApproveDisabledRemoved: 'Đã tắt và gỡ các mục cho phép do ứng dụng này ghi',
  autoApproveConfirmTitle: 'Hãy xác nhận rủi ro trước khi bật',
  autoApproveConfirmLead:
    'Khi bật, Kiro chạy lệnh terminal, đọc/ghi tệp, gửi yêu cầu mạng và tìm kiếm web mà không cần bạn xác nhận từng thao tác.',
  autoApproveRiskTitle: 'Điều này tương đương giao toàn quyền terminal, hệ thống tệp và truy cập mạng cho AI',
  autoApproveRiskDesc:
    'Các lệnh phá hủy như rm -rf, del, Remove-Item, việc đọc/ghi bất kỳ tệp nào và yêu cầu tới bất kỳ URL nào đều được thực thi ngay, đồng thời danh sách lệnh bị từ chối của bạn sẽ tạm thời bị xóa trống trong thời gian bật. Nếu AI bị dẫn dắt bởi chỉ dẫn trong nội dung bên ngoài như trang web, cũng không có bước kiểm duyệt của con người.',
  autoApprovePointWrite:
    'Ghi vào {trusted} trong thiết lập Kiro IDE và {permissions} (cho phép shell, đọc/ghi tệp, yêu cầu mạng và tìm kiếm), đều theo kiểu thêm vào, các mục sẵn có của bạn giữ nguyên.',
  autoApprovePointBackup:
    'Giá trị ban đầu trước khi bật được sao lưu đầy đủ và khôi phục nguyên trạng khi tắt (các khóa hoặc tệp vốn không có sẽ bị xóa).',
  autoApprovePointHotReload: 'Kiro đọc thiết lập theo thời gian thực và theo dõi tệp quyền, {noRestart}.',
  autoApproveNoRestart: 'không cần khởi động lại',
  autoApprovePointTrust: 'Chỉ nên bật tạm thời trong các dự án bạn tin tưởng và tắt ngay khi dùng xong.',
  autoApproveConfirmOk: 'Tôi đã hiểu rủi ro, vẫn bật',

  // ============ Đặt lại và khôi phục Machine ID ============
  machineIdStateLoading: 'Đang đọc',
  machineIdStateNoBackup: 'Chưa sao lưu',
  machineIdStateOriginal: 'Machine ID gốc',
  machineIdStateReset: 'Đã đặt lại',
  machineIdReadFailed: 'Không đọc được Machine ID',
  machineIdReread: 'Đã đọc lại Machine ID',
  machineIdIdeRestarted: '{done}, Kiro IDE đã được khởi động lại',
  machineIdIdeClosed: '{done}, Kiro IDE đã bị đóng, vui lòng tự mở lại',
  machineIdIdeNextStart: '{done}, có hiệu lực ở lần khởi động Kiro IDE tiếp theo',
  machineIdPartialWritten: '{result}; một số vị trí chưa được ghi: {warnings}',
  machineIdWarningSep: '; ',
  machineIdResetConfirmTitle: 'Đặt lại Machine ID của Kiro?',
  machineIdResetConfirmBackedUp:
    'Sẽ tạo một bộ định danh thiết bị mới; bản sao lưu gốc giữ nguyên và có thể khôi phục bất cứ lúc nào. Nếu Kiro IDE đang chạy, ứng dụng sẽ đóng nó trước rồi mở lại sau khi ghi.',
  machineIdResetConfirmFirst:
    'Sẽ tạo một bộ định danh thiết bị mới. Trước lần đặt lại đầu tiên, Machine ID hiện tại sẽ được tự động sao lưu để có thể khôi phục bất cứ lúc nào. Nếu Kiro IDE đang chạy, ứng dụng sẽ đóng nó trước rồi mở lại sau khi ghi.',
  machineIdResetOk: 'Đặt lại',
  machineIdResetFailed: 'Đặt lại thất bại',
  machineIdResetDone: 'Đã đặt lại Machine ID',
  machineIdRestoreConfirmTitle: 'Khôi phục Machine ID gốc?',
  machineIdRestoreConfirmContent:
    'Sẽ ghi lại Machine ID đã sao lưu lúc {time}. Nếu Kiro IDE đang chạy, ứng dụng sẽ đóng nó trước rồi mở lại sau khi ghi.',
  machineIdRestoreOk: 'Khôi phục',
  machineIdRestoreFailed: 'Khôi phục thất bại',
  machineIdRestoreDone: 'Đã khôi phục Machine ID gốc',
  machineIdRereadBtn: 'Đọc lại',
  machineIdRestoreBtn: 'Khôi phục gốc',
  machineIdResetBtn: 'Đặt lại Machine ID',
  machineIdCardDesc: 'Tạo một bộ định danh thiết bị mới cho Kiro IDE, hoặc ghi lại Machine ID gốc đã sao lưu.',
  machineIdBackupAt: 'Bản sao lưu gốc: {time}',
  machineIdNoBackup: 'Chưa có bản sao lưu, sẽ tự động sao lưu trước lần đặt lại đầu tiên',
  machineIdHint:
    'Định danh thiết bị của Kiro nằm rải rác ở bốn nơi: {storage}, tệp {machineid}, {state} và {deviceid} dùng chung của Microsoft DeveloperTools. Nếu chỉ sửa một nơi, IDE sẽ đọc lại giá trị cũ từ các nơi khác khi khởi động, nên ở đây sửa tất cả cùng lúc. deviceid dùng chung cũng được các công cụ như VS Code sử dụng, nên sau khi đặt lại, định danh thiết bị của chúng cũng thay đổi theo. Khi thoát, IDE ghi các giá trị trong bộ nhớ trở lại ổ đĩa, vì vậy trước khi ghi sẽ đóng Kiro IDE đang chạy.',
  machineIdKiroMissing: 'Không tìm thấy thư mục dữ liệu Kiro, vui lòng cài đặt và khởi động Kiro IDE một lần trước',
  machineIdValueEmpty: '(trống)',
  machineIdValueMissing: '(không tồn tại)',
  machineIdChanged: 'Khác với bản sao lưu gốc',
  machineIdRegistry: 'Registry',

  // ============ Phiên bản trong header UA của Kiro ============
  versionRecommended: '{version} (khuyên dùng)',
  versionIdeLabel: 'Phiên bản Kiro IDE',
  versionSdkLabel: 'Phiên bản AWS SDK',
  versionSelectSdk: 'Vui lòng chọn tới phiên bản AWS SDK',
  versionChanged: 'Đã đổi sang KiroIDE {ide} / aws-sdk-js {sdk}, có hiệu lực ngay với các yêu cầu tiếp theo',
  versionUaMachineId: 'Machine ID',
  versionResetDone: 'Đã khôi phục phiên bản mặc định, có hiệu lực ngay với các yêu cầu tiếp theo',
  versionCardDesc:
    'Tùy chỉnh phiên bản Kiro IDE và phiên bản AWS SDK được báo trong UA của các yêu cầu gửi ra ngoài, dùng chung cho reverse proxy, kiểm tra hoạt động, mức sử dụng, làm mới token và gateway.',
  versionHint:
    'Chọn phiên bản IDE trước, sau đó chọn phiên bản {pkg} thực sự được đóng gói trong bộ cài chính thức của phiên bản đó, để hai phiên bản luôn đi theo cặp và không tạo ra tổ hợp chưa từng được phát hành chính thức. Máy chủ kiểm soát truy cập theo phiên bản trong UA; phiên bản quá cũ sẽ nhận 403 với tài khoản Builder ID / IdC.',
  versionAlreadyDefault: 'Đang dùng phiên bản mặc định',
  versionResetDefault: 'Khôi phục mặc định',
  versionPlaceholder: 'Chọn phiên bản IDE / phiên bản AWS SDK',
  versionEdit: 'Thay đổi',
  versionEditAria: 'Thay đổi phiên bản trong header UA của Kiro',
  versionSaveAria: 'Lưu phiên bản trong header UA của Kiro',
  versionCancelAria: 'Hủy thay đổi phiên bản trong header UA của Kiro',
  versionCurrent: 'Đang áp dụng: {ua}',
  versionConfirmTitle: 'Xác nhận đổi phiên bản trong header UA của Kiro',
  versionDowngrade: 'Hạ cấp',
  versionNotRecommended: 'Không khuyên dùng',
  versionUaAfterChange: 'UA sau khi đổi: {ua}',
  versionRiskTitle: 'Đổi phiên bản trong header UA của Kiro có thể khiến yêu cầu của tài khoản thất bại',
  versionRiskDesc:
    'Giá trị này được ghi vào header của mọi yêu cầu từ reverse proxy, kiểm tra hoạt động tài khoản, danh sách mô hình, truy vấn mức sử dụng, làm mới token và gateway API Key, và có hiệu lực ngay với các yêu cầu tiếp theo sau khi lưu.',
  versionPoint403:
    'Máy chủ kiểm soát truy cập theo phiên bản trong UA: khi phiên bản quá cũ, tài khoản Builder ID / IdC sẽ bị từ chối và nhận 403 "User is not authorized to make this call.".',
  versionPointDowngrade: 'Lần này là hạ cấp, nên khả năng gặp lỗi 403 ở trên cao hơn.',
  versionPointNotRecommended:
    'Phiên bản IDE này đóng gói nhiều bản SDK, và bản bạn chọn không phải phiên bản cao nhất được khuyên dùng.',
  versionPointRestore: 'Nếu có sự cố, bạn có thể nhấn "Khôi phục mặc định" bất cứ lúc nào để quay về {version}.',
  versionAck: 'Tôi đã hiểu các rủi ro trên, xác nhận thay đổi',
  versionConfirmChange: 'Xác nhận thay đổi',
  versionResetConfirmTitle: 'Xác nhận khôi phục phiên bản mặc định',
  versionUaAfterReset: 'UA sau khi khôi phục: {ua}',
  versionDefaultPair: 'Tổ hợp mặc định {ide} / {sdk} là cặp thực sự được đóng gói trong bộ cài chính thức.',
  versionDefaultPairUnlisted:
    'Tổ hợp mặc định {ide} / {sdk} là cặp thực sự được đóng gói trong bộ cài chính thức (không nằm trong {count} phiên bản của bảng đối chiếu ở danh sách thả xuống, nên sau khi khôi phục, ô chọn sẽ hiển thị nguyên giá trị).',
  versionResetPointApply:
    'Sau khi lưu sẽ áp dụng ngay cho các yêu cầu tiếp theo của reverse proxy, kiểm tra hoạt động, mức sử dụng, làm mới token và gateway.',
  versionResetPointDiscard: 'Các thay đổi đang chỉnh sửa nhưng chưa lưu sẽ bị hủy.',
  versionConfirmReset: 'Xác nhận khôi phục',

  // ============ Thống kê tên miền kết nối ra ngoài ============
  outboundClearFailed: 'Xóa thất bại',
  outboundCleared: 'Đã xóa thống kê tên miền kết nối ra ngoài',
  outboundDetailTitleHost: 'Chi tiết kết nối ra ngoài · {host}',
  outboundDetailTitleAll: 'Chi tiết kết nối ra ngoài · Tất cả tên miền',
  outboundSheetName: 'Chi tiết kết nối ra ngoài',
  outboundColTime: 'Thời gian',
  outboundColHost: 'Tên miền',
  outboundColUrl: 'URL đầy đủ',
  outboundExportFailed: 'Xuất thất bại',
  outboundExported: 'Đã xuất chi tiết',
  outboundHostCount: '{count} tên miền',
  outboundCardDesc:
    'Ghi lại mọi tên miền mà ứng dụng đã truy cập, loại trùng theo tên máy chủ đầy đủ. Bao gồm làm mới token của tài khoản / khóa, truy vấn credits và mức sử dụng, đăng nhập trực tuyến, chuyển tiếp hội thoại, cùng các trang mở bằng trình duyệt tích hợp (như hóa đơn Stripe, trang quản trị trên Trang chủ Kiro).',
  outboundHint:
    'Mỗi khi ứng dụng gửi yêu cầu ra ngoài hoặc trình duyệt tích hợp mở một trang, tên miền đích sẽ được ghi lại tại đây (tên miền con cấp hai / ba / bốn được loại trùng riêng). Chỉ ghi tên miền, địa chỉ và thời gian, không ghi nội dung yêu cầu hay tham số truy vấn; thống kê lưu trong bộ nhớ và được đặt về 0 khi khởi động lại ứng dụng.',
  outboundDetail: 'Chi tiết',
  outboundSummary: 'Tổng cộng {hosts} tên miền, {requests} yêu cầu ra ngoài',
  outboundHostTip: '{sample}\n(Nhấn để xem chi tiết kết nối ra ngoài của tên miền này)',
  outboundEmpty:
    'Chưa có bản ghi kết nối ra ngoài. Bản ghi sẽ hiện ở đây sau khi ứng dụng gửi yêu cầu ra ngoài hoặc trình duyệt tích hợp mở trang.',
  outboundDetailCount: 'Tổng cộng {count} bản ghi (mới nhất trước)',
  outboundUrlTip: '{url}\n(Nhấn để sao chép)',
  outboundUrlCopied: 'Đã sao chép địa chỉ',
  outboundNoDetail: 'Không có bản ghi chi tiết.',
  outboundDownload: 'Tải chi tiết',

  // ============ Kiểm tra mạng ============
  networkIpFailed: 'Truy vấn IP thất bại',
  networkTestFailed: 'Kiểm tra thất bại',
  networkNoIpYet: 'Chưa truy vấn được IP',
  networkCardDesc: 'Xem IP đầu ra hiện tại và kiểm tra khả năng kết nối cùng độ trễ tới các trang web phổ biến.',
  networkHint:
    'Phép kiểm tra này dùng mạng cục bộ hoặc proxy đã cấu hình. Hãy kiểm tra kết nối đám mây riêng trong Cài đặt. Độ trễ bao gồm DNS, TCP và bắt tay TLS. Mọi phản hồi HTTP đều được tính là kết nối thành công.',
  networkRetestAll: 'Kiểm tra lại tất cả',
  networkIpSource: 'Nguồn {source}',
  networkNoIp: 'Chưa truy vấn IP đầu ra',
  networkRetestSite: 'Nhấn để kiểm tra lại {host}',
  networkUnreachable: 'Không kết nối được',

  // ============ Máy tính credits theo gói ============
  creditsCurrencyUsd: 'USD',
  creditsCurrencyCny: 'CNY · Tỷ giá {rate}',
  creditsZoneLocal: 'Giờ máy ({offset})',
  creditsBeforeEffective: 'Quy tắc trong bảng có hiệu lực từ 2026-11-01 00:00 UTC, đã điều chỉnh về thời điểm có hiệu lực',
  creditsStatusCustom: 'Ước tính theo thời điểm đã chọn: UTC {time}',
  creditsStatusLive: 'Ước tính theo đồng hồ máy quy đổi sang UTC, cập nhật mỗi giây',
  creditsStatusWithRate: '{status}; số tiền quy đổi theo 1 USD = {rate} CNY',
  creditsColPlan: 'Gói',
  creditsColFullMonth: 'Cả tháng',
  creditsColPrice: 'Giá gốc',
  creditsColPlanCredits: 'Credits của gói',
  creditsColUpgradeFee: 'Chi phí nâng cấp tháng này',
  creditsColFee: 'Phí theo tỷ lệ',
  creditsColDiscount: 'Giảm giá đăng ký lần đầu',
  creditsColDue: 'Dự kiến thanh toán',
  creditsColMonthCredits: 'Credits nhận được tháng này',
  creditsColTrial: 'Credits dùng thử',
  creditsColTotal: 'Tổng',
  creditsColHourlyDrop: 'Giảm mỗi giờ',
  creditsColCredits: 'Credits',
  creditsColRenew: 'Gia hạn tháng sau',
  creditsRuleProrate:
    'Chi phí tháng này và credits của gói đều được tính theo tỷ lệ số giây còn lại của tháng dương lịch theo UTC; khoản giảm cho lần nâng cấp đầu tiên cũng tính theo cùng tỷ lệ dựa trên giá tháng {price} của Pro. Ngày 1 tháng sau gói được gia hạn với giá cả tháng, và credits của gói được đặt lại mỗi tháng.',
  creditsRuleTrial:
    '{trial} credits dùng thử tặng thêm khi nâng cấp lần đầu được tính riêng, có hiệu lực {months} tháng và không tính theo tỷ lệ thời gian còn lại của tháng; Kiro trừ credits của gói trước rồi mới trừ credits dùng thử. Free cố định 50 credits, không có ưu đãi nâng cấp trả phí.',
  creditsRuleHourly:
    '"Giảm mỗi giờ" là lượng credits của gói và phí theo tỷ lệ mà bạn nhận được khi nâng cấp trong tháng này giảm đi sau mỗi giờ. Credits của gói đã nhận sẽ bị trừ theo mức dùng thực tế cho đến lần đặt lại hằng tháng tiếp theo; số dư khả dụng của tài khoản xem trên trang tài khoản Kiro.',
  creditsRuleLegacy:
    'Tài khoản đã nâng cấp trước ngày 1 tháng 11 giữ nguyên ưu đãi $20 và credits chưa dùng, xử lý theo quy tắc cũ và không áp dụng ước tính của bảng này; thời điểm chọn cũng chỉ có thể sau 2026-11-01 00:00 UTC.',
  creditsRuleEstimate:
    'Số tiền và credits đều là ước tính dấu phẩy động, credits giữ 4 chữ số thập phân; chế độ thời gian thực dùng đồng hồ máy, nên nếu đồng hồ sai thì kết quả sẽ lệch. Thuế, điều kiện áp dụng và số thực nhận do Kiro quyết định.',
  creditsSourceBilling: 'Tài liệu tính phí của Kiro',
  creditsSourceTrial: 'Thông báo 500 credits dùng thử',
  creditsOverviewTitle: 'Giá và credits của Kiro theo thời gian thực',
  creditsOverviewDesc:
    'Dành cho tài khoản cá nhân đăng nhập bằng mạng xã hội (GitHub / Google) hoặc AWS Builder ID: tham khảo chi phí tháng này và credits nhận được của từng gói khi nâng cấp từ Free (giá chính thức tính bằng USD).',
  creditsModeLive: 'Thời gian thực',
  creditsModeCustom: 'Chọn thời điểm',
  creditsPickedTime: 'Thời điểm đã chọn (UTC)',
  creditsNowTime: 'Thời gian hiện tại (UTC)',
  creditsMonthLeft: 'Còn lại trong tháng (UTC)',
  creditsLeftRatio: 'Tỷ lệ thời gian còn lại',
  creditsNextRenew: 'Lần gia hạn cả tháng tiếp theo (UTC)',
  creditsTableTitleCustom: 'Chi phí và credits khi nâng cấp tại thời điểm đã chọn',
  creditsTableTitleLive: 'Chi phí và credits khi nâng cấp ngay bây giờ',
  creditsFirstUpgrade: 'Nâng cấp lần đầu',
  creditsNotFirstUpgrade: 'Không phải lần đầu',
  creditsMenuUsd: 'Đô la Mỹ (USD)',
  creditsMenuCny: 'Nhân dân tệ (CNY)',
  creditsNoteFirstTitle: 'Nâng cấp lần đầu từ Free',
  creditsNoteFirst: '{title}: được giảm phí Pro theo tỷ lệ của tháng này, tặng thêm {trial} credits dùng thử.',
  creditsNoteNotFirst: '{title}: trả nguyên giá theo tỷ lệ thời gian còn lại, không có giảm giá và credits dùng thử.',
  creditsFree: 'Miễn phí',
  creditsRulesTitle: 'Quy tắc nâng cấp từ ngày 1 tháng 11 năm 2026',
  creditsSources: 'Nguồn:',
  creditsSourceSep: ', ',
  creditsRateModalTitle: 'Thiết lập tỷ giá CNY',
  creditsRateUsd: '1 USD =',
  creditsCny: 'CNY',
  creditsRateTip:
    'Số tiền USD trong bảng được quy đổi sang CNY theo tỷ giá này, chỉ dùng để ước tính. Kiro thu tiền qua Stripe, tỷ giá thanh toán của Stripe cao hơn tỷ giá USD trên thị trường, nên mặc định ước tính theo {rate}; số tiền thực trừ theo tỷ giá của Stripe hoặc ngân hàng tại thời điểm đó.',
  creditsFillDefault: 'Điền mặc định',
  creditsLeftText: '{days} ngày {time}'
} satisfies Namespace<'tools'>

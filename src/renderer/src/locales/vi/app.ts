// Tiếng Việt · app：应用外壳与杂项：导航、标题栏、路由标题、主页、关于页、App.tsx、utils/、hooks/、stores/update 与 refreshLog
import type { Namespace } from '../types'
export default {
  // Điều hướng và tiêu đề trang
  navHome: 'Trang chủ',
  navAccounts: 'Quản lý tài khoản',
  navAccountsCount: 'Quản lý tài khoản ({count})',
  navKeys: 'Quản lý API Key',
  navKeysCount: 'Quản lý API Key ({count})',
  navProxy: 'Cổng LLM',
  navProxyLocal: 'Proxy cục bộ',
  navProxyRelay: 'Proxy API',
  navTools: 'Công cụ',
  navLogs: 'Nhật ký',
  navSettings: 'Cài đặt',
  navAbout: 'Giới thiệu',
  themeLightMode: 'Chế độ sáng',
  themeDarkMode: 'Chế độ tối',
  backHome: 'Về trang chủ',
  newVersionBadge: 'Bản mới',
  sidebarExpand: 'Mở rộng thanh bên',
  sidebarCollapse: 'Thu gọn thanh bên',

  // Thanh tiêu đề: tác vụ nền
  taskImportValidation: 'Đang kiểm tra nhập hàng loạt',
  taskKeyRefresh: 'Đang làm mới token tài khoản',
  taskUsageRefresh: 'Đang làm mới mức sử dụng và credits của tài khoản',
  taskFullRefresh: 'Đang làm mới token và credits của tài khoản',
  taskApiKeyUsageRefresh: 'Đang làm mới mức sử dụng API Key',
  taskViewResult: 'Xem kết quả làm mới lượt này',
  taskAborting: 'Đang dừng…',
  taskAbort: 'Dừng',
  abortRefreshTitle: 'Dừng lượt làm mới này?',
  abortRefreshContent:
    '{task}, đã xong {done}/{total}. Sau khi dừng, các tài khoản còn lại sẽ không được làm mới trong lượt này; kết quả đã làm mới vẫn được giữ.',
  abortKeyRefreshTitle: 'Dừng lượt làm mới API Key này?',
  abortKeyRefreshContent:
    'Đã xong {done}/{total}. Sau khi dừng, các API Key còn lại sẽ không được làm mới trong lượt này; kết quả đã làm mới vẫn được giữ.',

  // Thanh tiêu đề: tài khoản / API Key hiện tại
  viewAccountDetail: 'Nhấp để xem chi tiết tài khoản',
  ideAccount: 'IDE: {account}',
  ideNoMatch: 'IDE: không khớp tài khoản nào',
  cliAccount: 'Kiro CLI: {account}',
  cliNoMatch: 'Kiro CLI: không khớp tài khoản nào',
  crewDetecting: 'Đang kiểm tra trạng thái đăng nhập Kiro Crew…',
  crewNoMatch: 'Kiro Crew: không khớp tài khoản nào',
  crewDetectionUnavailable: 'Không thể kiểm tra trạng thái đăng nhập Kiro Crew',
  crewAccount: 'Kiro Crew: {account}',
  crewCliAccount: 'Kiro Crew (qua CLI): {account}',
  redetect: 'Phát hiện lại',
  currentApiKey: 'API Key hiện tại: {key}',
  gatewayDetecting: 'Đang kiểm tra Gateway API Key',
  currentApiKeyPending: 'API Key hiện tại: {key} (đang chờ yêu cầu từ IDE để xác nhận)',
  gatewayNoKey: 'Gateway đã tiếp quản IDE nhưng chưa chọn API Key',
  selectedKeyTakeoverError: 'Đã chọn API Key: {key}; trạng thái tiếp quản IDE bất thường',
  gatewayNotTakenOver: 'Gateway API Key đã bật nhưng chưa tiếp quản endpoint của IDE',
  gatewayOff: 'Gateway API Key chưa bật',

  // App.tsx: xác nhận thoát
  quitTitle: 'Thoát Kiro Manager Lite',
  quitContent: 'Sau khi thoát, tự động làm mới và gia hạn chủ động cho IDE đều dừng, biểu tượng khay hệ thống cũng sẽ đóng.',
  quitOk: 'Thoát',

  // utils/format
  never: 'Chưa bao giờ',
  statusNormal: 'Bình thường',
  statusExpired: 'Đã hết hạn',
  statusError: 'Bất thường',
  statusBanned: 'Bị khóa',
  statusUnchecked: 'Chưa kiểm tra',

  // utils/ui
  labelValue: '{label}: {value}',
  confirmDeleteOk: 'Xác nhận xóa',
  moveToTrash: 'Chuyển vào thùng rác',
  useApiKeyTitle: 'Dùng API Key này (đặt làm hiện tại)',
  useApiKeyContent: 'Dùng {label} và đặt làm API Key hiện tại?',
  useApiKeyOk: 'Đặt làm hiện tại',

  // utils/tray
  tokenMinutesLeft: 'Còn {count} phút',
  tokenHoursLeft: 'Còn {count} giờ',
  trayNoActive: 'Hiện không có tài khoản nào đang đăng nhập',
  trayRefreshed: 'Đã làm mới thông tin tài khoản hiện tại',
  refreshFailed: 'Làm mới thất bại',
  trayNoUsable: 'Không có tài khoản bình thường nào để chuyển',
  trayNoOther: 'Không có tài khoản khác để chuyển',
  traySwitched: 'Đã chuyển sang {email}, khởi động lại Kiro IDE để áp dụng',
  switchFailed: 'Chuyển thất bại',

  // utils/groups, batchRun, batchQuery, freshAccount
  groupNameEmpty: 'Tên nhóm không được để trống',
  groupNameExists: 'Nhóm "{name}" đã tồn tại',
  batchAborted: 'Đã dừng',
  batchAborting: 'Đang dừng, chờ các yêu cầu đang chạy trả về…',
  batchQueryResult: 'Truy vấn hàng loạt {count} từ khóa: {hits} có kết quả',
  batchQueryResultMissing: 'Truy vấn hàng loạt {count} từ khóa: {hits} có kết quả, {missing} không tìm thấy',
  refreshTokenFailed: 'Làm mới token thất bại: {error}',

  // utils/appInfo
  appTagline:
    'Quản lý nhiều tài khoản Kiro / API Key · Đăng nhập nhanh Kiro IDE / CLI / Crew · Proxy cục bộ và kết nối client · Gateway cục bộ và thống kê lượt gọi · Tự động làm mới token/credits · Công cụ · Trình duyệt riêng tư tích hợp · Chạy nền ở khay hệ thống',

  // utils/listSort
  sortCreatedAt: 'Thời gian thêm',
  sortEmail: 'Email theo chữ cái',
  sortUsage: 'Tỷ lệ sử dụng',
  sortUsedCredits: 'Credits đã dùng',
  sortRemainingCredits: 'Credits còn lại',
  sortRecent30: 'Credits dùng trong 30 phút gần nhất',
  sortRecent60: 'Credits dùng trong 1 giờ gần nhất',
  sortRecentDay: 'Credits dùng trong 24 giờ gần nhất',
  sortReset: 'Số ngày đến khi đặt lại',
  sortToken: 'Hiệu lực Token',
  sortDesc: 'Giảm dần',
  sortAsc: 'Tăng dần',
  sortLabel: '{field} · {dir}',

  // hooks/useChatTest
  chatTestDefaultPrompt: 'Hãy in ra tên mô hình cụ thể của bạn và thời gian hiện tại chính xác!',
  chatTestInputRequired: 'Vui lòng nhập nội dung cần gửi',
  chatTestModelRequired: 'Vui lòng chọn mô hình',
  chatTestFirstByte: 'Phản hồi đầu {ms} ms',
  chatTestTotalTime: 'Tổng thời gian {ms} ms',
  chatTestChars: 'Tổng {count} ký tự',
  chatTestThinkingChars: 'Suy nghĩ {count} ký tự',

  // hooks/useListSelection
  batchScopeSuffix: ' ({count})',

  // Trang chủ
  homeWelcome: '{greeting}, chào mừng bạn đến với Kiro Manager Lite',
  greetNight: 'Khuya rồi',
  greetMorning: 'Chào buổi sáng',
  greetForenoon: 'Chào buổi sáng',
  greetNoon: 'Chào buổi trưa',
  greetAfternoon: 'Chào buổi chiều',
  greetEvening: 'Chào buổi tối',
  homeStatTotal: 'Tổng thông tin xác thực',
  homeStatAccounts: 'Số tài khoản',
  homeStatKeys: 'Số API Key',
  homeAccountQuota: 'Thống kê hạn mức tài khoản',
  homeKeyQuota: 'Thống kê hạn mức API Key',
  quotaNounAccount: 'tài khoản',
  quotaNounKey: 'API Key',
  homeInUse: 'Đang sử dụng',
  homeCardKeyTitle: 'Cổng API Key Kiro',
  homeIdeEmpty: 'Kiro IDE hiện không đăng nhập bằng tài khoản đang được quản lý',
  homeCliEmpty: 'Kiro CLI chưa đăng nhập bằng tài khoản được quản lý',
  homeCrewEmpty: 'Kiro Crew chưa đăng nhập bằng tài khoản được quản lý',
  homeKeyEmpty: 'Gateway cục bộ chưa bật, hoặc chưa chọn API Key',
  goAccounts: 'Đến Quản lý tài khoản',
  goKeys: 'Đến Quản lý API Key',
  tokenUnknown: 'Token không rõ',
  tokenExpired: 'Token đã hết hạn',
  tokenMinutes: 'Token {count} phút',
  tokenHours: 'Token {count} giờ',
  groupTagTitle: 'Nhóm: {name}',
  ideInUse: 'IDE đang dùng',
  cliInUse: 'CLI đang dùng',
  crewInUse: 'Crew đang dùng',
  crewViaCli: 'Crew qua CLI',
  gatewayInUse: 'Gateway đang dùng',
  usageUpdatedAt: 'Mức sử dụng và credits cập nhật lúc {time}',
  subscriptionDaysLeft: 'Gói còn {days} ngày',
  tierUnknown: 'Không rõ cấp',
  notSynced: 'Chưa đồng bộ',
  quotaResetInDays: 'Hạn mức đặt lại sau {days} ngày',
  quotaResetUnknown: 'Không rõ thời gian đặt lại',
  homeCardViewDetail: 'Xem chi tiết {name}',
  homeCardNote: 'Ghi chú: {note}',
  quotaBasedOn: 'Dựa trên {count} {noun} hợp lệ',
  quotaTotal: 'Tổng hạn mức',
  quotaUsed: 'Đã dùng',
  quotaAvailable: 'Hạn mức khả dụng',
  quotaUsageRate: 'Tỷ lệ sử dụng',
  quotaProgress: 'Tiến độ sử dụng tổng thể',
  quotaOverWarning:
    '{count} {noun} có credits đã dùng vượt hạn mức hiện tại (tổng {excess}), thường do hạ cấp gói; hạn mức khả dụng của chúng được tính là 0',
  quotaEmpty: 'Chưa có {noun} nào có hạn mức',

  // Giới thiệu
  aboutVersion: 'Phiên bản {version}',
  aboutCheckUpdate: 'Kiểm tra cập nhật',
  aboutChangelog: 'Nhật ký thay đổi',
  aboutJumpVersion: 'Chuyển đến phiên bản',
  aboutChangelogFailed: 'Không thể tải nhật ký thay đổi',
  aboutJoinGroup: 'Tham gia nhóm trao đổi',
  aboutVersionInfo: 'Thông tin phiên bản',
  aboutAppVersion: 'Phiên bản ứng dụng',
  aboutPlatform: 'Nền tảng',
  aboutTechStack: 'Công nghệ',
  aboutIntroTitle: 'Về ứng dụng này',
  aboutSummary:
    'Kiro Manager Lite giúp bạn quản lý nhiều tài khoản Kiro và khóa API ở cùng một nơi. Bạn có thể chuyển nhanh tài khoản trong Kiro IDE, CLI và Crew, theo dõi lượng tín dụng đã dùng và xem lịch sử gọi mô hình.',
  aboutIntroText:
    'Ứng dụng dành cho Windows, macOS và Linux, được xây dựng trên Electron. Giao diện sử dụng React, TypeScript và Ant Design.',
  aboutDataPrivacy:
    'Ứng dụng mã hóa thông tin xác thực và khóa API khi lưu trên thiết bị. Khi bật tính năng chuyển tiếp qua đám mây, yêu cầu luôn được mã hóa khi truyền: chế độ chuyển tiếp dùng hai lớp TLS, chế độ trực tiếp thỏa thuận khóa phiên AES-256-GCM bằng khóa công khai của máy chủ.',
  aboutFeatures: 'Tính năng chính',
  colon: ':',
  featureAccountsName: 'Quản lý nhiều tài khoản',
  featureAccountsDesc:
    'Năm cách thêm tài khoản: đăng nhập trực tuyến Google / GitHub / Builder ID / Enterprise SSO, thông tin xác thực OIDC, đọc trạng thái đăng nhập trên máy; tìm kiếm, lọc đa tiêu chí (gồm tổng credits và credits còn lại), sắp xếp và thao tác hàng loạt vẫn mượt với hàng nghìn tài khoản',
  featureKeysName: 'Quản lý API Key',
  featureKeysDesc:
    'Quản lý Kiro API Key bắt đầu bằng ksk_, đồng bộ hạn mức theo khu vực, kiểm tra hoạt động, xem lịch sử credits; cũng có thể dùng thông tin xác thực tài khoản để tạo API Key trực tiếp, hỗ trợ tạo hàng loạt',
  featureGroupsName: 'Nhóm và hiển thị',
  featureGroupsDesc:
    'Tài khoản và API Key dùng chung một bộ nhóm tùy chỉnh; chuyển giữa ba kiểu thẻ, thẻ gọn và danh sách, lựa chọn được ghi nhớ',
  featureQuickLoginName: 'Đăng nhập nhanh',
  featureQuickLoginDesc:
    'Ghi tài khoản vào Kiro IDE chỉ với một lần nhấp (kiểm tra thực tế profileArn trước khi lưu, có thể tự khởi động lại IDE), cũng có thể đăng nhập nhanh Kiro CLI và Kiro Crew, kiểm tra cài đặt trên máy trước khi đăng nhập',
  featureRefreshName: 'Làm mới và gia hạn',
  featureRefreshDesc:
    'Token và credits tự động làm mới theo lịch riêng; Token của tài khoản IDE hiện tại được chủ động gia hạn và lưu trước khi hết hạn, tránh bị đăng xuất',
  featureChatTestName: 'Kiểm tra hoạt động dạng stream',
  featureChatTestDesc:
    'Kiểm tra hoạt động bằng hội thoại thật, tìm kiếm được mô hình, chọn mức suy luận ở menu cấp hai, xem được từng yêu cầu gửi lên máy chủ chính thức và phản hồi gốc',
  featureSubscriptionName: 'Gói đăng ký và trang chủ Kiro',
  featureSubscriptionDesc:
    'Xem trạng thái gói đăng ký và các cấp có thể đăng ký, mở trang thanh toán Stripe, tạo hàng loạt liên kết đăng ký; trình duyệt riêng tư tích hợp vào trang quản trị Kiro mà không cần đăng nhập',
  featureProxyName: 'Proxy cục bộ',
  featureProxyDesc:
    'Biến nhóm tài khoản hoặc nhóm API Key thành API tương thích OpenAI / Anthropic / Gemini, chọn luân phiên, thất bại thì thử lại bằng tài khoản khác, tìm kiếm web được quản lý, kèm nhật ký yêu cầu và thống kê mức sử dụng theo Key',
  featureClientsName: 'Kết nối client',
  featureClientsDesc:
    'Ghi cấu hình chỉ với một lần nhấp cho 12 client dòng lệnh và desktop như Claude Code, Codex, Cursor, VS Code; sao lưu đầy đủ trước khi ghi, khôi phục chỉ với một lần nhấp',
  featureGatewayName: 'Gateway cục bộ',
  featureGatewayDesc:
    'Chuyển các yêu cầu AI của Kiro IDE sang API Key được chỉ định, đổi Key bất cứ lúc nào khi đang chạy, thống kê số yêu cầu, tỷ lệ thành công và credits theo yêu cầu thật, xem lại lịch sử gọi; tùy chọn tự động tiếp tục khi lỗi, thử lại theo mã trạng thái, số lần và khoảng cách',
  featureUsageName: 'Mức sử dụng và lịch sử',
  featureUsageDesc: 'Ghi lại thay đổi credits sau mỗi lần làm mới, có biểu đồ xu hướng, bảng chi tiết và xuất Excel',
  featureImportExportName: 'Nhập / Xuất',
  featureImportExportDesc:
    'Mã thẻ, JSON, CSV, TXT chuyển đổi qua lại; nhập nhiều tệp cùng lúc, xuất chia nhỏ thành tệp nén',
  featureToolsName: 'Công cụ',
  featureToolsDesc:
    'Tự động đồng ý thao tác AI, đặt lại và khôi phục Machine ID, phiên bản header Kiro UA (chuyển phiên bản Kiro IDE / AWS SDK theo tổ hợp thật của chính hãng), thống kê tên miền đi ra, kiểm tra IP đầu ra và kết nối website',
  featurePrivacyName: 'Che thông tin riêng tư',
  featurePrivacyDesc:
    'Che email, biệt danh, API Key, ghi chú và nhãn nhóm chỉ với một lần nhấp; chọn riêng nội dung cần che cho tài khoản và API Key, yên tâm khi chụp hay quay màn hình',
  featureLogsName: 'Nhật ký',
  featureLogsDesc:
    'Nhật ký tiến trình chính và giao diện trên cùng một dòng thời gian, lọc theo cấp độ, danh mục, từ khóa và thời gian, có thể xuất',
  featureSettingsName: 'Cá nhân hóa',
  featureSettingsDesc:
    'Phong cách và màu chủ đề, bố cục trái phải / trên dưới, kích thước điều khiển, proxy mạng (HTTP / SOCKS5), khu vực trình duyệt tích hợp, sao lưu định kỳ và khởi tạo lại',
  featureUpdateName: 'Cập nhật trong ứng dụng',
  featureUpdateDesc:
    'Có phiên bản mới thì tải ngay trong ứng dụng, kiểm tra SHA-256 rồi cài đặt, hiển thị tiến độ tải, có thể hủy bất cứ lúc nào',
  featureDesktopName: 'Trải nghiệm desktop',
  featureDesktopDesc:
    'Chạy nền ở khay hệ thống (xem tài khoản hiện tại, làm mới, chuyển tài khoản), tùy chỉnh hành vi khi đóng, mở bằng giao thức tùy chỉnh, khóa một phiên bản chạy',
  aboutAuthor: 'Tác giả',
  aboutAuthorAvatar: 'Ảnh đại diện tác giả',
  aboutGithubHome: 'Trang GitHub',
  aboutSponsor: 'Ủng hộ',
  aboutSponsorText:
    'Dự án miễn phí và mã nguồn mở. Nếu nó giúp bạn đỡ vất vả, bạn có thể mời tác giả một ly cà phê, hoàn toàn tự nguyện.',
  sponsorWechat: 'WeChat',
  sponsorAlipay: 'Alipay',
  aboutSponsorQrAlt: 'Mã QR nhận tiền {name}',
  aboutCredits: 'Lời cảm ơn và giấy phép',
  aboutCreditsText:
    'Dự án được phát hành mã nguồn mở theo giấy phép AGPL-3.0. Cảm ơn các dự án mã nguồn mở sau đã đi trước khám phá; dự án này học hỏi, tham khảo và triển khai lại dựa trên chúng:',
  creditAccountManager: 'Trình quản lý nhiều tài khoản Kiro, nguồn gốc phần triển khai API quản lý tài khoản của dự án (AGPL-3.0)',
  creditKiroGo: 'Dịch vụ Go chuyển tài khoản Kiro thành API tương thích OpenAI / Anthropic',
  creditKiroRs: 'Proxy tương thích Anthropic Claude API viết bằng Rust, chuyển yêu cầu thành Kiro API',
  creditNewApi: 'AI gateway kết nối mô hình, ứng dụng và Agent',
  creditSub2api: 'Nền tảng AI API gateway, phân phối và quản lý hạn mức gói đăng ký',
  creditKiro: 'Kho mã chính thức của Kiro',
  aboutCheckEmpty: 'Không nhận được kết quả kiểm tra phiên bản hợp lệ, vui lòng thử lại sau',
  aboutChecking: 'Đang kiểm tra cập nhật',
  aboutCheckingDetail: 'Đang kết nối GitHub để lấy phiên bản mới nhất, vui lòng đợi…',
  aboutCheckFailed: 'Kiểm tra cập nhật thất bại',
  aboutCheckFailedDetail: 'Bạn có thể thử lại sau, hoặc vào trang dự án để tải thủ công phiên bản mới nhất.',
  aboutUpToDate: 'Đã là phiên bản mới nhất',
  aboutCurrentVersion: 'Phiên bản hiện tại v{version}',
  aboutCheckingFooter: 'Đang kiểm tra, vui lòng không đóng…',
  aboutRecheck: 'Kiểm tra lại',
  aboutManualUpdate: 'Cập nhật thủ công',
  aboutGotIt: 'OK',
  aboutGroupTitle: 'Nhóm trao đổi người dùng',
  aboutGroupQrAlt: 'Mã QR nhóm QQ',
  aboutGroupTip: 'Quét bằng QQ để tham gia nhóm'
} satisfies Namespace<'app'>

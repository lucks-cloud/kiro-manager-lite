// Tiếng Việt · settings: màn hình cài đặt views/SettingsView.tsx
import type { Namespace } from '../types'
export default {
  appearanceTitle: 'Giao diện và hiển thị',
  language: 'Ngôn ngữ giao diện',
  languageSystem: 'Theo hệ thống ({name})',
  languageHint:
    'Có hiệu lực ngay. "Theo hệ thống" dùng ngôn ngữ ưu tiên của hệ điều hành, nếu không có trong danh sách sẽ dùng English',

  // Giao diện và hiển thị
  themeMode: 'Chủ đề',
  themeAuto: 'Tự động',
  themeLight: 'Sáng',
  themeDark: 'Tối',
  themeModeHint: 'Chọn chủ đề giao diện. "Tự động" chuyển sáng / tối theo hệ thống',
  primaryColor: 'Màu nhấn',
  colorViolet: 'Tím',
  colorSkyBlue: 'Xanh trời',
  colorCyan: 'Xanh ngọc',
  colorEmerald: 'Lục bảo',
  colorAmber: 'Hổ phách',
  colorSakura: 'Hồng',
  colorVermilion: 'Đỏ son',
  primaryColorHint: 'Chọn màu nhấn của giao diện, dùng cho nút, liên kết và trạng thái được chọn',
  layoutMode: 'Bố cục',
  layoutSide: 'Thanh bên',
  layoutTop: 'Thanh trên',
  layoutModeHint:
    'Thanh bên đặt điều hướng ở bên trái, Thanh trên đưa điều hướng lên đầu cửa sổ để vùng nội dung rộng hơn',
  fontMode: 'Phông chữ',
  fontSans: 'Không chân',
  fontSerif: 'Có chân',
  radiusMode: 'Bo góc',
  componentSize: 'Cỡ điều khiển',
  sizeDefault: 'Mặc định',
  sizeLarge: 'Lớn',
  privacyMode: 'Che thông tin riêng tư',
  privacyModeHint: 'Ẩn email, biệt danh, API Key và các thông tin riêng tư khác trong danh sách và chi tiết',
  usagePrecision: 'Credits 2 số lẻ',

  // Lần tự làm mới tiếp theo
  nextRefreshOff: 'Chưa bật, sẽ không tự chạy',
  nextRefreshRunning: 'Đang chạy lượt này…',
  countdownMinutes: 'sau {minutes} phút {seconds} giây',
  countdownSeconds: 'sau {seconds} giây',
  nextRefreshAt: 'Lần làm mới tiếp theo {time} ({countdown})',

  // Dùng chung cho làm mới tài khoản và API Key
  taskManager: 'Quản lý tác vụ',
  autoRefreshUsage: 'Tự làm mới mức sử dụng',
  skipExhausted: 'Bỏ qua khi dùng hết',
  autoRefreshTrashed: 'Tự làm mới trong Thùng rác',
  autoRefreshTrashedHint: 'Cần bật cả tùy chọn tự làm mới tương ứng ở trên. Bạn vẫn có thể làm mới thủ công.',
  creditUsageLabel: 'Credits đã dùng',
  usageApi: 'API mức sử dụng',
  usageApiRest: 'REST (q.*.amazonaws.com)',
  usageApiRestRecommended: 'REST (q.*.amazonaws.com, khuyên dùng)',
  usageApiCbor: 'CBOR (cổng app.kiro.dev)',
  usageApiManagementRecommended: 'API quản lý (management.*.kiro.dev, khuyên dùng)',
  usageRefreshInterval: 'Chu kỳ mức sử dụng',
  concurrency: 'Số luồng đồng thời',
  throttle: 'Giới hạn tần suất',
  throttleRule: 'Cứ làm mới {count} thì chờ {wait} rồi tiếp tục',
  throttleCountUnit: 'mục',
  throttleHint: 'Đặt thời gian chờ là 0 để không giới hạn',
  confirmBeforeDelete: 'Xác nhận trước khi xóa',

  // Làm mới tài khoản
  accountRefreshTitle: 'Làm mới tài khoản',
  autoRefreshKey: 'Tự làm mới token',
  autoRefreshKeyHint:
    'Chỉ làm mới các tài khoản sắp hết hạn trong 30 phút, tránh xoay vòng Refresh Token không cần thiết',
  proactiveRenewal: 'Gia hạn sớm cho IDE',
  proactiveRenewalHint:
    'Khi token của tài khoản đang kích hoạt trong IDE còn ~15 phút, refresh trước để Kiro IDE không bao giờ tự refresh',
  autoRefreshUsageHint:
    'Định kỳ lấy mức sử dụng credits và thông tin gói đăng ký của tài khoản theo chu kỳ và số luồng đồng thời bên dưới',
  refreshKeyLabel: 'Token',
  skipExhaustedCredits: 'Credits còn lại',
  skipExhaustedHint:
    'Tài khoản đã dùng hết credits sẽ không làm mới các mục đã bật và tự khôi phục khi đến thời điểm đặt lại hạn mức; token của tài khoản hiện tại trong IDE vẫn được làm mới như thường',
  keyRefreshInterval: 'Chu kỳ làm mới token',
  keyRefreshIntervalHint: 'Bao lâu kiểm tra một lần các token sắp hết hạn',
  usageRefreshIntervalHint: 'Bao lâu lấy một lần mức sử dụng credits và thông tin gói đăng ký',
  concurrencyHint: 'Số luồng quá cao dễ bị giới hạn tốc độ',
  accountTipScope:
    'Ứng dụng chỉ tự làm mới token cho tài khoản sắp hết hạn trong 30 phút. Khi tự làm mới mức sử dụng, ứng dụng bỏ qua tài khoản bị khóa hoặc có thông tin xác thực không còn hiệu lực. Cả hai tác vụ đều bắt đầu từ tài khoản lâu chưa kiểm tra nhất. Tốc độ phụ thuộc vào số luồng đồng thời và giới hạn tần suất ở trên.',
  accountTipSkipExhausted:
    'Hai công tắc "Token" và "Credits còn lại" của "Bỏ qua khi dùng hết" áp dụng cho làm mới tự động và làm mới toàn bộ khi không chọn tài khoản nào, và chỉ với các tài khoản đã dùng credits đến tổng hạn mức mà chưa đến thời điểm đặt lại; tài khoản đã bật thanh toán vượt mức không bị coi là dùng hết. Bật cả hai thì các tài khoản này bị bỏ qua hoàn toàn; khi làm mới "token và credits" cùng lúc mà chỉ bật một công tắc thì chỉ làm mới mục còn lại. Làm mới các tài khoản đã chọn và làm mới riêng trên thẻ không bị ảnh hưởng; sau khi nâng cấp gói hoặc bổ sung hạn mức, hãy làm mới thủ công một lần.',
  accountTipIdeAccount:
    'Công tắc "Token" trong mục "Bỏ qua khi dùng hết" không áp dụng cho tài khoản đang đăng nhập trong IDE. Token vẫn được làm mới như thường để thông tin xác thực đã lưu còn hiệu lực. Ngay cả khi chỉ cập nhật số credits đã dùng, ứng dụng có thể tự gia hạn token đã hết hạn một lần để truy vấn mức sử dụng.',
  accountTipLanes:
    'Làm mới token và làm mới mức sử dụng chạy trên hai kênh riêng, tính giờ riêng và có thể chạy đồng thời; một tài khoản không bao giờ bị cả hai bên làm mới cùng lúc.',
  accountTipManyAccounts:
    'Khi có nhiều tài khoản, nên tăng chu kỳ làm mới mức sử dụng; số yêu cầu khi lấy toàn bộ mức sử dụng tăng tuyến tính theo số tài khoản.',
  accountTipStartup:
    'Khi khởi động, nếu đã quá chu kỳ kể từ lần làm mới trước, việc làm mới sẽ bắt đầu ngay; tiến độ và đếm ngược thời gian chờ của giới hạn tần suất hiển thị trên thanh tiến độ phía trên và có thể dừng bất cứ lúc nào.',
  accountTipOverlap:
    'Đến hạn làm mới mức sử dụng mà lượt trước (tự động hoặc thủ công) chưa xong thì lượt này bị bỏ qua và dời sang chu kỳ sau, hai lượt không bao giờ chồng nhau; đến hạn làm mới token mà lượt trước chưa xong thì sẽ chạy bù ngay khi lượt đó kết thúc.',
  accountTipThrottle:
    'Giới hạn tần suất áp dụng cho cả làm mới token và mức sử dụng, thủ công lẫn tự động, không liên quan đến số luồng đồng thời: khi đã làm mới đủ số lượng đặt ra, chờ mọi yêu cầu đang chạy trả về rồi mới tạm dừng. Mỗi lượt tác vụ được đếm riêng.',
  accountTipMissedRounds:
    'Các lượt bị lỡ khi cửa sổ thu nhỏ xuống khay hệ thống hoặc khi máy tính ngủ rồi thức dậy đều tự động chạy bù, không cần mở lại cửa sổ.',
  accountTipProactiveRenewal:
    'Gia hạn sớm chỉ duy trì bộ hẹn giờ cho đúng một tài khoản đang kích hoạt trong IDE; gia hạn thành công thì ghi lại xuống đĩa và làm mới giao diện. Khi tài khoản đó không còn là tài khoản hiện tại của IDE, cơ chế này tự dừng và để IDE tự xử lý.',

  // Làm mới API Key
  apiKeyRefreshTitle: 'Làm mới API Key',
  apiKeyAutoRefreshUsageHint:
    'Định kỳ đồng bộ loại gói đăng ký và mức sử dụng credits của API Key, bật theo mặc định',
  apiKeySkipExhaustedHint:
    'API Key đã dùng hết credits sẽ không làm mới mức sử dụng và tự khôi phục khi đến thời điểm đặt lại hạn mức',
  apiKeyUsageRefreshIntervalHint: 'Mặc định đồng bộ 5 phút một lần',
  apiKeyConcurrencyHint: 'Số API Key được đồng bộ cùng lúc mỗi đợt; quá cao dễ bị giới hạn tốc độ',
  apiKeyConfirmBeforeDeleteHint: 'Hiện hộp thoại xác nhận trước khi xóa API Key',
  apiKeyTipStartup:
    'Khi bật lần đầu hoặc đã quá chu kỳ kể từ lần đồng bộ trước, ứng dụng sẽ tự chạy bù một lượt sau khi khởi động; tiến độ và đếm ngược thời gian chờ hiển thị trên thanh tiến độ phía trên và có thể dừng bất cứ lúc nào.',
  apiKeyTipOrder:
    'Đồng bộ tự động bắt đầu từ Key lâu chưa kiểm tra nhất; Key có thông tin xác thực mất hiệu lực sẽ bị bỏ qua.',
  apiKeyTipUsageApi:
    'Ba API mức sử dụng trả về cùng một hạn mức: API quản lý là API mà Kiro IDE dùng với API Key và được dùng mặc định; REST chỉ truy vấn được khu vực của Key, CBOR đi qua cổng web. Khi chọn REST hoặc CBOR, nếu API từ chối (400 / 401 / 403) sẽ tự chuyển sang API quản lý và truy vấn lại.',
  apiKeyTipSkipExhausted:
    '"Bỏ qua khi dùng hết" áp dụng cho đồng bộ tự động và làm mới toàn bộ khi không chọn gì: bỏ qua các Key đã dùng credits đến tổng hạn mức mà chưa đến thời điểm đặt lại. Làm mới các Key đã chọn và làm mới riêng trên thẻ không bị ảnh hưởng; sau khi nâng cấp gói hoặc bổ sung hạn mức, hãy làm mới thủ công một lần.',
  apiKeyTipThrottle:
    'Giới hạn tần suất áp dụng cho cả đồng bộ thủ công lẫn tự động, không liên quan đến số luồng đồng thời: khi đã làm mới đủ số lượng đặt ra, chờ mọi yêu cầu đang chạy trả về rồi mới tạm dừng. Đến hạn mà lượt trước chưa xong thì lượt này bị bỏ qua và dời sang chu kỳ sau.',
  apiKeyTipMissedRounds:
    'Các lượt bị lỡ khi cửa sổ thu nhỏ xuống khay hệ thống hoặc khi máy tính ngủ rồi thức dậy sẽ tự động chạy bù.',
  apiKeyTipFailure:
    'Khi đồng bộ thất bại, gói đăng ký và hạn mức của lần thành công gần nhất được giữ lại, chỉ cập nhật trạng thái lỗi.',

  // Proxy mạng
  proxyTitle: 'Proxy mạng',
  proxyEnabled: 'Bật proxy',
  proxyUrl: 'Địa chỉ proxy',
  proxySaved: 'Đã lưu địa chỉ proxy',
  testConnection: 'Kiểm tra kết nối',
  proxySaveFailed: 'Không thể lưu địa chỉ proxy. Vui lòng thử lại.',
  proxyTestTitle: 'Kiểm tra kết nối proxy',
  proxyTestHint: 'Chỉ dùng proxy đã lưu cho lần kiểm tra này. Trạng thái bật hoặc tắt proxy được giữ nguyên.',
  proxyTimeout: 'Kết nối vẫn hết thời gian chờ sau một lần tự động thử lại',
  proxyIpRateLimited: 'Trang kiểm tra giới hạn tần suất yêu cầu',
  proxyIpForbidden: 'Trang kiểm tra từ chối truy cập',
  proxyTipFormat:
    'Hỗ trợ http / https / socks5 / socks5h, có thể kèm tên người dùng và mật khẩu, ví dụ socks5h://tên-người-dùng:mật-khẩu@máy-chủ:cổng; không ghi giao thức thì xử lý như http, ví dụ 127.0.0.1:7890.',
  proxyTipProxied:
    'Các yêu cầu đi qua proxy: làm mới token tài khoản, truy vấn mức sử dụng credits và gói đăng ký, đăng nhập trực tuyến, hội thoại kiểm tra hoạt động của tài khoản và API Key, đồng bộ mức sử dụng API Key, đăng ký API Key, proxy cục bộ chuyển tiếp lên upstream, tìm kiếm web, kiểm tra mạng, cũng như kiểm tra và tải bản cập nhật ứng dụng.',
  proxyTipDirect: 'Cổng API Key gửi cuộc trò chuyện trực tiếp đến dịch vụ đích. Việc lấy danh sách mô hình tuân theo cài đặt đám mây. Trình duyệt tích hợp dùng proxy hệ thống.',
  proxyTipFallback:
    'Khi tắt công tắc hoặc để trống địa chỉ, các yêu cầu API dùng biến môi trường HTTPS_PROXY hoặc HTTP_PROXY. Nếu không có thì ứng dụng kết nối trực tiếp.',
  proxyTipSocks:
    'socks5 và socks5h hoạt động giống nhau: tên miền đích đều do proxy phân giải, máy này không truy vấn DNS. Nếu tên người dùng hoặc mật khẩu có ký tự đặc biệt như @ : /, cần mã hóa URL trước (ví dụ @ thành %40).',
  proxyTipApply:
    'Có hiệu lực ngay sau khi lưu, không cần khởi động lại; có thể xem IP đầu ra thực tế trong "Công cụ → Kiểm tra mạng".',

  cloudTitle: 'Tra cứu mô hình khả dụng và trò chuyện thử qua đám mây',
  cloudEnabled: 'Bật dịch vụ đám mây',
  cloudConfirmTitle: 'Trước khi bật dịch vụ',
  cloudAcknowledge: 'Xác nhận và bật',
  cloudScope: 'Chỉ truy vấn mô hình và trò chuyện trong hộp thoại kiểm tra của ứng dụng sử dụng địa chỉ bên dưới. Sau khi xác minh cục bộ tài khoản và API Key, ứng dụng tự động truy vấn các mô hình khả dụng.',
  cloudReconfirm: 'Sửa hoặc xóa địa chỉ hiện tại sẽ tắt dịch vụ. Kiểm tra lại địa chỉ và chế độ khi bật lại.',
  cloudToggleFailed: 'Không thể thay đổi cài đặt đám mây. Hãy kiểm tra địa chỉ hiện tại rồi thử lại.',
  cloudUrl: 'Địa chỉ đám mây',
  cloudInvalid: 'Nhập URL HTTPS, có thể kèm cổng. Bỏ thông tin đăng nhập, đường dẫn và tham số.',
  cloudSaved: 'Đã lưu địa chỉ đám mây',
  cloudSaveFailed: 'Không thể lưu địa chỉ đám mây',
  cloudConnected: 'Đã kết nối với Kiro qua đám mây trong {ms} ms',
  cloudFailed: 'Không thể kết nối với Kiro. Hãy kiểm tra mạng hoặc thử địa chỉ khác.',
  cloudAddressCheckFailed: 'Không thể xác minh địa chỉ. Hãy kiểm tra xem dịch vụ chuyển tiếp hoặc kết nối trực tiếp đã được triển khai đúng tại địa chỉ này chưa.',
  cloudOfficial: 'Chính thức',
  cloudRelay: 'Chuyển tiếp',
  cloudDirect: 'Trực tiếp',
  cloudRelayHint: 'Dịch vụ chuyển tiếp dùng hai lớp TLS. Ứng dụng kết nối đến máy chủ chuyển tiếp qua HTTPS, sau đó thiết lập TLS trực tiếp với Kiro hoặc AWS bên trong đường hầm; máy chủ chuyển tiếp chỉ chuyển dữ liệu đã mã hóa.',
  cloudDirectHint: 'Chế độ trực tiếp sử dụng HTTPS và AES-256-GCM. Máy chủ có thể giải mã yêu cầu và đọc token, API Key và nội dung trò chuyện kiểm tra. Chỉ dùng dịch vụ mà bạn tin cậy.',
  cloudCustom: 'Tùy chỉnh',
  cloudAdd: 'Thêm địa chỉ đám mây',
  cloudEdit: 'Chỉnh sửa địa chỉ đám mây',
  cloudEditHint: 'Địa chỉ mới chỉ thay thế địa chỉ cũ khi kiểm tra kết nối thành công.',
  cloudDelete: 'Xóa địa chỉ đám mây',
  cloudDeleteConfirm: 'Xóa địa chỉ tùy chỉnh {url}?',
  cloudDeleteActive: 'Địa chỉ này đang được sử dụng. Khi xóa, ứng dụng sẽ tắt dịch vụ đám mây và khôi phục địa chỉ mặc định {url}.',
  cloudDeleted: 'Đã xóa địa chỉ đám mây',
  cloudDeleteFailed: 'Không thể xóa địa chỉ đám mây',
  cloudDuplicate: 'Địa chỉ này đã có trong danh sách. Hãy chọn trực tiếp từ danh sách.',
  cloudTesting: 'Đang kiểm tra kết nối',
  cloudAddHint: 'Địa chỉ được thêm vào danh sách khi kiểm tra kết nối thành công. Hãy chọn địa chỉ trong danh sách và xác nhận để bật.',
  cloudPurpose:
    'Dùng đám mây để truy vấn mô hình và trò chuyện kiểm tra trong ứng dụng. Cài đặt này cũng áp dụng cho truy vấn mô hình sau khi thêm hoặc nhập tài khoản và API Key. {guide}',
  cloudGuide: 'Xem giới thiệu hai chế độ và hướng dẫn triển khai',
  cloudHint: 'Chọn địa chỉ và xác nhận để lưu và bật dịch vụ cùng lúc. Nhấn Thêm cạnh Tùy chỉnh để thêm máy chủ chuyển tiếp của bạn.',
  cloudPrivacy: 'Đăng nhập, xác minh thông tin xác thực, làm mới token định kỳ và truy vấn mức sử dụng đều dùng mạng cục bộ. Proxy cục bộ và cổng API Key áp dụng tùy chọn này cho truy vấn mô hình. Trò chuyện từ ứng dụng bên ngoài luôn dùng mạng cục bộ.',

  // Trình duyệt tích hợp
  browserTitle: 'Trình duyệt tích hợp',
  browserLocale: 'Khu vực trình duyệt',
  browserLocaleCustom: 'Tùy chỉnh…',
  browserLocaleApplyHint: 'Không cần khởi động lại ứng dụng. Tải lại các trang đang mở để áp dụng thay đổi.',
  customLocaleTag: 'Thẻ tùy chỉnh',
  customLocalePlaceholder: 'Ví dụ zh-Hant-HK',
  customLocaleCurrent: 'Đã lưu: {locale}',
  browserTipScope:
    'Áp dụng cho trình duyệt tích hợp và các cửa sổ bật lên. Cài đặt khu vực xác định ngôn ngữ ưu tiên. Mỗi trang web tự chọn đơn vị tiền tệ hiển thị.',
  browserTipSearch:
    'Danh sách thả xuống hỗ trợ tìm theo tên khu vực hoặc thẻ ngôn ngữ; chọn "Tùy chỉnh" để nhập bất kỳ thẻ BCP 47 nào.',
  browserTipApply:
    'Sau khi lưu, khu vực đã chọn sẽ áp dụng cho tiêu đề Accept-Language của các yêu cầu mới và ngôn ngữ trình duyệt mà các trang mới nhận được.',
  browserTipIndependent:
    'Không thay đổi ngôn ngữ giao diện của chính ứng dụng này, cũng không ảnh hưởng đến khu vực AWS của tài khoản.',
  browserTimeZone: 'Múi giờ trình duyệt',
  browserZoneSystem: 'Theo hệ thống',
  browserZoneFixed: 'Múi giờ tùy chỉnh',
  browserZoneSearch:
    'Tìm theo các thành phố phổ biến hoặc tên múi giờ IANA, hoặc chọn Tùy chỉnh để nhập tên.',
  browserZoneInvalid: 'Nhập tên múi giờ IANA hợp lệ, ví dụ Asia/Ho_Chi_Minh.',
  browserZoneSaveFailed: 'Không thể lưu múi giờ trình duyệt. Vui lòng thử lại.',
  browserZoneTip: 'Theo mặc định, trình duyệt dùng múi giờ hệ thống. Thay đổi múi giờ chỉ áp dụng cho trình duyệt tích hợp và các cửa sổ bật lên, không làm thay đổi giờ trên máy tính.',
  zoneShanghai: 'Thượng Hải',
  zoneHongKong: 'Hồng Kông',
  zoneTaipei: 'Đài Bắc',
  zoneTokyo: 'Tokyo',
  zoneSeoul: 'Seoul',
  zoneSingapore: 'Singapore',
  zoneHoChiMinh: 'TP. Hồ Chí Minh',
  zoneLosAngeles: 'Los Angeles',
  zoneDenver: 'Denver',
  zoneChicago: 'Chicago',
  zoneNewYork: 'New York',
  zoneLondon: 'Luân Đôn',
  zoneParis: 'Paris',
  zoneBerlin: 'Berlin',
  zoneSydney: 'Sydney',

  // Nhập hàng loạt
  importTitle: 'Nhập hàng loạt',
  importConcurrency: 'Số luồng đồng thời',
  importConcurrencyHint: 'Số tài khoản được xác minh cùng lúc; quá lớn có thể bị API giới hạn tốc độ',
  importTipRange:
    'Khoảng khuyên dùng là 10-100. Đặt quá lớn có thể gây nhiều lỗi "Xác minh thất bại", đặt quá nhỏ thì nhập chậm hơn.',
  importTipBatches:
    'Khi nhập hàng nghìn mục, việc xác minh được chia đợt theo số luồng này, không gửi tất cả yêu cầu cùng lúc.',
  importTipIndependent: 'Độc lập với số luồng đồng thời trong "Làm mới tài khoản", không ảnh hưởng lẫn nhau.',

  // Khay hệ thống
  trayTitle: 'Khay hệ thống',
  trayEnabled: 'Bật khay hệ thống',
  trayEnabledHint: 'Hiện biểu tượng trong khay hệ thống',
  closeAction: 'Khi bấm nút đóng',
  closeActionHint: 'Hành động khi bấm nút đóng cửa sổ',
  closeAsk: 'Hỏi mỗi lần',
  closeMinimize: 'Thu nhỏ xuống khay',
  closeQuit: 'Thoát ứng dụng',
  trayTipClick: 'Nhấp vào biểu tượng khay để mở bảng truy cập nhanh. Nhấp đúp để hiện cửa sổ chính.',
  trayTipRightClick: 'Nhấp chuột phải để làm mới hoặc chuyển tài khoản, sao chép email hay thoát ứng dụng.',
  trayTipMenu: 'Bảng chỉ hiển thị các tài khoản đã đăng nhập vào IDE, CLI và Crew. Chọn tài khoản để xem chi tiết.',

  // Quản lý dữ liệu
  dataTitle: 'Quản lý dữ liệu',
  dataDir: 'Thư mục dữ liệu',
  importExport: 'Nhập / Xuất',
  exportData: 'Xuất dữ liệu',
  importData: 'Nhập dữ liệu',
  resetData: 'Khởi tạo lại',
  backupScope:
    'tài khoản, Kiro API Key, lịch sử mức sử dụng của tài khoản và API Key, API Key của proxy cục bộ',
  dataTipExportScope:
    'Nội dung xuất: {scope}. Không bao gồm các mục cài đặt, cấu hình lắng nghe của reverse proxy, v.v.',
  dataTipPlaintext:
    'Xuất ra tệp .json dạng văn bản thuần, chứa thông tin xác thực tài khoản và các loại API Key; hãy bảo quản cẩn thận, đừng gửi cho người khác.',
  dataTipImport:
    'Chỉ nhập được tệp .json do ứng dụng này xuất; dữ liệu nhập sẽ thay thế tài khoản, API Key, lịch sử mức sử dụng và API Key reverse proxy tương ứng trên máy này, các dữ liệu khác giữ nguyên; xong sẽ tự khởi động lại ứng dụng. Tệp trong thư mục sao lưu cũng có thể nhập trực tiếp.',
  dataTipReset:
    'Khởi tạo lại sẽ khôi phục trước các cấu hình bên ngoài mà ứng dụng đã thay đổi (Machine ID, endpoint của Kiro IDE, tự động đồng ý thao tác AI, agent desktop đã ghi), rồi xóa toàn bộ dữ liệu, nhật ký, lịch sử và thư mục sao lưu, giống như mới cài đặt; xong sẽ tự khởi động lại ứng dụng.',
  exportFailed: 'Xuất thất bại',
  exported: 'Đã xuất dữ liệu',
  readBackupFailed: 'Không đọc được bản sao lưu',
  importAccounts: '{count} tài khoản',
  importApiKeys: '{count} Kiro API Key',
  importProxyKeys: '{count} API Key reverse proxy',
  importUsageHistory: 'lịch sử mức sử dụng',
  listSeparator: ', ',
  importExportedAt: 'Thời gian xuất: {time}',
  importExportedAtVersion: 'Thời gian xuất: {time} (v{version})',
  importIncludes: 'Bao gồm: {items}',
  importNothing: 'không có nội dung có thể nhập',
  importReplaceNote:
    'Phần có trong tệp sẽ thay thế dữ liệu tương ứng trên máy này; phần không có, cùng cài đặt và các dữ liệu khác, giữ nguyên. Xong sẽ tự khởi động lại ứng dụng.',
  importNewerSchema:
    'Tệp này đến từ phiên bản ứng dụng mới hơn; phần mà phiên bản này hiểu được sẽ nhập như thường, phần còn lại bị bỏ qua.',
  importOk: 'Nhập và khởi động lại',
  importFailed: 'Nhập thất bại',
  resetContent:
    'Xóa toàn bộ tài khoản, API Key, cài đặt, cấu hình proxy cục bộ và API Key reverse proxy, nhật ký, lịch sử và mọi bản sao lưu trong thư mục sao lưu, giống như mới cài đặt.',
  resetIrreversible: 'Thao tác này không thể hoàn tác; xong sẽ tự khởi động lại ứng dụng.',
  resetOk: 'Xác nhận khởi tạo lại',
  resetFailed: 'Khởi tạo lại thất bại',

  // Sao lưu định kỳ
  backupTitle: 'Sao lưu định kỳ',
  backupEnabledHint: 'Khi bật, ứng dụng sao lưu ngầm theo chu kỳ bên dưới, nội dung giống hệt "Xuất dữ liệu"',
  backupCycle: 'Chu kỳ',
  backupHourUnit: 'giờ',
  backupMinuteUnit: 'phút',
  monthDay: 'Ngày {day}',
  backupNextRun: '· Lần chạy tiếp theo {time}',
  backupKeep: 'Số bản giữ lại',
  backupKeepPrefix: 'Mới nhất',
  backupKeepSuffix: 'bản',
  backupKeepHint: 'Bản sao lưu cũ vượt quá số này sẽ tự xóa sau lần sao lưu kế tiếp',
  backupDir: 'Thư mục sao lưu',
  backupStatus: 'Lần sao lưu trước: {last} · Hiện có {count} bản',
  backupLastError: '({error})',
  backupNever: 'Chưa từng sao lưu',
  backupLastFailed: '{time} (thất bại)',
  backupNow: 'Sao lưu ngay',
  openBackupDir: 'Mở thư mục sao lưu',
  backupFailed: 'Sao lưu thất bại',
  backupFailedReason: 'Sao lưu thất bại: {error}',
  backupDone: 'Đã sao lưu vào thư mục sao lưu',
  backupTipContent:
    'Tệp sao lưu giống hệt "Xuất dữ liệu" (.json văn bản thuần) và cũng chứa thông tin xác thực, hãy bảo quản cẩn thận.',
  backupTipMissed:
    'Bản sao lưu bị lỡ khi ứng dụng không mở hoặc máy tính đang ngủ sẽ được bù một lần sau lần khởi động hoặc thức dậy tiếp theo, không bù lặp lại theo số lần đã lỡ.'
} satisfies Namespace<'settings'>

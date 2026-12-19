// Tiếng Việt · proxy：本地反代：proxyServer / proxyUpstream / proxyClients / proxyClientInstall / proxyKeys / proxyConvert 等
import type { MainNamespace } from '../types'
export default {
  // ---- proxyServer.ts ----
  requestBodyTooLarge: 'Nội dung yêu cầu quá lớn',
  noAvailableAccount: 'Không có tài khoản khả dụng',
  modelUnspecified: '(chưa chỉ định)',
  apiKeyInvalid: 'API Key không đúng',
  missingQueryParam: 'Thiếu tham số truy vấn {name}',
  missingField: 'Thiếu {name}',
  onlyPost: 'Chỉ chấp nhận POST',
  onlyGet: 'Chỉ chấp nhận GET',
  bodyNotJson: 'Nội dung yêu cầu không phải JSON',
  bodyInvalidJson: 'Nội dung yêu cầu không phải JSON hợp lệ',
  kiroWebSearchFailed: 'Tìm kiếm web của Kiro thất bại: {error}',
  adminApiKeyRequired: 'API quản trị yêu cầu API Key hợp lệ',
  unsupportedAdminRoute: 'Endpoint quản trị không được hỗ trợ: {path}',
  unsupportedPath: 'Đường dẫn không được hỗ trợ: {path}',
  fieldEmpty: '{field} không được để trống',
  proxyNotRunning: 'Proxy cục bộ chưa khởi động, hãy bật công tắc ở trên trước',
  invalidPath: 'Đường dẫn không hợp lệ',
  requestTimeout: 'Yêu cầu quá thời gian chờ ({seconds} giây)',
  portInUse: 'Cổng {port} đã bị chiếm, hãy thử cổng khác',

  // ---- proxyUpstream.ts ----
  poolPickAccountGroup: 'Hãy chọn nhóm tài khoản trong "Chỉ định nhóm" trước',
  poolPickKeyGroup: 'Hãy chọn nhóm API Key trong "Chỉ định nhóm" trước',
  poolPickAccounts: 'Hãy chọn tài khoản trong "Chỉ định tài khoản" trước',
  poolPickKeys: 'Hãy chọn API Key trong "Chỉ định API Key" trước',
  poolGroupNoAccount: 'Nhóm đã chọn không có tài khoản khả dụng',
  poolGroupNoKey: 'Nhóm đã chọn không có API Key khả dụng',
  poolSelectedAccountMissing: 'Tài khoản được chỉ định không tồn tại hoặc đã bị xóa',
  poolSelectedKeyMissing: 'API Key được chỉ định không tồn tại hoặc đã bị xóa',
  poolNoAccount: 'Không có tài khoản khả dụng, hãy thêm tài khoản trước',
  poolNoKey: 'Không có API Key khả dụng, hãy thêm API Key trước',
  modelListEmpty: 'Upstream trả về danh sách mô hình trống',
  fetchModelsFailed: 'Lấy danh sách mô hình thất bại: {error}',
  noAvailableEndpoint: 'Không có endpoint khả dụng',
  clientDisconnected: 'Client đã ngắt kết nối',
  noResponseBody: 'không có nội dung phản hồi',
  upstreamEmptyResponse:
    'Upstream trả về phản hồi trống, có thể tài khoản không có quyền dùng mô hình này hoặc đã hết hạn mức',
  refreshCredentialsFailed: 'Làm mới thông tin xác thực thất bại: {error}',
  retryRefreshFailed: '{email}: làm mới thông tin xác thực thất bại, chuyển sang tài khoản tiếp theo',
  retryNextMember: '{email}: {reason}, chuyển sang tài khoản tiếp theo',
  retryRound: '{email}: {reason}, thử lại lần {round}/{total}',
  retryExhausted: '{email}: thử lại {count} lần vẫn thất bại, chuyển sang tài khoản tiếp theo',

  // ---- proxyKeys.ts ----
  defaultKeyName: 'Mặc định',
  demotedKeyName: 'Key mặc định cũ',
  defaultKeyCannotDisable: 'Không thể tắt Key đang dùng, hãy chuyển sang Key khác trước',
  keyNotFound: 'Key này không tồn tại, có thể đã bị xóa',
  defaultKeyCannotDelete: 'Không thể xóa Key mặc định, nhưng có thể tạo lại',
  disabledKeyCannotBeDefault: 'Không thể đặt Key đã tắt làm mặc định, hãy bật trước',
  apiKeyNotConfigured: 'Proxy cục bộ yêu cầu API Key nhưng chưa được thiết lập, hãy tạo một Key ở trang "Proxy cục bộ"',
  keyDisabled: 'API Key "{name}" đã bị tắt',
  keyQuotaExhausted: 'API Key "{name}" đã dùng hết hạn mức ({used} / {limit})',

  // ---- localPorts.ts ----
  portNotOccupied: 'Cổng {port} không bị tiến trình nào khác chiếm',
  portReleased: 'Đã giải phóng cổng {port} (tiến trình cũ PID {pids})',
  portStillOccupied: 'Cổng {port} vẫn bị PID {pids} chiếm, có thể cần đóng chương trình đó thủ công',
  listSeparator: ', ',

  // ---- proxyLogStore.ts ----
  requestUnfinishedOnExit: 'Yêu cầu chưa hoàn tất khi ứng dụng thoát',

  // ---- proxyClientInstall.ts ----
  installLabelCommand: 'lệnh {binary}',
  pickExecutableTitle: 'Chọn tệp thực thi {binary}',
  executableFilter: 'Tệp thực thi',
  pickAppTitle: 'Chọn {name}',
  appFilter: 'Ứng dụng',
  pickInstallDirTitle: 'Chọn thư mục cài đặt chứa {exe}',
  pickedPathMissing: 'Vị trí đã chọn không tồn tại',
  binaryNotFoundInPicked: 'Không tìm thấy tệp thực thi {binary} ở vị trí đã chọn',
  pickAppBundle: 'Hãy chọn một ứng dụng .app',
  wrongAppPicked: 'Mục đã chọn không phải {name} (bundle id là {id})',
  exeNotFoundInDir: 'Không tìm thấy {exe} trong thư mục đã chọn',

  // ---- proxyClients.ts ----
  appNotFound: 'Không tìm thấy {name}',
  invalidJsonFile: '{file} không phải JSON hợp lệ, hãy kiểm tra thủ công trước',
  restartUnsupported:
    'Hiện chỉ hỗ trợ khởi động lại tự động trên macOS và Windows, hãy thoát {name} thủ công rồi mở lại',
  restartUnsupportedDeepseek:
    'Hiện chỉ hỗ trợ khởi động lại tự động trên macOS và Windows, hãy thoát thủ công rồi mở lại DeepSeek Harness',
  restartUnsupportedClaude:
    'Hiện chỉ hỗ trợ khởi động lại tự động trên macOS và Windows, hãy thoát hẳn thủ công rồi mở lại Claude',
  restartUnsupportedCursor:
    'Hiện chỉ hỗ trợ khởi động lại tự động trên macOS và Windows, hãy thoát hẳn Cursor thủ công rồi mở lại',
  quitFailed: '{name} không tự thoát được, hãy thoát thủ công rồi mở lại',
  quitFailedTray: '{name} không tự thoát được, hãy thoát hẳn thủ công (kể cả biểu tượng ở khay hệ thống) rồi mở lại',
  quitFailedUnsaved:
    '{name} không tự thoát được (có thể có tệp chưa lưu đang chờ bạn xác nhận), hãy thoát thủ công rồi mở lại',
  launchFailed: 'Không thể khởi động {name}: {error}',
  workbuddyInvalidJson:
    '{file} không phải JSON chuẩn. Đã dừng ghi để không ghi đè mô hình tùy chỉnh của bạn, hãy kiểm tra tệp này trước',
  workbuddyUnknownFormat: 'Không nhận ra định dạng của {file} (phải là mảng hoặc { models: [...] })',
  vscodeInvalidJson:
    '{file} không phải JSON chuẩn (có thể đã thêm chú thích hoặc dấu phẩy cuối thủ công). Đã dừng ghi để không ghi đè cấu hình của bạn, hãy kiểm tra tệp này trước',
  vscodeNotArray: '{file} phải là một mảng',
  cursorInstalling: 'Đang cài đặt Cursor++ ngoại tuyến từ gói tích hợp…',
  cursorInstallFailed: 'Không thể cài đặt Cursor++ ngoại tuyến. Hãy kiểm tra đường dẫn cài đặt Cursor và quyền ghi.',
  cursorApplyDone: 'Đã lưu cấu hình nhà cung cấp cho Cursor++.',
  cursorRestoreDone: 'Đã khôi phục cài đặt kết nối Cursor++.',
  codexAppQuitFailed: 'Bản desktop của Codex không tự thoát được, hãy thoát hẳn thủ công (Cmd+Q) rồi thử lại',
  codexAppNotFound:
    'Không tìm thấy ChatGPT.app (bản desktop của Codex), hãy kiểm tra xem nó đã được cài trong "Ứng dụng" chưa',
  codexAppLaunchUnsupported:
    'Hiện chỉ hỗ trợ khởi động tự động trên macOS, hãy thoát hẳn thủ công rồi mở lại bản desktop của Codex',
  systemProxyLoopback:
    'Proxy hệ thống ({host}:{port}) đang chuyển tiếp yêu cầu cục bộ ra máy chủ từ xa nên client không kết nối được tới proxy. Hãy đặt 127.0.0.1/8 thành DIRECT (kết nối trực tiếp) trong quy tắc của công cụ proxy rồi thử lại.',
  runInTerminalManually: 'Hãy tự chạy lệnh này trong terminal: {command}',
  launchNotSupported: 'Client này không hỗ trợ khởi động tự động',
  installHintCli: 'Không tìm thấy lệnh {binary}. Cài đặt: {command}',
  installHintApp: 'Không tìm thấy {name}, có thể nhấp liên kết phía trên để cài đặt nhanh.',
  installHintClaudeApp: 'Không tìm thấy bản desktop của Claude, có thể nhấp liên kết phía trên để cài đặt nhanh.',
  installHintCodexApp:
    'Không tìm thấy bản desktop của Codex (ChatGPT), có thể nhấp liên kết phía trên để cài đặt nhanh.',
  installHintDeepseek:
    'Không tìm thấy dsh. Cài đặt: npm i -g @deepseek-ai/dsh, hoặc chạy npx @deepseek-ai/dsh web một lần trước.',
  installHintDeepseekApp:
    'Không tìm thấy bản desktop của DeepSeek Harness, có thể nhấp liên kết phía trên để cài đặt nhanh.',
  deepseekAppNotLaunched: 'Hãy mở bản desktop của DeepSeek Harness một lần trước để nó tạo thư mục profile',
  installNotDetected: 'Không phát hiện bản cài đặt của {target}',
  apiKeyRequiredForApply: 'Hãy thiết lập API Key cho proxy trước rồi mới ghi cấu hình client',
  noBackup: 'Không có bản sao lưu, không thể khôi phục',
  clientBackupMoved: 'Đường dẫn đến tệp cấu hình của ứng dụng khách đã thay đổi. Tệp gốc và bản sao lưu vẫn được giữ nguyên. Hãy chuyển về thư mục cấu hình ban đầu rồi thử lại.',
  codexGlobalProvider:
    'config.toml đặt model_provider toàn cục = "{provider}", khi không có --profile thì codex sẽ dùng nó thay vì proxy này.'
} satisfies MainNamespace<'proxy'>

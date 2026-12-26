// Tiếng Việt · kiro：Kiro 相关能力：权限、对话、CLI 登录、进程控制、联网搜索、API Key、订阅、模型能力、网关统计等
import type { MainNamespace } from '../types'
export default {
  // Chung
  listSeparator: ', ',
  errorSeparator: '; ',
  unknownError: 'Lỗi không xác định',
  cancelled: 'Đã hủy',
  noResponseBody: 'không có nội dung phản hồi',

  // Tự động chấp thuận lệnh: settings.json và permissions.yaml (kiroPermissions.ts)
  permissionsTrustedLabel: 'Cài đặt Kiro IDE: kiroAgent.trustedCommands',
  permissionsDenylistNote: 'Danh sách chặn lệnh vẫn còn {count} mục, có mức ưu tiên cao hơn quy tắc cho phép',
  permissionsIdeNotFound: 'Không tìm thấy thư mục dữ liệu người dùng của Kiro IDE, đã bỏ qua mục này',
  permissionsSettingsVerifyFailed: 'Xác minh cài đặt Kiro sau khi ghi thất bại: {file}',
  permissionsJsonActive:
    'Hiện đang áp dụng permissions.json; khi tạo tệp YAML, tệp đó sẽ được ưu tiên hơn, hãy tự chuyển các quy tắc sang permissions.yaml trước',
  permissionsYamlNoRules:
    'permissions.yaml thiếu khóa cấp cao nhất rules, không nhận dạng được định dạng, đã bỏ qua việc tự động sửa',
  permissionsYamlLabel: 'Quy tắc quyền của Kiro Agent: permissions.yaml',
  permissionsYamlDenyNote: 'Cùng cấu hình này có quy tắc deny cho {caps}, có mức ưu tiên cao hơn quy tắc cho phép',
  permissionsDenylistReason: 'kiroAgent.commandDenylist có {count} quy tắc chặn ({items})',
  permissionsYamlDenyReason: 'permissions.yaml có quy tắc deny cho {caps}',
  permissionsNothingWritable: 'Không có cấu hình Kiro nào để ghi',
  permissionsWriteSettingsFailed: 'Ghi cài đặt Kiro thất bại: {error}',
  permissionsWriteYamlFailed: 'Ghi permissions.yaml thất bại: {error}',
  permissionsWriteNothing: 'Không ghi được cấu hình Kiro nào',

  // Kiểm tra hội thoại và danh sách mô hình (kiroChat.ts)
  chatAllArnRejected: 'Tất cả ứng viên profileArn đều bị từ chối',
  rawBodyTruncated: '{body}… (đã cắt bớt)',
  chatThinkingOnly: 'Chỉ trả về {count} ký tự nội dung suy nghĩ, không có nội dung chính',
  chatEmptyResponse: 'Kiro không trả về nội dung, suy luận hoặc lệnh gọi công cụ',
  chatInvalidStream: 'Luồng sự kiện từ máy chủ không đầy đủ hoặc sai định dạng',
  chatModelRestricted: 'Kiro đã tạm thời hạn chế tài khoản này sử dụng mô hình do có quá nhiều lần từ chối nội dung. Vui lòng thử lại sau.',
  chatContentFiltered: 'Kiro đã chặn yêu cầu theo chính sách nội dung. Hãy kiểm tra thông tin đầu vào và lịch sử trò chuyện.',
  chatTestFailed: 'Kiểm tra hội thoại thất bại',
  chatApiKeyInvalid: 'API Key không đúng định dạng',

  // Mở / đóng / khởi động lại Kiro IDE (kiroProcess.ts)
  ideBroughtToFront: 'Đã đưa Kiro IDE lên phía trước',
  ideStarted: 'Đã khởi động Kiro IDE',
  crewStarted: 'Đã khởi động Kiro Crew',
  ideExecutableNotFound: 'Không tìm thấy tệp thực thi của Kiro IDE, vui lòng tự mở',
  ideNotRunning: 'Kiro IDE hiện không chạy',
  ideClosed: 'Đã đóng Kiro IDE',
  ideCloseFailed: 'Không đóng được Kiro IDE, vui lòng tự thoát',
  ideQuitFailed: 'Không thoát được Kiro IDE, vui lòng tự đóng rồi mở lại. Thông tin xác thực đã được ghi ra đĩa',
  ideClosedButNotFound: 'Đã đóng Kiro IDE nhưng không tìm thấy tệp thực thi, vui lòng tự mở',
  ideRestarted: 'Đã khởi động lại Kiro IDE',
  crewRestarted: 'Đã khởi động lại Kiro Crew',
  crewStartFailed: 'Không thể khởi động Kiro Crew. Hãy kiểm tra bản cài đặt trên máy tính rồi mở ứng dụng theo cách thủ công.',

  // Ghi thông tin xác thực Kiro CLI (kiroCliAuth.ts)
  cliDbNotFound: 'Không tìm thấy cơ sở dữ liệu của kiro-cli, hãy cài đặt và chạy / đăng nhập kiro-cli ít nhất một lần trước',
  cliKeychainWriteFailed: 'Ghi vào Keychain {service} thất bại: {error}',
  cliBinaryNotFound: 'Không tìm thấy tệp thực thi kiro-cli, đã bỏ qua xác minh',
  cliWhoamiFailed: 'Chạy whoami thất bại',
  cliSocialProviderUnsupported: 'Đăng nhập mạng xã hội chỉ hỗ trợ Github / Google, nhận được: {provider}',
  cliClientRequired: 'Tài khoản IdC / BuilderId cần clientId và clientSecret mới ghi được vào kiro-cli',
  cliNoKeychain: 'Nền tảng hiện tại không ghi Keychain, chỉ ghi vào data.sqlite3 (kiro-cli sẽ đọc từ đó)',
  cliRecognizedAs: 'kiro-cli nhận dạng là: {type}',
  cliVerifyFailed: 'Xác minh không thành công: {error}',

  // Biến môi trường KIRO_API_KEY (kiroCliEnv.ts)
  cliEnvKeyInvalid: 'API Key không đúng định dạng, chưa ghi',
  cliEnvPathChanged: 'Thư mục cấu hình shell đã thay đổi. Cấu hình và bản ghi cũ vẫn được giữ lại. Hãy khôi phục thiết lập thư mục ban đầu rồi xóa chúng.',
  cliEnvWindowsLocation: 'Biến môi trường người dùng của Windows (dùng chung cho PowerShell / cmd)',

  // Tìm kiếm web (kiroWebSearch.ts)
  searchQueryEmpty: 'Từ khóa tìm kiếm trống',
  mcpNotJson: 'MCP trả về dữ liệu không phải JSON: {body}',
  mcpToolFailed: 'MCP báo web_search thực thi thất bại',
  mcpEmptyContent: 'MCP trả về nội dung trống',
  mcpResultNotJson: 'Kết quả tìm kiếm MCP trả về không phải JSON hợp lệ: {body}',
  searchFailed: 'Tìm kiếm thất bại: {error}',

  // Gói đăng ký (kiroSubscription.ts)
  subscriptionNoAccessToken: 'Tài khoản thiếu AccessToken, không thể truy vấn gói đăng ký',
  portalHomeFailed: 'Mở trang chủ cổng thông tin thất bại: HTTP {status}',
  portalNoCsrf: 'Trang chủ cổng thông tin không trả về CSRF token, thông tin xác thực có thể đã mất hiệu lực',
  portalNoUserId: 'Trang chủ cổng thông tin không cấp UserId, thông tin xác thực có thể đã mất hiệu lực',
  subscriptionTypeMissing: 'Thiếu loại gói đăng ký',
  subscriptionAlreadyActive: 'Tài khoản này đã có gói đăng ký, không thể tạo liên kết đăng ký mới',
  subscriptionNoPaymentUrl: 'API không trả về liên kết thanh toán',

  // Kiểm tra khả năng của phiên bản Kiro (kiroCapability.ts)
  capabilityNoInstallDir: 'Không tìm thấy thư mục cài đặt Kiro, đã bỏ qua kiểm tra khả năng của phiên bản',
  capabilityNoExtension: 'Không tìm thấy tệp tiện ích mở rộng kiro-agent, đã bỏ qua kiểm tra khả năng của phiên bản',
  capabilityNoOverride: 'Kiro hiện tại không đọc phần ghi đè endpoint krsEndpoints / cpsEndpoints',
  capabilityNoOverrideVersion: 'Kiro {version} hiện tại không đọc phần ghi đè endpoint krsEndpoints / cpsEndpoints',

  // Quản lý API Key bằng thông tin xác thực tài khoản (kiroApiKey.ts)
  accountNoCredentials: 'Tài khoản thiếu thông tin xác thực',
  controlPlaneFailed: 'Gọi control plane của Kiro thất bại',
  apiKeyNameRequired: 'Tên Key không được để trống',
  apiKeyNameTooLong: 'Tên Key không được vượt quá 64 ký tự',
  apiKeyNoRawKey: 'Upstream báo thành công nhưng không có API Key đầy đủ nhận dạng được, vui lòng thử lại sau',
  apiKeyPrefixOnly: 'Upstream chỉ trả về tiền tố Key, không có bản rõ đầy đủ, vui lòng thử lại sau',
  apiKeyIdMissing: 'Thiếu keyId cần xóa',

  // Gateway API Key và endpoint của IDE (keyGateway.ts / kiroSettings.ts)
  gatewayNoApiKey: 'Gateway Key: chưa cấu hình API Key',
  gatewayListenFailed: '{label} lắng nghe thất bại: {error}',
  portsMustDiffer: 'Cổng KRS và CPS không được trùng nhau',
  endpointVerifyFailed: 'Xác minh endpoint Kiro sau khi ghi thất bại, đã khôi phục cấu hình ban đầu: {file}',
  gatewayTakenOver:
    'Kiro IDE đã bị một gateway cục bộ khác tiếp quản ({endpoints}). Hãy tắt gateway cục bộ khác hoặc công cụ tương tự trước.',
  gatewayPortInUse: 'Cổng {port} đang được chương trình khác hoặc gateway cục bộ sử dụng',
  gatewayCurrentKiro: 'phiên bản Kiro hiện tại',
  gatewayUnsupported:
    'Phát hiện {label}, phiên bản này không hỗ trợ gateway cục bộ. Hãy nâng cấp Kiro lên 0.12.xxx trở lên rồi sử dụng.',

  // Đọc thông tin xác thực Kiro IDE cục bộ (kiroAuth.ts)
  localTokenMissing:
    'Không tìm thấy kiro-auth-token.json hoặc thiếu refreshToken, vui lòng đăng nhập trong Kiro IDE trước',
  localRegistrationMissing: 'Không tìm thấy tệp đăng ký client, hãy chắc chắn rằng bạn đã đăng nhập xong trong Kiro IDE'
} satisfies MainNamespace<'kiro'>

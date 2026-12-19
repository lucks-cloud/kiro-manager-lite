// Tiếng Việt · service：账号与 API Key 服务、IPC 处理、表格导出、机器码、数据备份、网络检测
import type { MainNamespace } from '../types'
export default {
  // ============ Chung ============
  listSeparator: ', ',
  errorSeparator: '; ',
  unknownError: 'Lỗi không xác định',

  // ============ API Key và gateway (keyService.ts) ============
  regionInvalid: 'Định dạng khu vực không hợp lệ, chỉ cho phép chữ thường, chữ số và dấu gạch ngang',
  regionRequired: 'Khu vực không được để trống',
  apiKeyPrefixInvalid: 'API Key phải bắt đầu bằng ksk_',
  apiKeyFormatInvalid: 'API Key không đúng định dạng',
  portInvalid: 'Cổng {name} phải là số nguyên trong khoảng 1024–65535',
  portsMustDiffer: 'Cổng KRS và CPS không được trùng nhau',
  endpointRepaired: 'Phát hiện endpoint của Kiro IDE bị ghi đè, đã tự động khôi phục về gateway cục bộ',
  apiKeyExists: 'API Key này đã tồn tại',
  apiKeyNotFound: 'Không tìm thấy API Key này',
  groupNotFound: 'Không tìm thấy nhóm này',
  activeKeyCannotTrash:
    'Không thể chuyển Key đang dùng để tiếp quản vào thùng rác. Hãy chọn Key khác hoặc tắt tiếp quản trước',
  activeKeyRegionChanged:
    'Đã đổi khu vực của Key hiện tại thành {region}, áp dụng ngay cho các yêu cầu gateway tiếp theo. Vui lòng đồng bộ lại hạn mức',
  keyRegionChanged: 'Đã đổi khu vực thành {region}. Vui lòng đồng bộ lại hạn mức của Key này',
  activeKeyCannotDelete: 'Key này đang được chọn để tiếp quản. Hãy chọn Key khác hoặc tắt tiếp quản trước',
  gatewayNotEnabled: 'Gateway API Key chưa bật. Hãy bật gateway rồi mới chuyển',
  activeKeyUpdated: 'Đã cập nhật Key tiếp quản, yêu cầu gateway tiếp theo sẽ dùng Key mới',
  apiKeyReplaced: 'API Key đã bị xóa hoặc thay thế',
  forcedPortsStillBusy:
    'Đã tiếp quản cưỡng bức endpoint của Kiro IDE, nhưng cổng {ports} vẫn đang bị chiếm. Vui lòng tự đóng chương trình tương ứng',
  forcedStoppedGateways: 'Đã đóng các gateway cục bộ khác (cổng {ports}) và tiếp quản cưỡng bức endpoint của Kiro IDE',
  forcedNoOtherGateway:
    'Đã tiếp quản cưỡng bức endpoint của Kiro IDE, không phát hiện tiến trình gateway cục bộ nào khác đang chạy',
  addKeyBeforeEnable: 'Hãy thêm API Key trước khi bật gateway',
  selectKeyBeforeEnable: 'Hãy chọn một API Key trước khi bật gateway',
  kiroIdeNotInstalled:
    'Không tìm thấy thư mục dữ liệu người dùng của Kiro IDE. Hãy cài đặt và khởi động Kiro IDE một lần trước',
  selectedKeyReplaced: 'API Key đã chọn đã bị xóa hoặc thay thế, vui lòng chọn lại',
  takeoverEnabled: 'Đã bật tiếp quản bằng API Key. Hãy khởi động lại Kiro IDE để endpoint có hiệu lực',
  forcedNoteWithEnabled: '{note}. {opened}',
  takeoverDisabled:
    'Đã tắt tiếp quản bằng API Key và xóa Key hiện tại. Hãy khởi động lại Kiro IDE để khôi phục dịch vụ chính thức',
  disableBeforePortChange: 'Hãy tắt tiếp quản trước khi đổi cổng',
  gatewayConfigSaved: 'Đã lưu cấu hình gateway',
  takeoverRestoreFailed: 'Khôi phục tiếp quản bằng API Key lần trước thất bại: {error}',

  // ============ Tài khoản: xác minh, làm mới, chuyển, ghi vào Kiro CLI (accountService.ts) ============
  refreshTokenMissing: 'Thiếu Refresh Token',
  idcClientRequired: 'Tài khoản IdC cần cung cấp cả Client ID và Client Secret',
  oidcCredentialsMissing: 'Thiếu thông tin xác thực làm mới OIDC (clientId / clientSecret)',
  accountNoCredentials: 'Tài khoản thiếu thông tin xác thực',
  tokenRefreshFailed: 'Làm mới Token thất bại',
  tokenRefreshFailedWithReason: 'Làm mới Token thất bại: {error}',
  tokenExpiredRefreshFailed: 'Token đã hết hạn và làm mới thất bại: {error}',
  syncSkipNotActive: 'Tài khoản này không phải tài khoản đang dùng trong Kiro IDE, đã bỏ qua đồng bộ ra đĩa',
  syncSkipNoToken: 'Không tìm thấy kiro-auth-token.json trên máy (IDE chưa đăng nhập), đã bỏ qua đồng bộ ra đĩa',
  syncFailed: 'Đồng bộ ra đĩa thất bại: {error}',
  switchRefreshFailed:
    'Làm mới Token thất bại, đã hủy chuyển tài khoản để tránh Kiro IDE bị đăng xuất cưỡng bức. Nguyên nhân: {error}',
  enterpriseArnFound: 'Đã lấy được profileArn thực của tài khoản Enterprise: {arn}',
  usageNoResult: 'API mức sử dụng không trả về kết quả nhận dạng được',
  arnCandidateFailed: 'profileArn {arn} xác minh thất bại, thử ứng viên tiếp theo',
  arnDefaultWritten: 'Không xác minh được thực tế, đã ghi profileArn theo quy tắc mặc định: {arn}',
  arnOmitted: '(không ghi)',
  staleRegistrationsPruned: 'Đã dọn {count} tệp đăng ký client cũ',
  cliClientRequired: 'Tài khoản IdC / BuilderId cần clientId và clientSecret mới ghi được vào kiro-cli',
  cliRefreshFailed:
    'Làm mới Token thất bại, đã hủy ghi để tránh kiro-cli lưu thông tin xác thực đã mất hiệu lực. Nguyên nhân: {error}',

  // ============ Machine ID (kiroMachineId.ts) ============
  sharedDeviceIdLabel: 'deviceid dùng chung',
  machineIdFileLabel: 'Tệp machineid',
  machineIdWriteFailed: 'Ghi {label} thất bại: {error}',
  storageJsonInvalid: 'storage.json không phải JSON hợp lệ, đã dừng ghi. Vui lòng kiểm tra tệp này trước',
  sqliteUnsupported: 'Môi trường chạy hiện tại không hỗ trợ SQLite, không thể xử lý state.vscdb',
  registryWriteFailed: 'Ghi registry thất bại',
  closeIdeFailed: 'Không đóng được Kiro IDE, vui lòng tự thoát rồi thử lại',
  kiroDataDirMissing: 'Không tìm thấy thư mục dữ liệu Kiro. Hãy cài đặt và khởi động Kiro IDE một lần trước',
  noMachineIdBackup: 'Chưa có bản sao lưu, không thể khôi phục',

  // ============ Kiểm tra mạng (networkCheck.ts) ============
  ipResponseUnrecognized: '{source} trả về nội dung không nhận dạng được',
  ipQueryFailed: 'Truy vấn IP thất bại: {errors}',
  unknownSiteTarget: 'Mục tiêu kiểm tra không xác định',
  siteTimeout: 'Hết thời gian kết nối ({seconds}s)',

  // ============ Nhập dữ liệu (dataBackup.ts) ============
  backupUnreadable: 'Không đọc được tệp này: không phải JSON hợp lệ hoặc tệp đã bị hỏng',
  backupNotOurs: 'Tệp này không phải tệp dữ liệu do Kiro Manager Lite xuất',

  // ============ IPC: hộp thoại và lỗi (ipc.ts) ============
  userCancelled: 'Người dùng đã hủy',
  noLocalKiroLogin: 'Không có trạng thái đăng nhập Kiro trên máy',
  cliRevealOutOfScope: 'Chỉ có thể định vị các tệp trong thư mục dữ liệu kiro-cli',
  ssoRevealOutOfScope: 'Chỉ có thể định vị các tệp thông tin xác thực trong thư mục bộ nhớ đệm Kiro SSO',
  machineIdInRegistry: 'Mục này được lưu trong registry, không có tệp tương ứng',
  unknownConfigFile: 'Tệp cấu hình không xác định',
  httpOnly: 'Chỉ hỗ trợ liên kết http/https',
  nothingToZip: 'Không có nội dung để đóng gói',
  importJsonOnly: 'Chỉ hỗ trợ nhập tệp dữ liệu .json',
  pickImportFirst: 'Vui lòng chọn tệp sao lưu cần nhập trước',
  exportLogTitle: 'Xuất nhật ký',
  exportAccountsTitle: 'Xuất dữ liệu tài khoản',
  exportZipTitle: 'Xuất tệp nén',
  exportSheetTitle: 'Xuất bảng tính',
  exportDataTitle: 'Xuất dữ liệu',
  importDataTitle: 'Nhập dữ liệu',
  filterLog: 'Nhật ký',
  filterText: 'Văn bản',
  filterExcel: 'Sổ làm việc Excel',
  filterZip: 'Tệp nén',
  filterAllFiles: 'Tất cả tệp',
  filterAppData: 'Dữ liệu Kiro Manager Lite',
  dataProcessed: 'Đã xử lý xong dữ liệu',
  devRelaunchUnsupported:
    'Không thể tự khởi động lại ở chế độ phát triển (dev server sẽ thoát cùng ứng dụng). Vui lòng chạy lại npm run dev.'
} satisfies MainNamespace<'service'>

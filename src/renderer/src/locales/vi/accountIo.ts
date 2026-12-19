// Tiếng Việt · accountIo：账号的导入 / 导出 / 字段选择 / Kiro 工具检测 / 批量生成 API Key
import type { Namespace } from '../types'

export default {
  // ============ 两个导入弹窗共用 ============
  kindFullBackup: 'Bản sao lưu đầy đủ',
  kindCredentialItems: 'Mục thông tin xác thực',
  noValidCredentials: 'Không tìm thấy thông tin xác thực hợp lệ, vui lòng kiểm tra định dạng',
  exportFailed: 'Xuất thất bại',
  failedExported: 'Đã xuất {count} tài khoản thất bại',
  failedFilename: 'kiro-failed-{stamp}-{count}.json',
  retryFailed: 'Thử lại mục thất bại',
  exportFailedJson: 'Xuất mục thất bại ra JSON',
  rowWaiting: 'Đang chờ nhập',
  rowImporting: 'Đang nhập',
  rowImported: 'Đã nhập',
  rowSkipped: 'Đã bỏ qua',
  importFinished: 'Đã nhập xong',
  importEmpty: 'Không có mục phù hợp',
  noEmail: 'Chưa có email',
  startImport: 'Bắt đầu nhập',

  // ============ ImportAccountsFileModal ============
  importFileTitle: 'Nhập tài khoản từ tệp',
  kindUnparsable: 'Không thể phân tích',
  fileAlreadyAdded: '{name} đã có trong danh sách',
  fileEmpty: 'Tệp không có nội dung',
  filesStillReading: 'Vẫn còn tệp đang được đọc, vui lòng chờ',
  addFilesFirst: 'Vui lòng thêm tệp có thể nhập trước',
  fileCountTag: '{files} tệp · tổng {count} mục',
  dropTitle: 'Nhấp để chọn, hoặc kéo tệp vào đây',
  dropHint:
    'Có thể chọn nhiều tệp cùng lúc, các tệp sẽ được nhập lần lượt theo thứ tự trong danh sách. Định dạng hỗ trợ: JSON sao lưu đầy đủ, JSON rút gọn, TXT mã thẻ, CSV',
  fileMeta: '{kind} · {count} mục · {size}',
  reading: 'Đang đọc…',
  skipTag: 'Bỏ qua',
  fileCredentialHint:
    'Các mục thông tin xác thực sẽ được kiểm tra trực tuyến và lấy mức sử dụng khi nhập, số luồng đồng thời {concurrency} (có thể điều chỉnh trong Cài đặt)',
  startImportFiles: 'Bắt đầu nhập ({count} tệp)',

  // ============ ImportAccountsTextModal ============
  importTextTitle: 'Nhập tài khoản bằng cách dán văn bản',
  textPlaceholder:
    'Hỗ trợ một trong các định dạng sau:\n\n' +
    '1) Mã thẻ: Email----Mật khẩu----RefreshToken----ClientId----ClientSecret----Phương thức đăng nhập\n' +
    '2) Mảng JSON rút gọn: [{ "email": "a@b.c", "refreshToken": "...", "provider": "BuilderId" }]\n' +
    '3) JSON đầy đủ do ứng dụng này xuất (gồm ảnh chụp mức sử dụng và gói đăng ký)\n' +
    '4) CSV (có dòng tiêu đề) / TXT (Email,RefreshToken,Biệt danh,Phương thức đăng nhập)',
  pasteFirst: 'Vui lòng dán nội dung cần nhập trước',
  detectedAs: 'Nhận dạng là {kind}',
  itemCount: 'Tổng {count} mục',
  textCredentialHint:
    '· Khi nhập sẽ kiểm tra trực tuyến và lấy mức sử dụng, số luồng đồng thời {concurrency} (có thể điều chỉnh trong Cài đặt)',

  // ============ ExportAccountsModal ============
  exportTitle: 'Xuất tài khoản',
  scopeSelected: 'Đã chọn {count}',
  scopeAll: 'Tất cả {count}',
  noFieldsChecked: 'Chưa chọn trường nào',
  formatJsonDesc: 'Dữ liệu đầy đủ, có thể dùng để nhập, tương thích hoàn toàn với Kiro Manager Lite.',
  formatOidc: 'JSON rút gọn (tương thích cao)',
  formatOidcDesc: 'Tương thích với các trình quản lý tài khoản Kiro phổ biến, cũng có thể dán vào phần thêm hàng loạt.',
  formatKami: 'Mã thẻ',
  formatCsvDesc: '{fields}, tương thích Excel',
  formatClipboard: 'Bộ nhớ tạm',
  checkAtLeastOneField: 'Vui lòng chọn ít nhất một trường để xuất',
  noAccountsToExport: 'Không có tài khoản nào để xuất',
  copiedAccounts: 'Đã sao chép {count} tài khoản vào bộ nhớ tạm',
  exportedAccounts: 'Đã xuất {count} tài khoản',
  zipExported: 'Đã xuất {count} tài khoản thành tệp nén',
  splitExported: 'Đã xuất {count} tài khoản thành từng tệp riêng',
  zipDoneWithFiles: '{text} (tổng {count} tệp)',
  includeCredentials: 'Bao gồm thông tin xác thực',
  includeCredentialsHint: 'Bao gồm dữ liệu nhạy cảm như Token, có thể dùng để nhập đầy đủ',
  fixedCredentialsWarning:
    'Định dạng này luôn chứa thông tin xác thực như Token. Hãy bảo quản cẩn thận sau khi xuất và không tải lên nơi công khai.',
  copyToClipboard: 'Sao chép vào bộ nhớ tạm',
  copyToClipboardCount: 'Sao chép vào bộ nhớ tạm ({count})',
  exportCount: 'Xuất ({count})',
  exportAsZip: 'Xuất thành tệp nén',
  splitExport: 'Xuất riêng từng tài khoản',

  // ============ ExportFieldPicker ============
  fieldsTitle: 'Trường xuất',
  fieldsHint: 'Đã chọn {count} mục · Nhấp để chọn, nhấn giữ rồi kéo để sắp xếp',
  restoreDefault: 'Khôi phục mặc định',
  fieldViewOnlyTip: 'Chỉ để xem, không được đọc khi nhập',
  fieldViewOnly: 'Chỉ xem',

  // ============ KiroToolsCheckModal / utils/kiroToolsCheck ============
  shellTerminal: 'Terminal',
  cliWinNote: 'Lệnh curl … | bash trên trang chủ Kiro dành cho macOS / Linux, trên Windows hãy dùng lệnh ở trên.',
  crewWinNote: 'Tải trình cài đặt Kiro Crew cho Windows từ trang tải xuống của Kiro rồi cài đặt.',
  detectFailed: 'Không kiểm tra được tình trạng cài đặt kiro-cli',
  titleLoginAll: 'Đăng nhập tất cả (Kiro IDE + Kiro CLI)',
  titleLoginCli: 'Đăng nhập Kiro CLI (gồm KiroCrew)',
  cliLoginFailed: 'Đăng nhập Kiro CLI thất bại',
  initNote:
    'Làm theo hướng dẫn để đăng nhập một tài khoản bất kỳ trong trình duyệt, sau đó quay lại nhấn "Kiểm tra lại" rồi ghi tài khoản cần dùng.',
  guideInstallCli: 'Cài đặt kiro-cli',
  guideInstallCliAfter: 'Cài xong hãy quay lại nhấn "Kiểm tra lại".',
  guideInitCli: 'Khởi tạo kiro-cli',
  guideInstallCrew: 'Cài đặt Kiro Crew (tùy chọn)',
  commandCopied: 'Đã sao chép lệnh',
  openDirFailed: 'Không mở được thư mục',
  loggingInAll: 'Đang đăng nhập Kiro IDE và ghi thông tin xác thực kiro-cli…',
  loggingInCli: 'Đang làm mới Token và ghi thông tin xác thực kiro-cli…',
  detecting: 'Đang kiểm tra máy này đã cài kiro-cli và Kiro Crew chưa…',
  detectFailedTitle: 'Kiểm tra cài đặt thất bại',
  skipDetectContinue: 'Bỏ qua kiểm tra, tiếp tục đăng nhập',
  tipCliMissing:
    'Để đăng nhập Kiro CLI, cần cài kiro-cli trên máy này trước. KiroCrew cũng đăng nhập thông qua kiro-cli.',
  tipNeedsInit:
    'kiro-cli đã được cài nhưng chưa từng chạy, nên máy này chưa có kho thông tin xác thực của nó. Hãy đăng nhập một lần theo cách bên dưới để khởi tạo.',
  tipReady:
    'kiro-cli đã được cài, có thể đăng nhập ngay. Kiro Crew là tùy chọn, sau khi cài sẽ tự động dùng cùng tài khoản đăng nhập.',
  statusNotInstalled: 'Chưa cài đặt',
  statusNotInitialized: 'Chưa khởi tạo',
  statusInstalled: 'Đã cài đặt',
  cliRequired: 'kiro-cli (bắt buộc)',
  crewOptional: 'Kiro Crew (tùy chọn)',
  runIn: 'Chạy trong {shell}:',
  copyCommand: 'Sao chép lệnh',
  openWebsite: 'Mở trang chủ Kiro',
  recheckInstalled: 'Đã cài, kiểm tra lại',
  recheckInitialized: 'Đã khởi tạo, kiểm tra lại',
  continueLoginAll: 'Tiếp tục đăng nhập tất cả',
  continueLoginCli: 'Tiếp tục đăng nhập Kiro CLI',

  // ============ BatchCreateApiKeyModal ============
  batchApiKeyTitle: 'Tạo API Key hàng loạt',
  batchApiKeyAlert:
    'Lần lượt tạo một API Key cho mỗi tài khoản theo thứ tự trong danh sách, một tài khoản thất bại không ảnh hưởng đến các tài khoản sau. Key đầy đủ chỉ hiển thị lần này, sau khi tạo hãy sao chép hoặc thêm vào Quản lý API Key.',
  apiKeyNamePlaceholder: 'Tên key (để trống sẽ tạo ngẫu nhiên cho từng tài khoản)',
  apiKeyCreateFailed: 'Tạo thất bại',
  apiKeyCopied: 'Đã sao chép API Key',
  apiKeysCopied: 'Đã sao chép {count} API Key',
  unsavedCloseTitle: 'Các API Key vừa tạo chưa được lưu, vẫn đóng?',
  unsavedCloseContent:
    'Sau khi đóng sẽ không thể lấy lại API Key đầy đủ. Bạn có thể sao chép tất cả trước, hoặc thêm vào Quản lý API Key.',
  closeAnyway: 'Vẫn đóng',
  totalAccounts: 'Tổng {count} tài khoản',
  statOk: 'Thành công {count}',
  statFail: 'Thất bại {count}',
  statPending: 'Chưa tạo {count}',
  generatingProgress: 'Đang tạo {current}/{total}',
  rowPending: 'Chờ tạo',
  rowRunning: 'Đang tạo',
  rowDone: 'Đã tạo',
  copyApiKey: 'Sao chép API Key',
  copyAllCount: 'Sao chép tất cả ({count})',
  addToApiKeys: 'Thêm vào Quản lý API Key',
  aborting: 'Đang dừng',
  abort: 'Dừng',
  retryFailedItems: 'Thử lại mục thất bại',
  startGenerate: 'Bắt đầu tạo'
} satisfies Namespace<'accountIo'>

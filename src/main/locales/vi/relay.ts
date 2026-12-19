// Tiếng Việt · relay：API反代（第三方模型供应商，经本机转发）：relayProviders / relayServer / proxyClients 的写入
import type { MainNamespace } from '../types'

export default {
  // ---- relayProviders.ts ----
  nameRequired: 'Hãy nhập tên nhà cung cấp',
  apiKeyRequired: 'Hãy nhập API Key',
  apiKeyInvalid: 'API Key không được chứa ký tự điều khiển như xuống dòng, tab',
  baseUrlRequired: 'Hãy nhập địa chỉ yêu cầu',
  baseUrlInvalid: 'Địa chỉ yêu cầu phải bắt đầu bằng http:// hoặc https://',
  websiteUrlInvalid: 'Liên kết trang chủ phải bắt đầu bằng http:// hoặc https://',
  defaultModelNotInList: 'Mô hình mặc định {model} không có trong danh sách mô hình',
  providerNotFound: 'Không tìm thấy nhà cung cấp này, có thể đã bị xóa',
  // ---- Thiết lập một chạm ----
  noCurrentProvider: 'Chưa chọn nhà cung cấp. Hãy chọn một nhà cung cấp trong danh sách trước',
  noModels: 'Nhà cung cấp "{name}" chưa có mô hình. Hãy lấy hoặc nhập danh sách mô hình trước',
  protocolUnsupported: 'Nhà cung cấp "{name}" không hỗ trợ giao thức mà {client} cần ({protocols}), không thể ghi cấu hình',
  // ---- Lấy danh sách mô hình ----
  fetchModelsHttp: 'Không lấy được danh sách mô hình: HTTP {status} {body}',
  fetchModelsNotFound: 'Nhà cung cấp không có endpoint danh sách mô hình (đã thử {urls}). Hãy nhập mô hình thủ công',
  fetchModelsBadJson: 'Danh sách mô hình nhà cung cấp trả về không phải JSON hợp lệ',
  fetchModelsFailed: 'Không lấy được danh sách mô hình: {error}',
  requestTimeout: 'Yêu cầu quá thời gian ({seconds} giây)',
  // ---- relayServer.ts：本机转发服务 ----
  forwardBadKey: 'Proxy API: Key cục bộ không đúng. Hãy thiết lập lại client này ở trang Proxy API',
  forwardProviderChanged: 'Nhà cung cấp của {client} đã thay đổi. Hãy làm mới danh sách mô hình và thử lại.',
  forwardNotConnected: 'Proxy API: client {client} chưa kết nối Proxy API. Hãy thiết lập lại ở trang Proxy API',
  forwardProviderGone: 'Proxy API: nhà cung cấp của client này đã bị xóa. Hãy chọn nhà cung cấp ở trang Proxy API rồi thiết lập lại',
  forwardUpstreamFailed: 'Proxy API: không kết nối được nhà cung cấp "{name}": {error}',
  forwardClientClosed: 'Client đã ngắt kết nối',
  forwardBodyTooLarge: 'Nội dung yêu cầu vượt quá {mb} MB',
  forwardInterrupted: 'Yêu cầu chưa xong khi thoát ứng dụng',
  forwardPortInUse: 'Cổng {port} đang được chương trình khác dùng, hãy chọn cổng khác',
  portInvalid: 'Cổng phải nằm trong khoảng 1024 đến 65535',
  portSameAsProxy: 'Cổng {port} đang được Proxy cục bộ dùng, hãy chọn cổng khác'
} satisfies MainNamespace<'relay'>

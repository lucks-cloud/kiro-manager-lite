<p align="center">
  <img src="../image/logo.png" width="128" height="128" alt="Kiro Manager Lite Logo">
</p>

<h1 align="center">Kiro Manager Lite</h1>

<p align="center">
  <strong>Trình quản lý nhiều tài khoản và API Key cho Kiro, phiên bản gọn nhẹ</strong>
</p>

<p align="center">
  Kiro Manager Lite giúp bạn quản lý nhiều tài khoản Kiro và khóa API ở cùng một nơi. Bạn có thể chuyển nhanh tài khoản trong Kiro IDE, CLI và Crew, theo dõi lượng tín dụng đã dùng và xem lịch sử gọi mô hình.<br>
  Ứng dụng dành cho Windows, macOS và Linux, được xây dựng trên Electron. Giao diện sử dụng React, TypeScript và Ant Design.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.60-6c5ce7" alt="version">
  <img src="https://img.shields.io/badge/updated-2026--12--22-2f9e44" alt="updated">
  <img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="license">
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey" alt="platform">
  <img src="https://img.shields.io/badge/React-19.3.1-149ECA" alt="React 19.3.1">
  <img src="https://img.shields.io/badge/Ant%20Design-6.7.5-1677FF" alt="Ant Design 6.7.5">
  <img src="https://img.shields.io/badge/Electron-45.8.3-47848f" alt="electron">
</p>

---

<p align="center">
  <a href="../../README.md">简体中文</a> ·
  <a href="../en/README.md">English</a> ·
  <a href="../zh-TW/README.md">繁體中文</a> ·
  <a href="../ja/README.md">日本語</a> ·
  <a href="../ko/README.md">한국어</a> ·
  <strong>Tiếng Việt</strong>
</p>

## ✨ Tính năng

### 🏠 Trang chủ

- Lời chào theo buổi trong ngày; tổng số thông tin xác thực, số tài khoản, số API Key và số mục bình thường / bất thường hiện rõ ngay (số bình thường và bất thường tính gộp cả tài khoản lẫn API Key)
- Thống kê hạn mức tài khoản và thống kê hạn mức API Key đặt cạnh nhau: tổng hạn mức, đã dùng, hạn mức khả dụng, tỷ lệ sử dụng và tiến độ tổng thể; trường hợp hạ cấp gói khiến "đã dùng vượt hạn mức" được báo riêng, và hạn mức khả dụng khi đó tính là 0
- Mục “Đang sử dụng” có bốn thẻ cho Kiro IDE, Kiro CLI, Kiro Crew và cổng Kiro API Key. Các thẻ tự xuống dòng theo độ rộng cửa sổ. Nhấp vào thẻ để xem chi tiết hoặc kiểm tra lại để cập nhật trạng thái đăng nhập và cổng.

### 🔐 Quản lý nhiều tài khoản

**Thêm và duyệt danh sách**

- Năm cách thêm tài khoản: đăng nhập mạng xã hội Google / GitHub, mã thiết bị AWS Builder ID, Enterprise IAM Identity Center SSO, thông tin xác thực OIDC, và đọc thông tin xác thực Kiro đã đăng nhập sẵn trên máy
- Tìm kiếm, lọc theo trạng thái / số mô hình / gói đăng ký / phương thức đăng nhập / tỷ lệ credits đã dùng / tổng credits / credits còn lại / khoảng thời gian nhập (chính xác đến giờ, phút, giây), sắp xếp, chọn nhiều và thao tác hàng loạt; danh sách ảo giữ mọi thứ mượt mà ngay cả với hàng nghìn tài khoản
- Nhóm tùy chỉnh: tạo / đổi tên / xóa, nhấn giữ rồi kéo để sắp xếp, lọc chọn nhiều theo nhóm (kể cả "Chưa phân nhóm"), chuyển hàng loạt các tài khoản đã chọn vào hoặc ra khỏi nhóm, nhãn nhóm hiện ngay trên thẻ
- Thẻ hiển thị email, biệt danh, ghi chú, cấp gói đăng ký, tỷ lệ credits đã dùng và thời gian còn lại của Token; ghi chú do bạn tự điền, dùng để đánh dấu mục đích hoặc nguồn gốc của tài khoản
- Ba kiểu hiển thị có thể chuyển đổi và được ghi nhớ: dạng thẻ, dạng thẻ thu gọn (ẩn chi tiết hạn mức), dạng danh sách (mỗi tài khoản một dải ngang, một màn hình xem được vài chục tài khoản)
- Ngăn chi tiết mở rộng cấp gói đăng ký, cơ cấu credits, mức phí vượt hạn mức, thời hạn hiệu lực của Token và thông tin xác thực đầy đủ, mục nào cũng sao chép được bằng một lần nhấp

**Chuyển tài khoản và duy trì hoạt động**

- Ghi thông tin xác thực của tài khoản đã chọn vào Kiro IDE chỉ với một lần nhấp.
- Trong menu đăng nhập nhanh trên thẻ tài khoản hoặc ngăn chi tiết, bạn có thể đăng nhập và đăng xuất riêng từng ứng dụng Kiro IDE, Kiro CLI và Kiro Crew. “Đăng nhập tất cả” dùng tài khoản đã chọn cho cả ba ứng dụng.
- Sau khi đăng nhập vào Kiro IDE hoặc Kiro Crew, chọn “Khởi động lại” để khởi động lại ứng dụng đó. Nút “Đóng” chỉ đóng hộp thoại. Sau khi chọn “Đăng nhập tất cả”, bạn có thể chọn IDE hoặc Crew trong menu “Khởi động lại”.
- Bản Crew cho máy tính hỗ trợ đăng nhập riêng không yêu cầu đăng nhập CLI trước. Khi bạn đăng nhập vào Crew hoặc cả ba ứng dụng, tài khoản Crew sẽ chuyển ngay và các tác vụ nền cũng sẽ bị ảnh hưởng. Hãy bắt đầu cuộc trò chuyện mới sau khi chuyển tài khoản. Các phiên bản dùng chung phiên với CLI sẽ được ghi rõ. Đăng xuất CLI cũng ảnh hưởng đến những phiên Crew này.
- Trước khi chuyển tài khoản, từng ứng viên `profileArn` được thử thật rồi mới ghi xuống đĩa — ghi sai trường này là nguyên nhân chính khiến IDE báo "Invalid token"
- Làm mới hàng loạt Token / mức sử dụng và credits, hỗ trợ tự động làm mới định kỳ; "Gia hạn sớm cho IDE" sẽ gia hạn trước và ghi xuống đĩa khi Token của tài khoản hiện tại trong IDE còn khoảng 15 phút, tránh đụng độ với lần làm mới của chính IDE khiến bạn bị đăng xuất
- Kiểm tra hoạt động bằng hội thoại streaming thật: xem đầu ra theo thời gian thực, dừng bất cứ lúc nào. Chỉ hội thoại thật ở phía runtime mới phát hiện được tài khoản bị khóa; vùng phản hồi có "Xem phản hồi đầy đủ", liệt kê từng yêu cầu gửi tới Kiro cùng phản hồi gốc (thành công, thất bại hay bị dừng đều xem được)
- Bộ chọn mô hình khi kiểm tra hoạt động giờ là bộ chọn phân cấp có tìm kiếm, cấp hai là các mức suy luận riêng của mô hình đó (dòng Claude: low / medium / high / xhigh / max, dòng GPT có thêm none, mô hình không có cấp này thì không hiện cấp hai); khi chỉ chọn mô hình chính, mức mặc định của nó được tự động điền vào

**API Key của tài khoản**

- Biểu tượng chìa khóa trên thẻ dùng thẳng thông tin xác thực của tài khoản đó để yêu cầu Key từ control plane của Kiro, đồng thời liệt kê mọi Key tài khoản đã tạo (tên, tiền tố, thời gian tạo)
- Upstream chỉ trả về bản rõ đầy đủ của Key một lần duy nhất lúc tạo, nên Key vừa tạo được hiện trong một hộp thoại riêng, có thể sao chép hoặc thêm vào Quản lý API Key bằng một lần nhấp; sau khi đóng, danh sách chỉ còn tiền tố
- Tạo hàng loạt: chọn nhiều tài khoản rồi vào "Thao tác hàng loạt" để tạo cho mỗi tài khoản một Key, chạy lần lượt theo thứ tự, một mục thất bại không ảnh hưởng các mục sau, có thể dừng và thử lại các mục thất bại; tạo xong có thể sao chép tất cả hoặc thêm vào Quản lý API Key qua nhập hàng loạt

**Quản lý gói đăng ký**

- Nhấp vào nhãn gói đăng ký trên thẻ để vào Quản lý gói đăng ký; hộp thoại kiểm tra trạng thái trước rồi mới rẽ nhánh: tài khoản đã đăng ký thì mở thẳng trang hóa đơn Stripe bằng trình duyệt tích hợp (đổi gói, hủy gói đều làm ở đó), tài khoản chưa đăng ký thì liệt kê các cấp gói chính thức có thể đăng ký
- Thẻ cấp gói hiển thị tên, giá, chu kỳ thanh toán và tính năng, đồng thời đánh dấu gói hiện tại; mỗi cấp có hai thao tác — tạo liên kết thanh toán và mở bằng trình duyệt tích hợp, hoặc chỉ sao chép liên kết vào bộ nhớ tạm (muốn thanh toán ở nơi khác hay lưu lại trước đều không cần mở trình duyệt)
- Trước khi truy vấn, Token của tài khoản được gia hạn khi cần: API gói đăng ký của cổng thông tin chỉ nhận AccessToken trong cookie, còn IDE chỉ gia hạn cho tài khoản mà nó đang dùng
- Truy vấn thất bại thì lỗi gốc hiện ngay tại chỗ kèm "Đóng / Thử lại", không cần đóng rồi mở lại
- **Tạo hàng loạt liên kết đăng ký**: chọn nhiều tài khoản, trong "Thao tác hàng loạt" chọn một cấp gói (dùng tài khoản được chọn đầu tiên để truy vấn các cấp có thể đăng ký từ Kiro), rồi lần lượt tạo liên kết đăng ký Stripe cho từng tài khoản;
  tài khoản đã có gói đăng ký bị tính là thất bại, một mục thất bại không ảnh hưởng các mục sau, có thể dừng và thử lại các mục thất bại. Tạo xong, mỗi dòng có thể mở bằng trình duyệt tích hợp hoặc sao chép, cũng có thể tải xuống tệp txt (`email----liên kết đăng ký`)

**Đến trang chủ Kiro**

- Dùng thông tin xác thực của tài khoản đó để vào thẳng trang quản trị trên trang chủ Kiro trong cửa sổ riêng tư của ứng dụng, khỏi phải chuyển tài khoản rồi đăng nhập thủ công
- Phân vùng phiên không được lưu lâu dài, thoát là xóa, cũng không đụng tới danh tính đăng nhập trong trình duyệt của bạn; trước mỗi lần mở đều xóa sạch cookie để không hiện tài khoản trước đó
- Mọi chuyển trang trong trang web đều ở lại trong ứng dụng (kể cả liên kết ngoài và cửa sổ bật lên cấp hai), không nhảy sang trình duyệt hệ thống làm mất phiên
- Thanh công cụ có sẵn: quay lại / tiến tới / tải lại, thanh địa chỉ đi tới bất kỳ URL nào, thanh tiến trình tải, và menu "Thêm" (Tra cứu IP, Mở Baidu, Sao chép liên kết, Công cụ nhà phát triển, v.v.); cửa sổ bật lên cũng có đủ thanh công cụ
- Đặt proxy riêng cho cửa sổ riêng tư và cửa sổ bật lên trong Cài đặt → Trình duyệt tích hợp → Proxy mạng. Khi tắt hoặc để trống địa chỉ, trình duyệt dùng proxy hệ thống. Khi bật, nhấn nút proxy bên phải mục Thêm để so sánh quy tắc proxy của lần truy cập đầu tiên và trang hiện tại, xem phản hồi đầu tiên, trạng thái bộ nhớ đệm, IP và khu vực do từng trang kiểm tra ghi nhận. Các trang khác có thể thấy IP khác.
- Trình duyệt có thể tự động thử lại một lần nếu gặp lỗi kết nối tạm thời trước khi trang bắt đầu tải. Trang đang nhận dữ liệu sẽ tiếp tục tải sau 6 giây.
- Header yêu cầu giả dạng Chrome thông thường, có thể chỉ định khu vực trong mục "Trình duyệt tích hợp" của Cài đặt (có sẵn 50 khu vực phổ biến, cũng hỗ trợ thẻ BCP 47 tùy chỉnh)

### 🔑 Quản lý API Key

- Hỗ trợ thêm từng Key, nhập hàng loạt, tìm kiếm, lọc theo gói đăng ký / trạng thái / số mô hình / mức sử dụng / tổng credits / credits còn lại / thời điểm đặt lại / khoảng thời gian nhập, sắp xếp, xuất và xóa hàng loạt
- Dùng chung bộ nhóm tùy chỉnh với danh sách tài khoản: tạo / đổi tên / xóa, nhấn giữ rồi kéo để sắp xếp, lọc chọn nhiều theo nhóm, đặt nhóm hàng loạt, nhãn nhóm hiện trên thẻ
- Cũng có ba kiểu hiển thị dạng thẻ, dạng thẻ thu gọn và dạng danh sách, có thể chuyển đổi và được ghi nhớ
- Mỗi Key gắn với khu vực riêng, hiển thị cấp gói đăng ký, email đăng ký, User ID, hạn mức, thời điểm đặt lại và nguyên nhân bất thường
- Hỗ trợ làm mới từng Key và hàng loạt, kiểm tra hoạt động bằng hội thoại thật, kiểm tra hoạt động hàng loạt; bộ chọn mô hình cũng là bộ chọn phân cấp có tìm kiếm, chọn được mức suy luận và hiển thị hệ số credits
- Số lượng Key lớn được hiển thị bằng lưới ảo; các hộp thoại chi tiết, lịch sử, kiểm tra hoạt động và nhập / xuất chỉ được gắn khi cần, giảm tải cho màn hình đầu tiên

### 🌐 Gateway cục bộ và thống kê lượt gọi

- Gateway KRS / CPS cục bộ có thể tiếp quản yêu cầu của Kiro IDE sang một API Key chỉ định, hỗ trợ đổi Key tức thì khi đang chạy
- Tự động dò xem phiên bản Kiro hiện tại có thực sự hỗ trợ endpoint gateway tùy chỉnh không, và theo dõi để tự khôi phục khi cấu hình bị IDE ghi đè lại
- Thống kê số yêu cầu, tỷ lệ thành công, RPM và lượng credits tiêu hao chính xác từ phía máy chủ dựa trên yêu cầu thật, đếm riêng yêu cầu phụ trợ và yêu cầu hội thoại
- Lịch sử lượt gọi gateway được tổng hợp theo phút và lưu lâu dài, có thể xem biểu đồ số yêu cầu / tỷ lệ thành công / credits, chi tiết và dữ liệu tổng hợp
- Tùy chọn "Tự động tiếp tục khi gateway lỗi" (biểu tượng bên phải nút cài đặt trên thẻ tiếp quản API Key) thử lại các lỗi có thể phục hồi theo mã trạng thái, số lần và khoảng cách cố định, không che giấu tình trạng hết hạn mức; thay đổi khi gateway đang chạy cũng có hiệu lực ngay

### 🔁 Proxy cục bộ

Biến kho tài khoản thành API mô hình lớn chuẩn, để các client như Claude Code, Codex, Cursor, VS Code dùng trực tiếp như dịch vụ mô hình của chính mình.

Hiệu quả kết nối của 12 client xem tại **[Ảnh chụp thử nghiệm kết nối một chạm](proxy-clients.md)**.

**API và giao thức**

- Tương thích OpenAI (`/v1/chat/completions`, `/v1/responses`, `/v1/models`), Anthropic (`/v1/messages`, `/v1/messages/count_tokens`) và Gemini (`/v1beta/models/*:generateContent`), ngoài ra còn có các API vận hành `/health` và `/admin/*`
- Chuyển đổi đầy đủ đầu ra streaming, gọi công cụ, đầu vào hình ảnh và mức suy luận; tên mô hình do client chỉ định được tự động ánh xạ, cả cách viết có ngày tháng hoặc dấu gạch ngang cũng nhận
- Hộp thoại "Endpoint API" liệt kê mọi API, có thể gửi yêu cầu trực tuyến, xem phản hồi đã định dạng và sao chép nguyên văn hoặc ví dụ yêu cầu
- Mặc định chỉ lắng nghe `127.0.0.1`, có thể đổi cổng hoặc mở cho mạng LAN; mặc định bắt buộc kiểm tra API Key

**Điều phối tài khoản**

- Chọn một trong hai nguồn tài khoản: tài khoản OAuth trong Quản lý tài khoản, hoặc Kiro API Key (`ksk_`) trong Quản lý API Key
- Chiến lược sử dụng: luân phiên toàn bộ, chỉ định nhóm (hiện số thành viên, thay đổi thành viên nhóm có hiệu lực ngay), chỉ định tài khoản (chọn được nhiều); các yêu cầu được luân phiên trong phạm vi đã chọn
- Có thể bật / tắt tự động thử lại: cùng một tài khoản được thử lại x lần theo khoảng cách, vẫn thất bại thì lặng lẽ đổi sang tài khoản kế tiếp; tài khoản hết hạn mức, bị khóa hoặc có thông tin xác thực mất hiệu lực thì bỏ qua luôn; đã bắt đầu có đầu ra thì tuyệt đối không gửi lại
- Endpoint upstream có thể chọn Tự động / CodeWhisperer / Amazon Q; khi thân yêu cầu vượt giới hạn, trước tiên cắt bớt các tin nhắn dài cũ nhất, sau đó bỏ nguyên các lượt lịch sử cũ nhất

**Công cụ và mô hình**

- Danh sách mô hình được lấy trực tiếp từ tài khoản đang chọn, kèm giới hạn ngữ cảnh và đầu ra, mức suy luận và hệ số credits
- Chế độ thực thi công cụ: proxy gọi tìm kiếm web có sẵn của Kiro rồi trả kết quả lại cho mô hình, không phụ thuộc dịch vụ tìm kiếm bên thứ ba nào; kết quả tìm kiếm tự động được bổ sung lại vào lịch sử ở các lượt sau, client có công cụ tìm kiếm riêng (DeepSeek Harness) thì để client tự thực thi
- Có thể tắt gọi công cụ bằng một lần nhấp, chỉ hội thoại thuần

**Key và thống kê**

- Nhiều API Key `sk-`: có thể đặt tên, đặt hạn mức credits, dùng hết thì trả về 429; mỗi Key có số yêu cầu, credits, Tokens, chi tiết mức sử dụng đầy đủ, thống kê theo mô hình và biểu đồ đường theo ngày (mặc định 7 ngày gần nhất, có thể tự chọn khoảng ngày)
- Nhật ký yêu cầu và thống kê được lưu lâu dài, hiển thị dạng bảng gồm trạng thái, giao thức, mô hình, tài khoản, Tokens đầu vào / đầu ra, thời gian xử lý và credits, kèm tổng Tokens và tổng credits đã tiêu hao

**Kết nối client một chạm**

- Dòng lệnh: Claude Code, Codex CLI, DeepSeek Harness Web, cung cấp lệnh khởi chạy và có thể mở thẳng terminal để chạy
- Ứng dụng desktop: Claude bản desktop (3P), Codex bản desktop, DeepSeek Harness bản desktop, Cursor (Cursor++), VS Code (endpoint tùy chỉnh của Copilot), WorkBuddy, Qoder CN, ZCode, Kimi Code
- **Cursor** — Lần đầu kết nối, ứng dụng cài đặt Cursor++ ngoại tuyến từ gói tích hợp và sửa tệp chương trình Cursor. Không cần npx. Khi lưu cấu hình, ứng dụng sẽ tắt HTTP/2 trong Cursor. Thoát hẳn rồi mở lại Cursor và chọn mô hình đã cấu hình trong trình chọn mô hình. Thao tác khôi phục sẽ xóa nhà cung cấp do ứng dụng này thêm và khôi phục cài đặt HTTP/2. Cursor++ và các nhà cung cấp khác vẫn được giữ lại.
- Trước khi ghi sẽ kiểm tra đã cài đặt chưa và sao lưu đầy đủ. Với tệp cấu hình dùng chung chỉ sửa phần của chúng tôi, khôi phục cũng chỉ gỡ phần này, cài đặt riêng của bạn được giữ nguyên
- Mô hình, giới hạn ngữ cảnh và mức suy luận được ghi theo từng tài khoản theo thời gian thực; khi phát hiện proxy hệ thống chặn địa chỉ loopback sẽ cảnh báo trước

### 📈 Mức sử dụng và lịch sử

- Mỗi lần làm mới tài khoản và API Key đều ghi lại biến động credits, hỗ trợ biểu đồ xu hướng làm mượt, bảng chi tiết, xóa sạch và xuất Excel
- Biểu đồ lịch sử dùng nội suy làm mượt đơn điệu không vọt quá, nhãn ở cuối trục thời gian hiển thị đầy đủ
- Khi xóa tài khoản hoặc Key sẽ đồng thời dọn lịch sử liên quan, thống kê gateway và bản sao lưu còn sót, tránh dữ liệu mồ côi tiếp tục chiếm dung lượng

### 📦 Nhập và xuất

- Tài khoản hỗ trợ mã thẻ, JSON rút gọn, JSON sao lưu đầy đủ, CSV và TXT, có thể dán nội dung hoặc chọn nhiều tệp cùng lúc để nhập
- Xuất mã thẻ / TXT / CSV / bộ nhớ tạm cho phép tích chọn từng trường và kéo để sắp xếp (mặc định email, mật khẩu, RefreshToken, phương thức đăng nhập (ID / Secret tự động đi kèm), ngoài ra còn có AccessToken, biệt danh, khu vực, gói đăng ký, credits, trạng thái), mỗi định dạng ghi nhớ cấu hình riêng, có thể khôi phục mặc định bằng một lần nhấp
- Phạm vi xuất chỉ có một quy tắc: **có chọn thì xuất mục đã chọn, không chọn thì xuất toàn bộ**, không cần chọn lại trong hộp thoại
- API Key xuất theo hai định dạng: `apikey----khu vực` (dấu phân cách giống mã thẻ, có thể nhập lại và khôi phục khu vực) hoặc mỗi dòng một Key trần
- Khi chọn nhiều tài khoản có thể "Xuất thành tệp nén" hoặc "Xuất riêng từng tài khoản": cách sau tạo cho mỗi tài khoản một tệp riêng, kèm một tệp `all` cho cả lô, đóng chung thành một tệp nén; tên tệp giống khi xuất đơn lẻ, giải nén ra là nhập lại được ngay
- Có thể lưu kết quả xuất ra tệp hoặc sao chép vào bộ nhớ tạm, khi xuất tài khoản có thể chọn có kèm thông tin xác thực nhạy cảm hay không
- Xuất thành công sẽ tự mở thư mục chứa và chọn sẵn tệp đó, cũng có thể tắt trong Cài đặt
- Số luồng đồng thời khi kiểm tra / làm mới hàng loạt tài khoản và Key đều có thể cấu hình
- **Quản lý tác vụ làm mới**: mỗi lượt làm mới tài khoản và API Key (thủ công hay tự động) đều được ghi thành một nhật ký tác vụ, có thể xem kết quả token / mức sử dụng của từng tài khoản và xuất Excel;
  có thể giới hạn tần suất theo kiểu "cứ làm mới N mục thì chờ M giây"; tiến độ, đồng hồ đếm ngược thời gian chờ và nút "Dừng" đều nằm trên thanh tiêu đề; khi đến hạn tự động làm mới mà lượt trước chưa xong thì bỏ qua lượt này, không để chồng chéo

### 🧰 Công cụ

- **Tự động đồng ý thao tác AI**: cấu hình quyền của Kiro cho các thao tác lệnh, tệp và mạng; trước khi bật sẽ hiển thị rõ rủi ro bảo mật, khi tắt sẽ khôi phục nguyên trạng
- **Đặt lại và khôi phục Machine ID**: đặt lại một lần các định danh thiết bị của Kiro IDE nằm rải rác ở bốn nơi `storage.json`, `machineid`, `state.vscdb` và `deviceid` dùng chung (chỉ sửa một nơi thì IDE sẽ đọc lại từ nơi khác); trước lần đặt lại đầu tiên tự động sao lưu giá trị gốc, có thể khôi phục bằng một lần nhấp, mỗi mục đều sao chép được hoặc định vị tới tệp; trước khi ghi sẽ tự đóng IDE đang chạy
- **Kiểm tra mạng** Xem IP đầu ra của máy hoặc proxy và đo độ trễ tới các trang phổ biến. Kiểm tra kết nối đám mây riêng trong Cài đặt.
- **Phiên bản trong header UA của Kiro**: chuyển phiên bản Kiro IDE và AWS SDK được khai báo trong UA theo các tổ hợp thật của chính hãng, bộ chọn phân cấp bảo đảm hai giá trị luôn đi theo cặp (bảng đối chiếu do `scripts/kiro-sdk-versions.sh` tạo ra bằng cách phân tích từng gói cài đặt chính hãng); thay đổi và khôi phục mặc định đều cần xác nhận lần hai, áp dụng thống nhất cho reverse proxy, kiểm tra hoạt động, mức sử dụng, làm mới token và gateway
- **Thống kê tên miền kết nối ra ngoài**: ghi lại mọi tên miền mà ứng dụng này đã truy cập ra ngoài, loại trùng theo tên máy chủ đầy đủ, có thể xem chi tiết kết nối ra ngoài của từng tên miền và xuất Excel
- Trạng thái công cụ, đường dẫn cấu hình đích và lý do không tương thích đều được hiển thị trực quan ngay trên trang

### 🧾 Nhật ký

- Nhật ký của tiến trình chính và tiến trình renderer được gộp vào cùng một dòng thời gian, hỗ trợ lọc theo từ khóa, thời gian, phân loại và cấp độ
- Bộ đệm vòng trong bộ nhớ giữ 50.000 mục gần nhất, ghi xuống đĩa theo phân đoạn và tự dọn dẹp, cuộn ảo chịu được hàng chục nghìn dòng
- Hỗ trợ bám theo nhật ký mới nhất, xuất kết quả đã lọc, mở thư mục nhật ký và xóa sạch bằng một lần nhấp; khi cuộn lên xem lịch sử sẽ không bị nhật ký mới kéo ngược xuống cuối

### ⚙️ Cài đặt cá nhân hóa

- **Ngôn ngữ giao diện**: 简体中文, English, 繁體中文, 日本語, 한국어, Tiếng Việt, có thể chọn "Theo hệ thống"; chuyển xong có hiệu lực ngay (khay hệ thống và thanh menu macOS cũng chuyển theo); bản cài mới mặc định theo hệ thống, bản nâng cấp từ phiên bản cũ giữ tiếng Trung giản thể
- Chủ đề (Tự động / Sáng / Tối), màu nhấn (7 mẫu có sẵn, mặc định Tím), bố cục (Thanh bên / Thanh trên, Thanh trên đưa điều hướng lên đầu cửa sổ), cỡ điều khiển (Mặc định / Lớn, hàng thanh công cụ của hai trang danh sách cũng đổi theo), độ chính xác của credits và xác nhận trước khi xóa
- **Che thông tin riêng tư**: một lần nhấp để che email, biệt danh, API Key, User ID, ghi chú và nhãn nhóm, rất tiện trước khi chụp hoặc quay màn hình.
  Biểu tượng cài đặt cạnh "Che thông tin riêng tư" trên thanh công cụ danh sách cho phép tự chọn nội dung cần che riêng cho tài khoản và API Key (email, API Key cũng có thể bỏ chọn);
  chuỗi che của email được tạo từ tiền tố md5, cùng một tài khoản luôn cho cùng một kết quả, nên dù đang che vẫn so được hai mục có phải cùng một tài khoản hay không
- **Trình duyệt tích hợp** cho phép tìm kiếm 50 khu vực phổ biến hoặc nhập thẻ BCP 47 tùy chỉnh.
  Theo mặc định, trình duyệt dùng múi giờ hệ thống. Bạn có thể tìm thành phố hoặc nhập tên múi giờ IANA. Sau khi lưu thay đổi về khu vực hoặc múi giờ, hãy tải lại các trang đang mở.
  Chỉ ảnh hưởng đến trang web trong ứng dụng, không đổi ngôn ngữ giao diện, cũng không ảnh hưởng đến khu vực AWS mà tài khoản thuộc về
- Khoảng thời gian tự động làm mới Token / mức sử dụng, gia hạn sớm cho IDE, số luồng đồng thời khi xử lý hàng loạt và khi nhập, giới hạn tần suất làm mới, cùng lối vào Quản lý tác vụ làm mới tài khoản / API Key
- "Bỏ qua khi dùng hết" của tài khoản chia thành hai công tắc "Token" (mặc định tắt) và "Credits còn lại" (mặc định bật); "Bỏ qua khi dùng hết" của API Key mặc định bật;
  mục nào đã dùng hết credits sẽ bỏ qua lần làm mới tương ứng, đến thời điểm đặt lại hạn mức thì tự khôi phục
- **Quản lý dữ liệu**: xuất tài khoản, Kiro API Key, lịch sử mức sử dụng của tài khoản và API Key, API Key của reverse proxy ra tệp `.json` văn bản thuần (kèm thời gian xuất và phiên bản), khi nhập chỉ thay thế những phần có trong tệp;
  "Khởi tạo lại" xóa toàn bộ dữ liệu và khôi phục các cấu hình bên ngoài đã bị sửa, giống như mới cài đặt; kế hoạch sao lưu mặc định bật, cứ 30 phút sao lưu ngầm một lần, giữ 3 bản mới nhất, chu kỳ và số bản đều có thể đổi
- Làm mới tài khoản có thể chuyển giữa API mức sử dụng REST / CBOR; làm mới API Key có thể chuyển giữa API quản lý (mặc định) / REST / CBOR, khi REST, CBOR bị từ chối sẽ tự động quay về API quản lý
- **Proxy mạng**: hỗ trợ http / https / socks5 / socks5h, có thể kèm tên người dùng và mật khẩu, lưu là có hiệu lực; trong thẻ có giải thích yêu cầu nào đi qua proxy, yêu cầu nào kết nối trực tiếp
- **Tra cứu mô hình khả dụng và trò chuyện thử qua đám mây** mặc định được bật và dùng địa chỉ chính thức đầu tiên. Có hai hình thức truyền tải: [chuyển tiếp](../../cloud-services/relay/README.md) và [trực tiếp](../../cloud-services/direct/README.md), cả hai đều mã hóa khi truyền: chế độ chuyển tiếp dùng hai lớp TLS, chế độ trực tiếp thỏa thuận khóa phiên AES-256-GCM bằng khóa công khai của máy chủ, đều qua HTTPS. Nhóm Chính thức có cả địa chỉ chuyển tiếp lẫn trực tiếp, danh sách địa chỉ hiển thị chế độ của từng địa chỉ.
- Đăng nhập trực tuyến, xác minh thông tin xác thực khi thêm hoặc nhập, làm mới mã thông báo và truy vấn mức sử dụng đều dùng mạng cục bộ. Đám mây chỉ chuyển tiếp yêu cầu lấy danh sách mô hình và trò chuyện kiểm tra trong ứng dụng. Xem [hướng dẫn chuyển tiếp qua đám mây](../../cloud-services/README.md) để tự triển khai.
- Sau khi xác minh tài khoản hoặc API Key mới, ứng dụng sẽ truy vấn các mô hình khả dụng. Khi bật đám mây, ngay lần truy vấn tự động đầu tiên, ứng dụng cũng có thể thử địa chỉ chính thức khác nếu kết nối thất bại. Lúc đó, ứng dụng có thể chuyển từ chế độ chuyển tiếp sang kết nối trực tiếp. Nếu bạn chọn địa chỉ tùy chỉnh, ứng dụng chỉ dùng địa chỉ đó. Nhấp vào số mô hình trên thẻ để xem hoặc làm mới danh sách. Các mục có sẵn sẽ hiển thị số mô hình sau khi truy vấn thành công, kể cả khi truy vấn hàng loạt.
- **Proxy cục bộ → Tham số → Làm mới mô hình** tuân theo cài đặt đám mây. Các tác nhân, ứng dụng máy tính và Kiro IDE kết nối qua proxy cục bộ hoặc cổng API Key luôn gửi tin nhắn qua mạng cục bộ, kể cả khi thử lại hoặc chuyển tài khoản.
- Khi thêm địa chỉ tùy chỉnh, ứng dụng truy vấn `/v1/mode` của địa chỉ đó để xác định là chuyển tiếp hay trực tiếp rồi chọn cách truyền tải. Bạn cần xác nhận lại khi đổi địa chỉ.
- Cổng gateway, cùng lối tắt mở thư mục dữ liệu, sao lưu và nhật ký

### 🖥️ Trải nghiệm desktop

- Nhấp vào biểu tượng khay hệ thống để xem các tài khoản đang đăng nhập trên IDE, CLI và Crew cùng phần đầu và cuối của khóa mà cổng API Key đang dùng (ví dụ `ksk_ab12…9xyz`). Chọn một hàng để xem chi tiết tài khoản hoặc khóa
- Bảng trên khay hệ thống hiển thị tổng hạn mức, mức đã dùng, hạn mức còn lại và tỷ lệ sử dụng riêng cho tài khoản và API Key. Bảng có 6 lối tắt và dùng chung giao diện, ngôn ngữ và chế độ che địa chỉ email và API Key với ứng dụng
- Nhấp chuột phải để làm mới, chuyển tài khoản, sao chép địa chỉ email hoặc thoát. Khi đóng cửa sổ, bạn có thể chọn thu nhỏ xuống khay, thoát hoặc hỏi mỗi lần
- Thanh menu macOS đã bản địa hóa, giao thức tùy chỉnh `kiro-manager-lite://` / `kml://`, và chỉ chạy một phiên bản duy nhất (mở lại sẽ đánh thức cửa sổ đang chạy)
- Chi tiết, biểu đồ và các hộp thoại trên trang quản lý được gắn theo thao tác của người dùng theo thời gian thực, chuyển trang không còn chờ hiệu ứng thoát, giảm cảm giác màn hình trắng khi dữ liệu lớn
- Cập nhật trong ứng dụng: khi có phiên bản mới, gói cài đặt cho nền tảng hiện tại được tải ngay trong ứng dụng, hiển thị tiến độ và có thể hủy bất cứ lúc nào, tải xong kiểm tra SHA-256 (hiển thị song song giá trị của GitHub và giá trị cục bộ); khi chọn "Cài đặt và khởi động lại", ứng dụng thoát bình thường trước, sau đó trình trợ giúp cài đặt mở trình cài đặt của hệ thống (macOS pkg), trình hướng dẫn cài đặt (Windows) hoặc thay thế AppImage (Linux)
- Kiểm tra cập nhật thủ công ở trang Giới thiệu sẽ hiện trạng thái đang tải ngay; khi GitHub API lỗi sẽ tự động thử lại và dùng trang Releases làm phương án dự phòng, thất bại thì có thể thử lại hoặc cập nhật thủ công

---

## 📥 Tải xuống

<p align="center">
  <a href="https://github.com/lucks-cloud/kiro-manager-lite/releases/latest">
    <img src="https://img.shields.io/badge/⬇%20Tải%20bản%20mới%20nhất-v1.0.60-6c5ce7?style=for-the-badge" alt="Tải bản mới nhất">
  </a>
  <a href="https://github.com/lucks-cloud/kiro-manager-lite/releases">
    <img src="https://img.shields.io/badge/Tất%20cả%20phiên%20bản-Releases-24292f?style=for-the-badge&logo=github" alt="Tất cả phiên bản">
  </a>
</p>

**Phiên bản mới nhất: v1.0.60** (2027-01-01) · Chi tiết thay đổi xem tại [CHANGELOG.md](../../CHANGELOG.md) (tiếng Trung)

### Chọn gói cài đặt phù hợp

<!-- Khi phát hành, sửa cùng lúc với version trong package.json: số phiên bản xuất hiện ở huy hiệu của mục này, dòng phiên bản mới nhất và mọi liên kết trực tiếp trong bảng dưới đây -->

| Nền tảng | Tệp | Thiết bị phù hợp | Tải nhanh |
| --- | --- | --- | --- |
| macOS (Apple Silicon) | `*-mac-arm64.pkg` (khuyên dùng) hoặc `*-mac-arm64.dmg` | Chip Apple dòng M | [Gói cài đặt .pkg (khuyên dùng)](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-arm64.pkg) · [Ảnh đĩa .dmg](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-arm64.dmg) |
| macOS (Intel) | `*-mac-x64.pkg` (khuyên dùng) hoặc `*-mac-x64.dmg` | Chip Intel | [Gói cài đặt .pkg (khuyên dùng)](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-x64.pkg) · [Ảnh đĩa .dmg](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-x64.dmg) |
| Windows | `*-win-x64-setup.exe` | Windows 64 bit | [Gói cài đặt .exe](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-win-x64-setup.exe) |
| Linux | `*-linux-x86_64.AppImage` | Linux x86 64 bit | [.AppImage](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-linux-x86_64.AppImage) |

Không chắc máy Mac dùng chip nào: mở **menu Apple → Giới thiệu về máy Mac này** và xem mục "Chip".

Trên macOS nên dùng `.pkg`: nhấp đúp rồi cài theo trình hướng dẫn, cài xong mở ứng dụng sẽ không còn bị báo "bị hỏng".

`.zip`, `.blockmap` và `latest*.yml` dùng cho tự động cập nhật, cài thủ công thì không cần tải.

### Yêu cầu hệ thống

| Nền tảng | Phiên bản tối thiểu | Kiến trúc |
| --- | --- | --- |
| macOS | 13 Ventura | arm64 / x64 |
| Windows | Windows 10 | Chỉ x64 |
| Linux | Các bản phân phối phổ biến (các phiên bản Ubuntu / Debian / Fedora v.v. còn được bảo trì) | Chỉ x64 |

Ngưỡng phiên bản tuân theo [phạm vi nền tảng được hỗ trợ](https://github.com/electron/electron#platform-support) của Electron 45 (Chromium 156).
**Từ v1.0.38, phiên bản macOS tối thiểu được nâng từ 11 Big Sur lên 13 Ventura** (Chromium đã ngừng hỗ trợ macOS 12 trở về trước);
người dùng vẫn đang ở macOS 11 / 12 vui lòng tiếp tục dùng [v1.0.37](https://github.com/lucks-cloud/kiro-manager-lite/releases/tag/v1.0.37).
Windows và Linux tạm thời chưa có gói arm64: phụ thuộc native `cbor-extract` không có bản dựng sẵn tương ứng,
nên biên dịch chéo trên CI chắc chắn thất bại. Sau khi cài đặt, ứng dụng chiếm khoảng 300–400 MB.

### Lưu ý khi cài đặt

- **Windows**: nhấp đúp `.exe` để cài đặt. Gói cài đặt chưa được ký mã, SmartScreen có thể báo "Windows đã bảo vệ PC của bạn";
  sau khi xác nhận tệp đến từ Releases chính thức, chọn "Thông tin thêm → Vẫn chạy" là được, **đừng vì việc này mà tắt SmartScreen hay phần mềm diệt virus**.
- **macOS**: nên nhấp đúp `.pkg` và cài theo trình hướng dẫn; nếu lần đầu nhấp đúp bị chặn, vào "Cài đặt hệ thống → Quyền riêng tư & Bảo mật" và bấm "Vẫn mở".
  Nếu dùng `.dmg` thì kéo ứng dụng vào "Ứng dụng"; ứng dụng chưa được công chứng (notarize), lần đầu mở có thể báo "bị hỏng" hoặc "không thể xác minh nhà phát triển",
  trong DMG có kèm "安装指南.txt" (hướng dẫn cài đặt) giải thích cách xử lý.
- **Linux**: AppImage không cần cài đặt, chạy `chmod +x` rồi mở trực tiếp; thiếu FUSE thì dùng `--appimage-extract-and-run`.
- **Nâng cấp**: thoát hẳn ứng dụng trước (kể cả tiến trình nền ở khay / thanh menu), rồi cài gói mới đè lên, dữ liệu người dùng không bị ảnh hưởng.
  Trang "Giới thiệu" trong ứng dụng cũng có thể kiểm tra cập nhật.

Gặp tình trạng bị hệ thống chặn, chọn sai kiến trúc, lỗi khi nâng cấp hoặc gỡ cài đặt, xem các bước xử lý đầy đủ tại **[Hướng dẫn cài đặt và câu hỏi thường gặp](../../INSTALL.md)** (tiếng Trung).

---

## 📸 Ảnh chụp màn hình

### Trang chủ

![Trang chủ](screenshots/home.png)

### Quản lý tài khoản

![Quản lý tài khoản](screenshots/account.png)

### Thêm tài khoản

![Thêm tài khoản](screenshots/account-add.png)

### Đăng nhập trực tuyến

![Đăng nhập trực tuyến](screenshots/account-add-online-login.png)

### Chuyển tài khoản

![Chuyển tài khoản](screenshots/account-change.png)

### Quản lý API Key của tài khoản

![Quản lý API Key của tài khoản](screenshots/account-apikey-manager.png)

### Kiểm tra hoạt động tài khoản

![Kiểm tra hoạt động tài khoản](screenshots/account-online-test.png)

### Quản lý API Key

![Quản lý API Key](screenshots/apikey.png)

### Gateway API Key

![Gateway API Key](screenshots/apikey-gateway.png)

### Proxy cục bộ

![Proxy cục bộ](screenshots/proxy.png)

Ảnh chụp thử nghiệm của từng client sau khi kết nối một chạm xem tại [Thử nghiệm kết nối một chạm](proxy-clients.md).

### Proxy API

![Proxy API](screenshots/relay.png)

### Công cụ

![Công cụ](screenshots/tool.png)

### Nhật ký

![Nhật ký](screenshots/system-log.png)

### Cài đặt

![Cài đặt](screenshots/setting.png)

### Giới thiệu

![Giới thiệu](screenshots/about.png)

---

## 🛠️ Công nghệ sử dụng

| Tầng | Lựa chọn |
| --- | --- |
| Framework frontend | React 19.3.1 + TypeScript 6.0.3 |
| Framework desktop | Electron 45.8.3 |
| Quản lý trạng thái | MobX 7.1.11 + mobx-react-lite 5.1.4 |
| Định tuyến | React Router 8.5.5 |
| Thành phần UI | Ant Design for React 6.7.5 |
| Công cụ build | Vite 8.4.6 + electron-vite 6.0.0 |
| Tầng mạng | undici (fetch thống nhất + proxy) |
| Lưu trữ lâu dài | electron-store (lưu trữ mã hóa + sao lưu JSON định kỳ) |
| Tuần tự hóa | cbor-x (API CBOR của cổng web Kiro) |

---

## 🚀 Phát triển

Để phát triển và xây dựng ứng dụng từ mã nguồn, bạn cần Node.js 22.22.0 trở lên.

```bash
# Cài đặt phụ thuộc
npm install

# Khởi động môi trường phát triển
npm run dev

# Kiểm tra kiểu (kể cả việc mọi ngôn ngữ có đủ key chuỗi văn bản hay không)
npm run typecheck

# Kiểm tra trong mã còn chuỗi tiếng Trung viết cứng hay không (đa ngôn ngữ)
npm run i18n:check

# Kiểm tra kiểu + tạo bản build
npm run build

# Đóng gói bộ cài (win / linux tương tự)
npm run build:mac
```

[Phát triển và kiểm thử hồi quy cho trình kết xuất React (tiếng Trung giản thể)](../renderer.md)

---

## 📂 Cấu trúc thư mục

```
.
├── .github/workflows/
│   └── release.yml          Đẩy tag v* thì build cho ba nền tảng, và tạo ghi chú phát hành kèm liên kết trực tiếp "Tải nhanh"
├── build/                   Tài nguyên đóng gói
│   ├── background*.png      Nền cửa sổ DMG (1x / Retina)
│   ├── entitlements.mac*.plist  Khai báo quyền của macOS
│   ├── icon.png             Ảnh gốc của biểu tượng ứng dụng
│   ├── pkg-scripts/preinstall   Trước khi pkg cài đặt, cho ứng dụng còn đang chạy thoát bình thường
│   ├── pkg-scripts/postinstall  Sau khi pkg cài xong, xóa thuộc tính cách ly để tránh báo "bị hỏng"
│   └── 安装指南.txt          Hướng dẫn cài đặt đóng kèm trong DMG macOS
├── docs/
│   ├── i18n.md              Đa ngôn ngữ: quy tắc viết, bảng thuật ngữ và các bước thêm ngôn ngữ mới
│   ├── renderer.md          Phát triển và kiểm thử hồi quy cho trình kết xuất React (tiếng Trung giản thể)
│   ├── image/               Logo và mã QR nhóm trao đổi dùng chung cho mọi ngôn ngữ
│   ├── zh-CN/               proxy-clients.md (thử nghiệm kết nối một chạm) và screenshots/ (ảnh chụp giao diện, proxy/ chứa ảnh chụp client của proxy) bằng tiếng Trung giản thể
│   └── en/ zh-TW/ ja/ ko/ vi/  Các ngôn ngữ khác: README.md, proxy-clients.md và screenshots/ riêng, cấu trúc giống zh-CN
├── resources/
│   ├── icons/               Biểu tượng ứng dụng macOS / Windows
│   └── tray/                Biểu tượng menu khay hệ thống
├── scripts/
│   ├── build-mac.mjs        Đóng gói macOS: build dmg + zip cho cả hai kiến trúc trước, rồi build pkg lần lượt theo từng kiến trúc
│   ├── clean.mjs            Dọn dist và out trước khi đóng gói
│   ├── dev-register-kiro-scheme.sh  Khai báo giao thức kiro:// cho Electron.app ở chế độ phát triển
│   ├── dmg-background.swift Tạo ảnh nền cửa sổ DMG
│   ├── i18n-check.mjs       Tìm chuỗi tiếng Trung còn viết cứng trong mã (npm run i18n:check)
│   ├── pad-mac-icon.py      Thu nhỏ biểu tượng tràn viền và căn giữa, đúng quy chuẩn chừa lề của biểu tượng macOS
│   └── kiro-sdk-versions.sh Tải dmg Kiro chính hãng, trích ra bảng đối chiếu phiên bản IDE ↔ AWS SDK
├── src/                     Mã nguồn, xem bên dưới
├── electron-builder.yml     Cấu hình đóng gói (đặt tên sản phẩm: kiro-account-lite-<phiên bản>-<nền tảng>-<kiến trúc>)
├── electron.vite.config.ts  Cấu hình build cho ba phần tiến trình chính / preload / tiến trình renderer
├── tsconfig*.json           Hai bộ cấu hình kiểm tra kiểu cho phía node và phía web
├── CHANGELOG.md             Nhật ký thay đổi
├── INSTALL.md               Hướng dẫn cài đặt và câu hỏi thường gặp
└── README.md                Giới thiệu dự án (tiếng Trung giản thể); các ngôn ngữ khác ở docs/<ngôn ngữ>/README.md
```

```
src/
  shared/                Nguồn sự thật duy nhất dùng chung cho tiến trình chính và tiến trình renderer
    types.ts             Kiểu dùng chung và cài đặt mặc định
    errors.ts            Chuẩn hóa lỗi và phán định "có phải thất bại tất định hay không"
    refreshPolicy.ts     Chính sách bỏ qua khi làm mới và xếp hàng "lâu chưa kiểm tra nhất được ưu tiên" (thủ công / tự động dùng chung một bản)
    retryPolicy.ts       Quy ước mã trạng thái cho việc thử lại của gateway
    regions.ts           Danh sách và nhóm khu vực AWS
    portalLocale.ts      Khu vực của trình duyệt tích hợp: giá trị đặt sẵn, chuẩn hóa, Accept-Language
    subscription.ts      Chuẩn hóa cấp gói đăng ký
    modelSchema.ts       Phân tích mức suy luận từ schema của mô hình và ghép các trường yêu cầu
    proxyModels.ts       Ánh xạ tên mô hình của reverse proxy và bảng mô hình dự phòng
    itemGroups.ts        Đọc ghi trường đa nhóm và thùng rác dùng chung cho tài khoản và API Key
    backupSchedule.ts    Định nghĩa chu kỳ của kế hoạch sao lưu và thời điểm chạy kế tiếp
    kiroVersion.ts       Phiên bản trong header UA của Kiro: giá trị mặc định, bảng đối chiếu IDE ↔ SDK, chuẩn hóa số phiên bản
    privacyFields.ts     Các trường có thể chọn và phạm vi mặc định của che thông tin riêng tư
    i18n/                Lõi đa ngôn ngữ: danh sách ngôn ngữ, phân giải ngôn ngữ và hàm dịch, dùng chung cho tiến trình chính và renderer
    locales/             Chuỗi văn bản sáu ngôn ngữ của các module shared
    data/
      kiro-sdk-versions.json  Bảng đối chiếu phiên bản do scripts/kiro-sdk-versions.sh tạo ra
  main/
    index.ts             Vòng đời ứng dụng và cửa sổ
    ipc.ts               Đăng ký IPC và đẩy cài đặt runtime xuống
    appMenu.ts           Thanh menu macOS đã bản địa hóa
    appProtocol.ts       Đăng ký giao thức tùy chỉnh và đánh thức ứng dụng
    appearance.ts        Đồng bộ chủ đề cho Chromium
    i18n.ts              Hàm dịch của tiến trình chính, ngôn ngữ theo cài đặt, sau khi chuyển sẽ báo khay hệ thống và thanh menu dựng lại
    locales/             Chuỗi văn bản sáu ngôn ngữ của tiến trình chính (menu, khay hệ thống, hộp thoại, thông báo lỗi)
    ── Tài khoản
    accountService.ts    Xác minh / làm mới / kiểm tra trạng thái / chuyển tài khoản
    onlineLogin.ts       Đăng nhập trực tuyến: mã thiết bị, đăng nhập mạng xã hội, Enterprise SSO
    proactiveRenewal.ts  Điều phối gia hạn chủ động Token
    ── API của Kiro và bản thân IDE
    kiroApi.ts           Làm mới Token, thông tin người dùng, mức sử dụng và credits
    kiroApiKey.ts        Yêu cầu và liệt kê API Key theo từng tài khoản (control plane)
    kiroSubscription.ts  Gói đăng ký: các cấp có thể đăng ký và liên kết hóa đơn / thanh toán Stripe (CSRF double-submit của cổng thông tin)
    kiroAuth.ts          Đọc ghi tệp thông tin xác thực của IDE và quyết định profileArn
    kiroCliAuth.ts       Ghi kho thông tin xác thực Kiro CLI, kiểm tra whoami và đăng xuất
    kiroCrewAuth.ts      Kiểm tra môi trường Crew, đăng nhập, chuyển tài khoản và đăng xuất
    kiroCrewBridge.py    Đồng bộ và xác minh tài khoản qua thư viện đăng nhập của Crew
    kiroCliEnv.ts        Ghi API Key thành biến môi trường KIRO_API_KEY mà Kiro CLI nhận
    kiroToolsInstall.ts  Kiểm tra cài đặt Kiro CLI và Kiro Crew trên máy tính theo ứng dụng được chọn
    kiroChat.ts          Kiểm tra hoạt động: danh sách mô hình và hội thoại streaming
    kiroEndpoints.ts     Định nghĩa duy nhất cho endpoint, ánh xạ khu vực và UA client (số phiên bản lấy từ cài đặt, máy chủ cho phép truy cập theo số phiên bản)
    kiroMachineId.ts     Đọc, đặt lại, sao lưu và khôi phục Machine ID
    kiroSettings.ts      Đọc ghi settings.json của IDE và tiếp quản endpoint
    kiroPermissions.ts   Tự động đồng ý thao tác AI: đọc ghi và khôi phục cho cả hai cơ chế
    kiroCapability.ts    Phiên bản IDE hiện tại có hỗ trợ endpoint gateway tùy chỉnh hay không
    kiroProcess.ts       Phát hiện, mở, đóng và khởi động lại tiến trình IDE
    kiroProfile.ts       Sau khi chuyển tài khoản, ghi lại profile.json của kiroAgent để IDE làm mới ngay mức sử dụng trên thanh trạng thái
    kiroPortal.ts        Cửa sổ riêng tư, thanh công cụ, điều hướng, khu vực và múi giờ của trình duyệt tích hợp
    ── Gateway API Key
    keyService.ts        Quản lý Key và điều phối gateway
    keyGateway.ts        Chuyển tiếp KRS / CPS cục bộ
    gatewayStats.ts      Thống kê số yêu cầu, tỷ lệ thành công, RPM và credits
    gatewayHistory.ts    Lưu lâu dài lịch sử lượt gọi tổng hợp theo phút
    eventStream.ts       Phân tích frame AWS event-stream
    localPorts.ts        Dò và giải phóng cổng đang bị chiếm
    ── Proxy cục bộ
    proxyServer.ts       Dịch vụ HTTP, định tuyến, xác thực, nhật ký và thống kê
    proxyConvert.ts      Chuyển đổi qua lại yêu cầu / phản hồi giữa OpenAI / Anthropic / Gemini và Kiro
    proxyUpstream.ts     Chiến lược chọn tài khoản, thử lại kèm đổi tài khoản và phân tích luồng sự kiện upstream
    proxyClients.ts      Ghi một chạm, phát hiện, khởi động lại và khôi phục chọn lọc cho từng client
    proxyClientInstall.ts  Tìm vị trí cài đặt của từng client (xử lý riêng cho macOS / Windows)
    proxyKeys.ts         API Key của reverse proxy và mức sử dụng theo từng Key
    proxyLogStore.ts     Lưu lâu dài nhật ký yêu cầu và thống kê
    proxyUsageStore.ts   Thống kê mức sử dụng theo tài khoản và theo Key reverse proxy (tệp nhỏ riêng, gộp lại khi ghi đĩa)
    kiroWebSearch.ts     Tìm kiếm web qua Kiro MCP
    searchMemory.ts      Giữ lại kết quả tìm kiếm web được thực thi thay giữa các yêu cầu
    ── Hạ tầng
    net.ts               fetch thống nhất và proxy
    networkCheck.ts      Tra cứu IP đầu ra và kiểm tra kết nối website
    outboundLog.ts       Thống kê tên miền kết nối ra ngoài
    store.ts             Lưu trữ mã hóa và đọc ghi cài đặt (kể cả di chuyển giá trị mặc định cũ)
    dataBackup.ts        Xuất / nhập dữ liệu (JSON văn bản thuần) và khởi tạo lại
    backupScheduler.ts   Kế hoạch sao lưu: xuất ngầm theo chu kỳ, chỉ giữ vài bản mới nhất
    usageHistory.ts      Lịch sử credits (ghi đĩa có debounce)
    refreshTaskLog.ts    Nhật ký tác vụ làm mới tài khoản / API Key (tệp riêng, ghi đĩa có debounce)
    logger.ts            Bộ đệm vòng trong bộ nhớ, ghi đĩa theo phân đoạn, tiếp quản console
    tray.ts              Khay hệ thống
    updater.ts           Kiểm tra phiên bản, kèm kích thước và SHA-256 của gói cài đặt cho nền tảng hiện tại
    updateInstaller.ts   Cập nhật trong ứng dụng: tải xuống, kiểm tra, khởi chạy trình trợ giúp cài đặt và thoát bình thường
    browser.ts           Mở trình duyệt hệ thống
    childEnv.ts          Loại bỏ biến môi trường của chính ứng dụng khi khởi chạy ứng dụng khác
    xlsxWriter.ts        Xuất Excel
    utils.ts             Tiện ích nhỏ dùng chung của tiến trình chính
  preload/               Danh sách cho phép các API được expose qua contextBridge
    index.ts             Dùng cho cửa sổ chính
    index.d.ts           Kiểu window.api mà tiến trình renderer nhìn thấy
    portalBar.ts         Dùng cho thanh công cụ của trình duyệt tích hợp, cách ly hoàn toàn với cửa sổ chính
  renderer/src/
    App.tsx / main.tsx   Component gốc và điểm khởi động (tải tài khoản và API Key, khởi động tự động làm mới)
    router/              React Router
    i18n/                Hàm dịch t() và <I18nT> để nhúng thành phần vào câu
    locales/             Chuỗi giao diện sáu ngôn ngữ; tiếng Trung giản thể tải cùng gói chính, các ngôn ngữ khác tải khi cần
    state/               Trạng thái có thể quan sát và React Hooks
    stores/              MobX (accounts / keys / proxy / relay / settings / update / refreshLog)
    utils/rateGate.ts    Giới hạn tần suất khi làm mới hàng loạt (cứ làm mới N mục thì chờ M giây)
    views/               Home / Accounts / Keys / Proxy / Relay / Tools / Logs / Settings / About
    components/
      layout/            Thanh bên, điều hướng trên cùng, thanh tiêu đề
      home/              Thẻ "Đang sử dụng" và thẻ thống kê hạn mức của Trang chủ
      accounts/          Thẻ tài khoản, ngăn chi tiết, thêm / nhập / xuất, kiểm tra hoạt động, gói đăng ký, thao tác hàng loạt, quản lý tác vụ làm mới và hộp thoại kết quả
      keys/              Thẻ API Key, ngăn chi tiết, nhập / xuất, kiểm tra hoạt động, lịch sử gateway, biến môi trường CLI
      proxy/             Biểu tượng client, danh sách API, quản lý Key của reverse proxy
      tools/             Thẻ công cụ: Machine ID, phiên bản trong header UA của Kiro, tên miền kết nối ra ngoài, kiểm tra mạng
      common/            Dùng chung cho hai trang danh sách: lọc, nhóm, sắp xếp, truy vấn hàng loạt, che thông tin riêng tư, bộ chọn phân cấp mô hình, danh sách ảo, v.v.
    hooks/               chọn nhiều trong danh sách, menu chuột phải, kiểm tra hoạt động streaming, mức sử dụng gần đây, kích thước biểu đồ
    utils/               Định dạng, che thông tin, nhập / xuất, giá trị suy ra từ Key, định vị bộ chọn phân cấp, biểu đồ, cầu nối khay hệ thống, v.v.
    assets/              Kiểu toàn cục và hình ảnh
```

---

## 🔒 Lưu ý bảo mật

- Ứng dụng mã hóa thông tin xác thực và khóa API khi lưu trên thiết bị. Ở chế độ chuyển tiếp, ứng dụng kết nối đến máy chủ chuyển tiếp qua HTTPS, sau đó thiết lập TLS trực tiếp với Kiro hoặc AWS bên trong đường hầm và xác minh chứng chỉ phía trên; máy chủ chuyển tiếp chuyển nguyên dữ liệu đã mã hóa. Ở chế độ trực tiếp, ứng dụng thỏa thuận khóa phiên AES-256-GCM dùng một lần bằng khóa công khai của máy chủ, yêu cầu và phản hồi được mã hóa trong kênh này.
- Tiến trình renderer bật contextIsolation, tắt nodeIntegration, mọi lệnh gọi hệ thống đều đi qua danh sách cho phép của preload
- Nội dung xuất chứa thông tin xác thực có thể đăng nhập trực tiếp, đừng để ở nơi công khai; khi xuất có thể tắt "Bao gồm thông tin xác thực"
- Trong lúc đăng nhập trực tuyến Google / GitHub, giao thức `kiro://` được tạm thời đăng ký cho ứng dụng này (dịch vụ ủy quyền của Kiro chỉ chấp nhận địa chỉ callback cố định này); đăng nhập xong hoặc ứng dụng thoát sẽ hủy đăng ký ngay, không chiếm lâu dài giao thức của Kiro IDE
- Máy chủ callback của Enterprise SSO chỉ lắng nghe một cổng ngẫu nhiên trên `127.0.0.1`, ủy quyền xong là đóng, state và PKCE được kiểm tra suốt quá trình
- "Đến trang chủ Kiro" dùng phân vùng phiên trong bộ nhớ không lưu lâu dài, thoát là xóa; trước mỗi lần mở đều xóa sạch cookie, nên không lẫn tài khoản và cũng không ghi vào trạng thái đăng nhập của trình duyệt của bạn
- Bật gateway cục bộ sẽ ghi đè cấu hình endpoint của Kiro IDE, trước khi sửa có sao lưu, khi tắt sẽ khôi phục; "Tự động đồng ý thao tác AI" cũng sao lưu giá trị gốc và có thể khôi phục nguyên trạng
- Proxy cục bộ mặc định chỉ lắng nghe `127.0.0.1` và bắt buộc kiểm tra API Key; khi mở ra mạng LAN mà tắt kiểm tra sẽ có cảnh báo nổi bật, vì như vậy bất kỳ thiết bị nào cùng mạng cũng dùng được hạn mức của bạn
- Kết nối client một chạm sẽ ghi đè tệp cấu hình của ứng dụng đó, trước khi ghi có sao lưu đầy đủ, khi khôi phục chỉ gỡ phần do ứng dụng này ghi vào
- Trước khi đặt lại Machine ID sẽ tự động sao lưu giá trị gốc, có thể khôi phục bất cứ lúc nào

---

## 🔖 Nhật ký thay đổi

Lịch sử thay đổi của từng phiên bản xem tại [CHANGELOG.md](../../CHANGELOG.md) (tiếng Trung); phiên bản hiện tại là v1.0.60, cập nhật lần cuối ngày 2027-01-01.

---

## 💬 Nhóm trao đổi

<p align="center">
  <img src="../image/qq-group.png" width="260" alt="Nhóm trao đổi QQ">
</p>

---

## 🙏 Lời cảm ơn và giấy phép

Dự án này là mã nguồn mở theo giấy phép AGPL-3.0. Cảm ơn các dự án mã nguồn mở dưới đây đã đi trước khám phá; dự án này học hỏi, tham khảo và triển khai lại trên nền tảng của chúng:

- [Kiro-account-manager](https://github.com/chaogei/Kiro-account-manager): trình quản lý nhiều tài khoản Kiro, nguồn gốc phần triển khai API quản lý tài khoản của dự án này (AGPL-3.0)
- [Kiro-Go](https://github.com/Quorinex/Kiro-Go): dịch vụ Go chuyển tài khoản Kiro thành API tương thích OpenAI / Anthropic
- [kiro.rs](https://github.com/hank9999/kiro.rs): proxy tương thích Anthropic Claude API viết bằng Rust, chuyển yêu cầu thành Kiro API
- [new-api](https://github.com/QuantumNous/new-api): AI gateway kết nối mô hình, ứng dụng và Agent
- [sub2api](https://github.com/touwaeriol/sub2api): nền tảng AI API gateway, phân phối và quản lý hạn mức gói đăng ký

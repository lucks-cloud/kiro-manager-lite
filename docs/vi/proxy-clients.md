# Proxy cục bộ · Thử nghiệm kết nối một chạm

<p align="center">
  <a href="../zh-CN/proxy-clients.md">简体中文</a> ·
  <a href="../en/proxy-clients.md">English</a> ·
  <a href="../zh-TW/proxy-clients.md">繁體中文</a> ·
  <a href="../ja/proxy-clients.md">日本語</a> ·
  <a href="../ko/proxy-clients.md">한국어</a> ·
  <strong>Tiếng Việt</strong>
</p>

Proxy cục bộ biến kho tài khoản Kiro thành API mô hình tương thích OpenAI / Anthropic / Gemini; "Kết nối agent desktop bằng một chạm" ghi API này vào cấu hình của từng client, chỉ cần một lần nhấp là dùng được mô hình của Kiro.

- **Ghi một chạm**: tự động kiểm tra client đã được cài chưa, ghi địa chỉ proxy, API Key và danh sách mô hình Kiro, không cần sửa tệp cấu hình bằng tay
- **Mô hình và khả năng**: ghi các mô hình lấy trực tiếp từ tài khoản hiện tại, kèm giới hạn ngữ cảnh và đầu ra, mức suy luận và khả năng nhận hình ảnh, có thể chọn cả mô hình auto
- **Gọi công cụ**: các công cụ như tạo tệp, chạy lệnh do chính client thực thi, proxy chỉ chuyển đổi giao thức; tìm kiếm web do proxy gọi tính năng tìm kiếm có sẵn của Kiro để thực hiện
- **Khôi phục an toàn**: sao lưu đầy đủ trước khi ghi; với tệp cấu hình dùng chung chỉ sửa phần do ứng dụng này ghi, khi "Khôi phục" cũng chỉ gỡ phần đó, cài đặt riêng của bạn được giữ nguyên
- **Mở và khởi động lại**: nhận biết client có đang chạy hay không, mở hoặc khởi động lại giúp bạn khi cần; Agent dòng lệnh được khởi chạy thẳng trong một terminal mới

Dưới đây là ảnh chụp thử nghiệm của 12 client sau khi kết nối, theo cùng thứ tự trong ứng dụng: Agent dòng lệnh trước, rồi đến ứng dụng desktop.

[← Quay lại README](README.md)

## Agent dòng lệnh

### Claude Code CLI

Nhà cung cấp: Anthropic (<https://claude.com/product/claude-code>)

![Claude Code CLI](screenshots/proxy/claude-code-cli.png)

### Codex CLI

Nhà cung cấp: OpenAI (<https://developers.openai.com/codex/cli>)

![Codex CLI](screenshots/proxy/codex-cli.png)

### DeepSeek Harness Web

Nhà cung cấp: DeepSeek (<https://github.com/deepseek-ai/deepseek-harness>)

![DeepSeek Harness Web](screenshots/proxy/deepseek-harness-web.png)

## Ứng dụng desktop

### Claude Code

Nhà cung cấp: Anthropic (<https://claude.ai/download>)

![Claude Code](screenshots/proxy/claude-code.png)

### Codex

Nhà cung cấp: OpenAI (<https://openai.com/codex>)

![Codex](screenshots/proxy/codex.png)

### DeepSeek Harness

Nhà cung cấp: DeepSeek (<https://deepseek.com/harness>)

![DeepSeek Harness](screenshots/proxy/deepseek-harness.png)

### Cursor

Nhà cung cấp: Anysphere (<https://cursor.com>)

![Cursor](screenshots/proxy/cursor.png)

### VS Code

Nhà cung cấp: Microsoft (<https://code.visualstudio.com>)

![VS Code](screenshots/proxy/vscode.png)

### WorkBuddy

Nhà cung cấp: Tencent (<https://www.workbuddy.cn>)

![WorkBuddy](screenshots/proxy/workbuddy.png)

### Qoder CN

Nhà cung cấp: Alibaba (<https://qoder.com.cn>)

![Qoder CN](screenshots/proxy/qoder.png)

### ZCode

Nhà cung cấp: Z.ai (<https://zcode.z.ai>)

![ZCode](screenshots/proxy/zcode.png)

### Kimi Code

Nhà cung cấp: Moonshot AI (<https://www.kimi.com/code>)

![Kimi Code](screenshots/proxy/kimicode.png)

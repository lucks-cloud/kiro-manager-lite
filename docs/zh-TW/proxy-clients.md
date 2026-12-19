# 本機反向代理 · 一鍵接入實測

<p align="center">
  <a href="../zh-CN/proxy-clients.md">简体中文</a> ·
  <a href="../en/proxy-clients.md">English</a> ·
  <strong>繁體中文</strong> ·
  <a href="../ja/proxy-clients.md">日本語</a> ·
  <a href="../ko/proxy-clients.md">한국어</a> ·
  <a href="../vi/proxy-clients.md">Tiếng Việt</a>
</p>

本機反向代理把 Kiro 帳號池轉成 OpenAI / Anthropic / Gemini 相容的模型介面，「一鍵接入桌面 agent」負責把這個介面寫進各用戶端的設定，點一下就能使用 Kiro 的模型。

- **一鍵寫入**：自動偵測用戶端是否安裝，寫入反向代理位址、API Key 與 Kiro 模型清單，不必手動修改設定檔
- **模型與能力**：依目前帳號即時取得的模型寫入，附上下文與輸出上限、推理檔位、圖片輸入能力，auto 模型也可一併選用
- **工具呼叫**：建立檔案、執行指令等工具由用戶端自己執行，反向代理只做協定轉換；網路搜尋由反向代理呼叫 Kiro 內建的搜尋完成
- **安全還原**：寫入前完整備份，共用的設定檔只改本應用程式寫入的部分，「還原」時也只移除這部分，你自己的設定原樣保留
- **開啟與重新啟動**：辨識用戶端是否正在執行，視需要代為開啟或重新啟動，命令列 Agent 直接在新的終端機裡啟動

以下是 12 個用戶端接入後的實測截圖，順序與應用程式內一致：先命令列 Agent，再桌面應用程式。

[← 返回 README](README.md)

## 命令列 Agent

### Claude Code CLI

供應商：Anthropic（ <https://claude.com/product/claude-code> ）

![Claude Code CLI](screenshots/proxy/claude-code-cli.png)

### Codex CLI

供應商：OpenAI（ <https://developers.openai.com/codex/cli> ）

![Codex CLI](screenshots/proxy/codex-cli.png)

### DeepSeek Harness Web

供應商：DeepSeek（ <https://github.com/deepseek-ai/deepseek-harness> ）

![DeepSeek Harness Web](screenshots/proxy/deepseek-harness-web.png)

## 桌面應用程式

### Claude Code

供應商：Anthropic（ <https://claude.ai/download> ）

![Claude Code](screenshots/proxy/claude-code.png)

### Codex

供應商：OpenAI（ <https://openai.com/codex> ）

![Codex](screenshots/proxy/codex.png)

### DeepSeek Harness

供應商：DeepSeek（ <https://deepseek.com/harness> ）

![DeepSeek Harness](screenshots/proxy/deepseek-harness.png)

### Cursor

供應商：Anysphere（ <https://cursor.com> ）

![Cursor](screenshots/proxy/cursor.png)

### VS Code

供應商：Microsoft（ <https://code.visualstudio.com> ）

![VS Code](screenshots/proxy/vscode.png)

### WorkBuddy

供應商：Tencent（ <https://www.workbuddy.cn> ）

![WorkBuddy](screenshots/proxy/workbuddy.png)

### Qoder CN

供應商：Alibaba（ <https://qoder.com.cn> ）

![Qoder CN](screenshots/proxy/qoder.png)

### ZCode

供應商：Z.ai（ <https://zcode.z.ai> ）

![ZCode](screenshots/proxy/zcode.png)

### Kimi Code

供應商：Moonshot AI（ <https://www.kimi.com/code> ）

![Kimi Code](screenshots/proxy/kimicode.png)

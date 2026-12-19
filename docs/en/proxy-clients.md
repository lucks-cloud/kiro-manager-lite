# Local proxy · One-click setup tests

<p align="center">
  <a href="../zh-CN/proxy-clients.md">简体中文</a> ·
  <strong>English</strong> ·
  <a href="../zh-TW/proxy-clients.md">繁體中文</a> ·
  <a href="../ja/proxy-clients.md">日本語</a> ·
  <a href="../ko/proxy-clients.md">한국어</a> ·
  <a href="../vi/proxy-clients.md">Tiếng Việt</a>
</p>

The local proxy turns your Kiro account pool into OpenAI / Anthropic / Gemini compatible model APIs. "One-click setup for agents" writes that API into each client's configuration, so a single click is all it takes to use Kiro's models.

- **One-click write**: detects whether the client is installed and writes the proxy address, API Key and Kiro model list, so you never edit config files by hand
- **Models and capabilities**: writes the models fetched live for the current account, with context and output limits, reasoning effort and image input support; the auto model is offered too
- **Tool calls**: tools such as creating files and running commands are executed by the client itself, and the proxy only converts the protocol; web search is done by the proxy through Kiro's built-in search
- **Safe restore**: a full backup is made before writing; in shared config files only the part written by this app is changed, and "Restore" removes only that part, so your own settings stay as they were
- **Open and restart**: detects whether the client is running and opens or restarts it when needed; CLI agents start directly in a new terminal

Below are test screenshots of the 12 clients after setup, in the same order as in the app: CLI agents first, then desktop apps.

[← Back to README](README.md)

## CLI agents

### Claude Code CLI

Provider: Anthropic (<https://claude.com/product/claude-code>)

![Claude Code CLI](screenshots/proxy/claude-code-cli.png)

### Codex CLI

Provider: OpenAI (<https://developers.openai.com/codex/cli>)

![Codex CLI](screenshots/proxy/codex-cli.png)

### DeepSeek Harness Web

Provider: DeepSeek (<https://github.com/deepseek-ai/deepseek-harness>)

![DeepSeek Harness Web](screenshots/proxy/deepseek-harness-web.png)

## Desktop apps

### Claude Code

Provider: Anthropic (<https://claude.ai/download>)

![Claude Code](screenshots/proxy/claude-code.png)

### Codex

Provider: OpenAI (<https://openai.com/codex>)

![Codex](screenshots/proxy/codex.png)

### DeepSeek Harness

Provider: DeepSeek (<https://deepseek.com/harness>)

![DeepSeek Harness](screenshots/proxy/deepseek-harness.png)

### Cursor

Provider: Anysphere (<https://cursor.com>)

![Cursor](screenshots/proxy/cursor.png)

### VS Code

Provider: Microsoft (<https://code.visualstudio.com>)

![VS Code](screenshots/proxy/vscode.png)

### WorkBuddy

Provider: Tencent (<https://www.workbuddy.cn>)

![WorkBuddy](screenshots/proxy/workbuddy.png)

### Qoder CN

Provider: Alibaba (<https://qoder.com.cn>)

![Qoder CN](screenshots/proxy/qoder.png)

### ZCode

Provider: Z.ai (<https://zcode.z.ai>)

![ZCode](screenshots/proxy/zcode.png)

### Kimi Code

Provider: Moonshot AI (<https://www.kimi.com/code>)

![Kimi Code](screenshots/proxy/kimicode.png)

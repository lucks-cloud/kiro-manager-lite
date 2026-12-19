# ローカルプロキシ · ワンクリック接続の実機テスト

<p align="center">
  <a href="../zh-CN/proxy-clients.md">简体中文</a> ·
  <a href="../en/proxy-clients.md">English</a> ·
  <a href="../zh-TW/proxy-clients.md">繁體中文</a> ·
  <strong>日本語</strong> ·
  <a href="../ko/proxy-clients.md">한국어</a> ·
  <a href="../vi/proxy-clients.md">Tiếng Việt</a>
</p>

ローカルプロキシは Kiro のアカウントプールを OpenAI / Anthropic / Gemini 互換のモデル API に変換します。「デスクトップ agent にワンクリック接続」がこの API を各クライアントの設定に書き込むので、クリック 1 回で Kiro のモデルを使えます。

- **ワンクリック書き込み**：クライアントがインストールされているかを自動で確認し、プロキシのアドレス、API Key、Kiro のモデル一覧を書き込みます。設定ファイルを手で編集する必要はありません
- **モデルと機能**：現在のアカウントからリアルタイムに取得したモデルを書き込みます。コンテキストと出力の上限、推論レベル、画像入力の可否も含み、auto モデルも選べます
- **ツール呼び出し**：ファイルの作成やコマンドの実行などのツールはクライアント自身が実行し、プロキシはプロトコルの変換だけを行います。Web 検索はプロキシが Kiro 内蔵の検索を呼び出して行います
- **安全な復元**：書き込む前に完全なバックアップを取ります。共有の設定ファイルは本アプリが書き込んだ部分だけを変更し、「復元」でもその部分だけを取り除くので、ご自身の設定はそのまま残ります
- **起動と再起動**：クライアントが実行中かを判別し、必要に応じて代わりに起動または再起動します。コマンドラインの Agent は新しいターミナルでそのまま起動します

以下は 12 種類のクライアントで接続した後の実機スクリーンショットです。順序はアプリ内と同じで、コマンドラインの Agent、デスクトップアプリの順です。

[← README に戻る](README.md)

## コマンドラインの Agent

### Claude Code CLI

提供元：Anthropic（ <https://claude.com/product/claude-code> ）

![Claude Code CLI](screenshots/proxy/claude-code-cli.png)

### Codex CLI

提供元：OpenAI（ <https://developers.openai.com/codex/cli> ）

![Codex CLI](screenshots/proxy/codex-cli.png)

### DeepSeek Harness Web

提供元：DeepSeek（ <https://github.com/deepseek-ai/deepseek-harness> ）

![DeepSeek Harness Web](screenshots/proxy/deepseek-harness-web.png)

## デスクトップアプリ

### Claude Code

提供元：Anthropic（ <https://claude.ai/download> ）

![Claude Code](screenshots/proxy/claude-code.png)

### Codex

提供元：OpenAI（ <https://openai.com/codex> ）

![Codex](screenshots/proxy/codex.png)

### DeepSeek Harness

提供元：DeepSeek（ <https://deepseek.com/harness> ）

![DeepSeek Harness](screenshots/proxy/deepseek-harness.png)

### Cursor

提供元：Anysphere（ <https://cursor.com> ）

![Cursor](screenshots/proxy/cursor.png)

### VS Code

提供元：Microsoft（ <https://code.visualstudio.com> ）

![VS Code](screenshots/proxy/vscode.png)

### WorkBuddy

提供元：Tencent（ <https://www.workbuddy.cn> ）

![WorkBuddy](screenshots/proxy/workbuddy.png)

### Qoder CN

提供元：Alibaba（ <https://qoder.com.cn> ）

![Qoder CN](screenshots/proxy/qoder.png)

### ZCode

提供元：Z.ai（ <https://zcode.z.ai> ）

![ZCode](screenshots/proxy/zcode.png)

### Kimi Code

提供元：Moonshot AI（ <https://www.kimi.com/code> ）

![Kimi Code](screenshots/proxy/kimicode.png)

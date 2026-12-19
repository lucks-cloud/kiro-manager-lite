# 로컬 프록시 · 원클릭 연결 실측

<p align="center">
  <a href="../zh-CN/proxy-clients.md">简体中文</a> ·
  <a href="../en/proxy-clients.md">English</a> ·
  <a href="../zh-TW/proxy-clients.md">繁體中文</a> ·
  <a href="../ja/proxy-clients.md">日本語</a> ·
  <strong>한국어</strong> ·
  <a href="../vi/proxy-clients.md">Tiếng Việt</a>
</p>

로컬 프록시는 Kiro 계정 풀을 OpenAI / Anthropic / Gemini 호환 모델 API로 바꿉니다. "데스크톱 agent 원클릭 연결"이 이 API를 각 클라이언트 설정에 기록하므로, 클릭 한 번이면 Kiro 모델을 사용할 수 있습니다.

- **원클릭 설정**: 클라이언트 설치 여부를 자동으로 확인하고 프록시 주소, API Key, Kiro 모델 목록을 기록하므로 설정 파일을 직접 고칠 필요가 없습니다
- **모델과 기능**: 현재 계정에서 실시간으로 가져온 모델을 기록하며, 컨텍스트와 출력 한도, 추론 단계, 이미지 입력 지원 여부도 함께 넣고 auto 모델도 고를 수 있습니다
- **도구 호출**: 파일 만들기, 명령 실행 같은 도구는 클라이언트가 직접 실행하고 프록시는 프로토콜 변환만 합니다. 웹 검색은 프록시가 Kiro 내장 검색을 호출해 처리합니다
- **안전한 복원**: 기록 전에 전체 백업을 만들고, 공용 설정 파일은 이 앱이 기록한 부분만 바꾸며 "복원"할 때도 그 부분만 걷어 내므로 사용자 설정은 그대로 유지됩니다
- **열기와 재시작**: 클라이언트가 실행 중인지 확인해 필요하면 대신 열거나 재시작하며, 명령줄 Agent는 새 터미널에서 바로 시작합니다

아래는 클라이언트 12개를 연결한 뒤의 실측 스크린샷입니다. 순서는 앱 안과 같으며 명령줄 Agent, 데스크톱 앱 순입니다.

[← README로 돌아가기](README.md)

## 명령줄 Agent

### Claude Code CLI

제공사: Anthropic (<https://claude.com/product/claude-code>)

![Claude Code CLI](screenshots/proxy/claude-code-cli.png)

### Codex CLI

제공사: OpenAI (<https://developers.openai.com/codex/cli>)

![Codex CLI](screenshots/proxy/codex-cli.png)

### DeepSeek Harness Web

제공사: DeepSeek (<https://github.com/deepseek-ai/deepseek-harness>)

![DeepSeek Harness Web](screenshots/proxy/deepseek-harness-web.png)

## 데스크톱 앱

### Claude Code

제공사: Anthropic (<https://claude.ai/download>)

![Claude Code](screenshots/proxy/claude-code.png)

### Codex

제공사: OpenAI (<https://openai.com/codex>)

![Codex](screenshots/proxy/codex.png)

### DeepSeek Harness

제공사: DeepSeek (<https://deepseek.com/harness>)

![DeepSeek Harness](screenshots/proxy/deepseek-harness.png)

### Cursor

제공사: Anysphere (<https://cursor.com>)

![Cursor](screenshots/proxy/cursor.png)

### VS Code

제공사: Microsoft (<https://code.visualstudio.com>)

![VS Code](screenshots/proxy/vscode.png)

### WorkBuddy

제공사: Tencent (<https://www.workbuddy.cn>)

![WorkBuddy](screenshots/proxy/workbuddy.png)

### Qoder CN

제공사: Alibaba (<https://qoder.com.cn>)

![Qoder CN](screenshots/proxy/qoder.png)

### ZCode

제공사: Z.ai (<https://zcode.z.ai>)

![ZCode](screenshots/proxy/zcode.png)

### Kimi Code

제공사: Moonshot AI (<https://www.kimi.com/code>)

![Kimi Code](screenshots/proxy/kimicode.png)

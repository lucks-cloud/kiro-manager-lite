<p align="center">
  <img src="../image/logo.png" width="128" height="128" alt="Kiro Manager Lite Logo">
</p>

<h1 align="center">Kiro Manager Lite</h1>

<p align="center">
  <strong>Kiro 다중 계정 및 API Key 관리자 라이트 버전</strong>
</p>

<p align="center">
  Kiro Manager Lite로 여러 Kiro 계정과 API 키를 한곳에서 관리할 수 있습니다. Kiro IDE, CLI, Crew에서 계정을 빠르게 전환하고 크레딧 사용량과 모델 호출 기록을 확인하세요.<br>
  Electron 기반의 데스크톱 앱으로 Windows, macOS, Linux를 지원합니다. 사용자 인터페이스는 React, TypeScript, Ant Design으로 개발했습니다.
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
  <strong>한국어</strong> ·
  <a href="../vi/README.md">Tiếng Việt</a>
</p>

## ✨ 주요 기능

### 🏠 홈

- 시간대에 맞춘 인사와 함께 전체 자격 증명 수, 계정 수, API Key 수, 정상 / 오류 수를 한눈에 볼 수 있습니다(정상과 오류 수는 계정과 API Key를 합쳐 집계)
- 계정 한도 통계와 API Key 한도 통계를 좌우로 나란히 표시합니다: 총 한도, 사용됨, 사용 가능 한도, 사용률과 전체 진행률. 요금제 하향으로 사용량이 한도를 넘으면 따로 알려 주며, 이때 사용 가능 한도는 0으로 계산합니다
- “현재 사용 중”에는 Kiro IDE, Kiro CLI, Kiro Crew, Kiro API Key 게이트웨이의 카드 네 개가 창 너비에 맞춰 배치됩니다. 카드를 클릭하면 세부 정보를 볼 수 있고, 다시 감지하면 로그인 및 게이트웨이 상태가 갱신됩니다.

### 🔐 다중 계정 관리

**추가와 목록**

- 다섯 가지 추가 방식: Google / GitHub 소셜 로그인, AWS Builder ID 기기 코드, Enterprise IAM Identity Center SSO, OIDC 자격 증명, 이 컴퓨터에 이미 로그인된 Kiro 자격 증명 읽기
- 검색, 상태 / 모델 수 / 구독 / 로그인 방식 / 크레딧 사용 비율 / 총 크레딧 / 남은 크레딧 / 가져온 시간 범위(초 단위까지) 필터, 정렬, 다중 선택과 일괄 작업을 지원합니다. 계정이 수천 개여도 가상 목록으로 부드럽게 동작합니다
- 사용자 지정 그룹: 만들기 / 이름 변경 / 삭제, 길게 눌러 드래그로 정렬, 그룹별("미분류" 포함) 다중 선택 필터를 지원하고, 선택한 계정을 그룹에 일괄로 넣거나 뺄 수 있으며, 카드에 그룹 태그가 바로 표시됩니다
- 카드에 이메일, 닉네임, 메모, 구독 요금제, 크레딧 사용 비율, Token 남은 시간이 표시됩니다. 메모는 직접 입력해 용도나 출처를 표시하는 데 쓸 수 있습니다
- 세 가지 보기를 전환할 수 있고 선택이 기억됩니다: 카드, 컴팩트 카드(한도 상세 접기), 목록(계정마다 가로 한 줄로, 한 화면에 수십 개 표시)
- 상세 패널에서 구독 요금제, 크레딧 구성, 초과 요금, Token 유효 기간과 전체 자격 증명을 펼쳐 보고 클릭 한 번으로 복사할 수 있습니다

**계정 전환과 유지**

- 클릭 한 번으로 선택한 계정의 자격 증명을 Kiro IDE에 저장할 수 있습니다.
- 계정 카드와 상세 패널의 빠른 로그인 메뉴에서 Kiro IDE, Kiro CLI, Kiro Crew에 각각 로그인하거나 로그아웃할 수 있습니다. “모두 로그인”은 선택한 계정으로 세 앱에 차례로 로그인합니다.
- Kiro IDE 또는 Kiro Crew에 로그인한 후 “다시 시작”을 누르면 해당 앱이 다시 시작됩니다. “닫기”를 누르면 대화 상자만 닫힙니다. “모두 로그인” 후에는 “다시 시작” 메뉴에서 IDE 또는 Crew를 선택할 수 있습니다.
- 독립 로그인을 지원하는 Crew 데스크톱 앱에서는 CLI에 먼저 로그인할 필요가 없습니다. Crew에 로그인하거나 세 앱에 모두 로그인하면 Crew 계정이 즉시 전환되며 백그라운드 작업에도 영향을 줍니다. 전환 후 새 채팅을 시작하세요. CLI 로그인을 공유하는 버전에는 안내가 표시되며 CLI에서 로그아웃하면 해당 Crew 세션에도 영향을 줍니다.
- 전환 전에 `profileArn` 후보를 하나씩 실제로 테스트한 뒤 디스크에 기록합니다. 이 필드를 잘못 쓰는 것이 IDE에서 "Invalid token" 오류가 나는 주된 원인입니다
- Token / 사용량과 크레딧을 일괄로 새로 고치고 예약 자동 갱신을 지원합니다. "IDE 사전 갱신"은 IDE 현재 계정의 Token이 약 15분 남았을 때 먼저 갱신해 디스크에 기록하므로, IDE가 스스로 갱신하다 충돌해 로그아웃되는 일을 막습니다
- 실제 스트리밍 대화로 상태를 확인합니다. 출력을 실시간으로 보고 언제든 중지할 수 있습니다. 정지된 계정은 runtime 측의 실제 대화로만 드러납니다. 응답 영역의 "전체 응답 보기"에서 공식 서버로 보낸 모든 요청과 원본 응답을 확인할 수 있습니다(성공, 실패, 중지 모두)
- 상태 확인 모델 선택이 검색 가능한 계단식 선택으로 바뀌었습니다. 두 번째 단계는 해당 모델 자체의 추론 단계입니다(Claude 계열은 low / medium / high / xhigh / max, GPT 계열은 none도 있으며, 이 단계가 없는 모델은 두 번째 단계를 표시하지 않음). 주 모델만 선택하면 기본 추론 단계가 자동으로 채워집니다

**계정 API Key**

- 카드의 열쇠 아이콘을 누르면 해당 계정 자격 증명으로 Kiro 컨트롤 플레인에 Key를 요청하고, 이미 만든 모든 Key(이름, 접두사, 생성 시간)를 보여 줍니다
- 업스트림은 전체 평문을 생성할 때 한 번만 반환하므로, 생성 후 별도 창에 표시하며 복사하거나 클릭 한 번으로 API Key 관리에 추가할 수 있습니다. 창을 닫으면 목록에는 접두사만 남습니다
- 일괄 생성: 여러 계정을 선택한 뒤 "일괄 작업"에서 계정마다 Key를 하나씩 생성합니다. 순서대로 하나씩 실행하며 하나가 실패해도 나머지에 영향을 주지 않고, 중지하거나 실패 항목을 재시도할 수 있습니다. 생성 후 전체를 복사하거나 일괄 가져오기로 API Key 관리에 추가할 수 있습니다

**구독 관리**

- 카드의 구독 태그를 클릭하면 구독 관리가 열립니다. 창에서 먼저 상태를 조회한 뒤 나뉩니다: 구독 중인 계정은 내장 브라우저로 Stripe 청구 페이지를 바로 열고(요금제 변경과 해지는 그쪽에서 진행), 구독하지 않은 계정은 공식적으로 가입 가능한 요금제 목록을 보여 줍니다
- 요금제 카드에는 이름, 가격, 청구 주기, 특징이 표시되고 현재 요금제가 표시됩니다. 요금제마다 두 가지 동작이 있습니다. 결제 링크를 생성해 내장 브라우저로 열거나, 링크만 클립보드에 복사합니다(다른 곳에서 결제하거나 먼저 저장해 둘 때 브라우저를 열 필요가 없음)
- 조회 전에 필요하면 해당 계정의 Token을 갱신합니다. 포털의 구독 API는 cookie 속 AccessToken을 기준으로 하는데, IDE는 자신이 사용 중인 계정만 갱신하기 때문입니다
- 조회에 실패하면 원본 오류를 그 자리에 표시하고 "닫기 / 다시 시도"를 제공하므로 창을 닫았다 다시 열 필요가 없습니다
- **구독 링크 일괄 생성**: 여러 계정을 선택한 뒤 "일괄 작업"에서 구독 요금제를 하나 고르면(선택한 첫 번째 계정으로 가입 가능한 요금제를 공식 서버에 조회), 계정마다 차례로 Stripe 구독 링크를 생성합니다.
  이미 구독 중인 계정은 실패로 처리하며, 하나가 실패해도 나머지에 영향을 주지 않고 중지하거나 실패 항목을 재시도할 수 있습니다. 생성 후 각 행을 내장 브라우저로 열거나 복사할 수 있고, txt(`이메일----구독 링크`)로 다운로드할 수도 있습니다

**공식 사이트로 이동**

- 해당 계정 자격 증명으로 앱 안의 비공개 창에서 Kiro 공식 사이트 대시보드에 바로 들어갑니다. 계정을 전환한 뒤 직접 로그인할 필요가 없습니다
- 세션 파티션은 유지되지 않고 종료하면 지워지며, 사용자 브라우저의 로그인 정보도 건드리지 않습니다. 열 때마다 먼저 cookie를 비워 이전 계정이 보이지 않게 합니다
- 페이지 안의 이동은 처음부터 끝까지 앱 안에서 이루어지므로(외부 링크와 하위 팝업 포함), 시스템 브라우저로 넘어가 세션을 잃는 일이 없습니다
- 도구 모음 내장: 뒤로 / 앞으로 / 새로 고침, 아무 주소로나 이동할 수 있는 주소 표시줄, 로딩 진행 막대, "더보기" 메뉴(IP 조회, Baidu 열기, 링크 복사, 개발자 도구 등). 팝업 창에도 같은 전체 도구 모음이 있습니다
- 설정 → 내장 브라우저 → 네트워크 프록시에서 비공개 창과 팝업용 프록시를 별도로 설정할 수 있습니다. 끄거나 주소를 비워 두면 시스템 프록시를 사용합니다. 활성화한 뒤 더 보기 오른쪽의 프록시 버튼을 누르면 첫 탐색과 현재 페이지의 프록시 규칙, 첫 응답과 캐시 상태, 각 검사 사이트에서 확인한 IP와 지역이 표시됩니다. 다른 사이트에서는 IP가 다르게 보일 수 있습니다.
- 페이지 로드가 시작되기 전에 일시적인 연결 오류가 발생하면 한 번 자동으로 재시도할 수 있습니다. 이미 데이터를 수신 중인 페이지는 6초가 지나도 새로 고치지 않습니다.
- 요청 헤더는 일반 Chrome처럼 위장하며, 설정의 "내장 브라우저"에서 지역을 지정할 수 있습니다(자주 쓰는 지역 50개 내장, 사용자 지정 BCP 47 태그도 지원)

### 🔑 API Key 관리

- 개별 추가, 일괄 가져오기, 검색, 구독 / 상태 / 모델 수 / 사용량 / 총 크레딧 / 남은 크레딧 / 초기화 시간 / 가져온 시간 범위 필터, 정렬, 내보내기, 일괄 삭제를 지원합니다
- 계정 목록과 같은 사용자 지정 그룹: 만들기 / 이름 변경 / 삭제, 길게 눌러 드래그로 정렬, 그룹별 다중 선택 필터, 일괄 그룹 설정을 지원하며, 카드에 그룹 태그가 표시됩니다
- 마찬가지로 카드, 컴팩트 카드, 목록 세 가지 보기를 전환할 수 있고 선택이 기억됩니다
- Key마다 리전을 따로 지정하며 구독 요금제, 가입 이메일, User ID, 한도, 초기화 시간, 오류 원인을 표시합니다
- 개별 및 일괄 새로 고침, 실제 대화 상태 확인, 일괄 상태 확인을 지원합니다. 상태 확인 모델도 검색 가능한 계단식 선택이며, 추론 단계를 고를 수 있고 크레딧 배율이 표시됩니다
- Key가 많으면 가상 그리드로 렌더링합니다. 상세, 기록, 상태 확인, 가져오기 / 내보내기 창은 필요할 때만 마운트해 첫 화면 부담을 줄입니다

### 🌐 로컬 게이트웨이 및 호출 통계

- 로컬 KRS / CPS 게이트웨이가 Kiro IDE 요청을 지정한 API Key로 인수하며, 실행 중에도 Key를 즉시 바꿀 수 있습니다
- 현재 Kiro 버전이 사용자 지정 게이트웨이 엔드포인트를 실제로 지원하는지 자동으로 감지하고, IDE가 설정을 다시 덮어쓰면 자동으로 복구합니다
- 실제 요청 기준으로 요청 수, 성공률, RPM, 서버 측 공식 크레딧 소모를 집계하며, 보조 요청과 대화 요청을 따로 셉니다
- 게이트웨이 호출 기록은 분 단위로 집계해 저장하며, 요청 수 / 성공률 / 크레딧 그래프, 상세와 요약 데이터를 볼 수 있습니다
- 선택 기능인 "게이트웨이 오류 시 자동 이어가기"(API Key 인수 카드의 설정 버튼 오른쪽 아이콘)는 상태 코드, 횟수, 고정 간격에 따라 복구 가능한 오류를 재시도하며, 한도 소진 문제는 가리지 않습니다. 게이트웨이 실행 중에 바꿔도 바로 적용됩니다

### 🔁 로컬 프록시

계정 풀을 표준 대형 모델 API로 바꿔, Claude Code, Codex, Cursor, VS Code 같은 클라이언트가 자신의 모델 서비스처럼 바로 사용할 수 있습니다.

클라이언트 12개의 연결 결과는 [**원클릭 연결 실측 스크린샷**](proxy-clients.md)에서 볼 수 있습니다.

**API와 프로토콜**

- OpenAI(`/v1/chat/completions`, `/v1/responses`, `/v1/models`), Anthropic(`/v1/messages`, `/v1/messages/count_tokens`), Gemini(`/v1beta/models/*:generateContent`)와 호환되며, 운영용 `/health`와 `/admin/*` 엔드포인트도 있습니다
- 스트리밍 출력, 도구 호출, 이미지 입력, 추론 단계를 완전하게 변환합니다. 클라이언트가 지정한 모델은 자동으로 매핑되며, 날짜나 하이픈이 붙은 이름도 인식합니다
- "API 엔드포인트" 창에 모든 엔드포인트가 나열되며, 온라인으로 요청을 보내고 서식이 적용된 응답을 보고 원문이나 요청 예시를 복사할 수 있습니다
- 기본적으로 `127.0.0.1`에서만 수신하며, 포트를 바꾸거나 LAN에 개방할 수 있습니다. 기본적으로 API Key 검증을 강제합니다

**계정 스케줄링**

- 계정 소스는 둘 중 하나를 고릅니다: 계정 관리의 OAuth 계정, 또는 API Key 관리의 Kiro API Key(`ksk_`)
- 사용 전략: 전체 라운드 로빈, 그룹 지정(구성원 수 표시, 그룹 구성원 변경은 실시간 반영), 계정 지정(다중 선택). 선택한 범위 안에서 요청마다 돌아가며 사용합니다
- 자동 재시도를 켜고 끌 수 있습니다: 같은 계정으로 간격을 두고 x번 재시도하고, 그래도 실패하면 조용히 다음 계정으로 넘어갑니다. 한도 소진, 정지, 자격 증명 만료 계정은 바로 건너뜁니다. 출력이 시작된 뒤에는 절대 다시 보내지 않습니다
- 업스트림 엔드포인트는 자동 / CodeWhisperer / Amazon Q 중에서 고를 수 있습니다. 요청 본문이 한도를 넘으면 가장 오래된 긴 메시지를 먼저 잘라 내고, 그다음 가장 오래된 기록을 통째로 버립니다

**도구와 모델**

- 모델 목록은 현재 선택한 계정에서 실시간으로 가져오며, 컨텍스트와 출력 한도, 추론 단계, 크레딧 배율이 함께 표시됩니다
- 도구 실행 모드: 프록시가 Kiro 내장 웹 검색을 호출해 결과를 모델에 돌려주며, 어떤 서드파티 검색 서비스에도 의존하지 않습니다. 검색 결과는 이후 턴에서 기록에 자동으로 다시 채워지며, 자체 검색 도구가 있는 클라이언트(DeepSeek Harness)는 클라이언트가 직접 실행합니다
- 클릭 한 번으로 도구 호출을 비활성화해 순수 대화만 할 수 있습니다

**Key와 통계**

- 여러 개의 `sk-` API Key: 이름을 붙이고 크레딧 한도를 설정할 수 있으며, 다 쓰면 429를 반환합니다. Key마다 요청 수, 크레딧, Tokens, 전체 사용 내역, 모델별 통계, 일별 꺾은선 그래프(기본 최근 7일, 날짜 범위 직접 선택 가능)를 제공합니다
- 요청 로그와 통계를 저장하며 상태, 프로토콜, 모델, 계정, 입력 / 출력 Tokens, 소요 시간, 크레딧을 표로 보여 주고, 소모한 Tokens와 크레딧을 합산합니다

**원클릭 클라이언트 연결**

- 명령줄: Claude Code, Codex CLI, DeepSeek Harness Web. 실행 명령을 제공하며 터미널을 바로 열어 실행할 수 있습니다
- 데스크톱 앱: Claude 데스크톱(3P), Codex 데스크톱, DeepSeek Harness 데스크톱, Cursor(Cursor++), VS Code(Copilot 사용자 지정 엔드포인트), WorkBuddy, Qoder CN, ZCode, Kimi Code
- **Cursor** — 처음 연결할 때 내장된 Cursor++를 오프라인으로 설치하고 Cursor 프로그램 파일을 수정합니다. npx는 필요하지 않습니다. 설정을 저장하면 Cursor의 HTTP/2가 비활성화됩니다. Cursor를 완전히 종료한 후 다시 열고 모델 선택 메뉴에서 설정한 모델을 선택하세요. 복원하면 이 앱이 추가한 공급자를 제거하고 HTTP/2 설정을 되돌립니다. Cursor++와 다른 공급자는 유지됩니다.
- 기록 전에 설치 여부를 확인하고 전체 백업을 만듭니다. 공용 설정 파일은 이 앱이 쓰는 부분만 바꾸고, 복원할 때도 그 부분만 걷어 내므로 사용자 설정은 그대로 유지됩니다
- 모델, 컨텍스트 한도, 추론 단계를 계정에 맞춰 실시간으로 기록합니다. 시스템 프록시가 루프백 주소를 가로채는 것이 감지되면 미리 알려 줍니다

### 📈 사용량 및 기록

- 계정과 API Key는 새로 고칠 때마다 크레딧 변화를 기록하며, 부드러운 추세 그래프, 상세 표, 비우기, Excel 내보내기를 지원합니다
- 기록 그래프는 오버슈트 없는 단조 평활 보간을 사용하며, 시간 축 끝의 라벨도 잘리지 않고 표시됩니다
- 계정이나 Key를 삭제하면 관련 기록, 게이트웨이 통계, 백업 잔여물을 함께 정리해 고아 데이터가 저장 공간을 계속 차지하지 않게 합니다

### 📦 가져오기 및 내보내기

- 계정은 카드 키, 간소화 JSON, 전체 백업 JSON, CSV, TXT를 지원하며, 내용을 붙여넣거나 여러 파일을 한 번에 골라 가져올 수 있습니다
- 카드 키 / TXT / CSV / 클립보드 내보내기에서는 필드를 하나씩 선택하고 드래그로 순서를 바꿀 수 있습니다(기본값은 이메일, 비밀번호, RefreshToken, 로그인 방식이며 ID / Secret은 자동으로 따라옴. 그 밖에 AccessToken, 닉네임, 리전, 구독, 크레딧, 상태도 있음). 형식마다 설정을 따로 기억하며 클릭 한 번으로 기본값을 복원할 수 있습니다
- 내보내기 범위 규칙은 하나뿐입니다: **선택한 항목이 있으면 선택한 항목을, 없으면 전체를 내보냅니다**. 창에서 다시 고를 필요가 없습니다
- API Key 내보내기 형식은 두 가지입니다: `apikey----리전`(구분자는 카드 키와 같고, 다시 가져오면 리전이 복원됨) 또는 한 줄에 Key 하나
- 여러 계정을 선택하면 "압축 파일로 내보내기" 또는 "계정별로 나누어 내보내기"를 할 수 있습니다. 후자는 계정마다 별도 파일 하나와 전체 묶음용 `all` 파일을 만들어 함께 압축하며, 파일 이름이 단일 내보내기와 같아 압축을 풀면 바로 다시 가져올 수 있습니다
- 내보낸 결과는 파일로 저장하거나 클립보드에 복사할 수 있으며, 계정 내보내기에서는 민감한 자격 증명 포함 여부를 고를 수 있습니다
- 내보내기에 성공하면 해당 폴더를 자동으로 열고 파일을 선택해 보여 주며, 설정에서 끌 수 있습니다
- 계정과 Key의 대량 검증 / 새로 고침 동시 실행 수를 설정할 수 있습니다
- **갱신 작업 관리**: 계정과 API Key의 새로 고침 회차(수동 또는 자동)마다 작업 로그가 하나씩 기록되며, 계정별 토큰 / 사용량 결과를 보고 Excel로 내보낼 수 있습니다.
  "N개 갱신할 때마다 M초 대기"로 빈도를 제한할 수 있으며, 진행률, 대기 카운트다운, "중지"는 모두 제목 표시줄에 있습니다. 자동 갱신 시점에 이전 회차가 끝나지 않았으면 이번 회차를 건너뛰어 겹치지 않게 합니다

### 🧰 도구

- **AI 작업 자동 승인**: Kiro의 명령, 파일, 네트워크 작업 권한을 설정합니다. 켜기 전에 보안 위험을 분명히 보여 주며, 끄면 원래대로 복원합니다
- **머신 ID 초기화 및 복원**: Kiro IDE의 기기 식별자가 흩어져 있는 `storage.json`, `machineid`, `state.vscdb`, 공유 `deviceid` 네 곳을 한 번에 초기화합니다(한 곳만 바꾸면 IDE가 다른 곳에서 다시 읽어 옴). 처음 초기화하기 전에 원래 값을 자동으로 백업해 클릭 한 번으로 복원할 수 있고, 항목마다 복사하거나 파일 위치를 열 수 있습니다. 기록 전에 실행 중인 IDE를 자동으로 닫습니다
- **네트워크 진단** 로컬 또는 프록시의 출구 IP와 주요 사이트의 연결 상태 및 지연 시간을 확인합니다. 클라우드 연결은 설정에서 따로 테스트할 수 있습니다.
- **Kiro UA 헤더 버전**: UA에 보고되는 Kiro IDE와 AWS SDK 버전을 공식 실제 조합에 따라 전환하며, 계단식 선택으로 둘이 항상 짝을 이룹니다(대조표는 `scripts/kiro-sdk-versions.sh`가 공식 설치 파일을 하나씩 분석해 생성). 변경과 기본값 복원 모두 한 번 더 확인해야 하며, 리버스 프록시, 상태 확인, 사용량, 토큰 갱신, 게이트웨이에 똑같이 적용됩니다
- **외부 연결 도메인 통계**: 이 앱이 외부로 접속한 모든 도메인을 전체 호스트 이름 기준으로 중복 없이 기록하며, 도메인별 아웃바운드 상세를 보고 Excel로 내보낼 수 있습니다
- 도구 상태, 대상 설정 경로, 호환되지 않는 이유를 모두 페이지 안에서 시각적으로 보여 줍니다

### 🧾 로그

- 메인 프로세스와 렌더러 프로세스 로그를 하나의 타임라인으로 모으며, 키워드, 시간, 분류, 수준으로 필터링할 수 있습니다
- 메모리 링 버퍼에 최근 5만 건을 보관하고, 디스크에 분할 저장하며 자동으로 정리합니다. 가상 스크롤로 수만 행도 처리합니다
- 최신 로그 따라가기, 필터 결과 내보내기, 로그 폴더 열기, 원클릭 비우기를 지원합니다. 위로 올려 기록을 보는 동안에는 새 로그가 들어와도 맨 아래로 끌려가지 않습니다

### ⚙️ 개인 설정

- **표시 언어**: 简体中文, English, 繁體中文, 日本語, 한국어, Tiếng Việt 중에서 고르거나 "시스템 설정 따르기"를 선택할 수 있으며, 바꾸면 즉시 적용됩니다(트레이와 macOS 메뉴 막대도 함께 전환). 새로 설치하면 기본적으로 시스템 설정을 따르고, 이전 버전에서 업그레이드하면 중국어 간체를 유지합니다
- 테마(자동 / 라이트 / 다크), 테마 색상(프리셋 7가지, 기본값 보라색), 레이아웃(사이드바 / 상단 바, 상단 바는 내비게이션을 창 상단으로 옮김), 컨트롤 크기(기본 크기 / 큰 크기, 두 목록 페이지의 도구 모음 줄도 함께 바뀜), 크레딧 소수 자릿수, 삭제 전 확인
- **개인정보 가리기**: 이메일, 닉네임, API Key, User ID, 메모, 그룹 태그를 클릭 한 번으로 가려, 스크린샷이나 화면 녹화 전에 유용합니다.
  목록 도구 모음의 "개인정보 가리기" 옆 설정 아이콘에서 계정과 API Key별로 가릴 항목을 자유롭게 선택할 수 있습니다(이메일과 API Key도 해제 가능).
  이메일 마스크 문자열은 md5 접두사로 만들어 같은 계정은 항상 같은 결과가 나오므로, 가린 상태에서도 같은 계정인지 서로 비교할 수 있습니다
- **내장 브라우저**에서 자주 쓰는 지역 50개를 검색해 고르거나 사용자 지정 BCP 47 태그를 입력할 수 있습니다.
  브라우저는 기본적으로 시스템 시간대를 사용합니다. 도시를 검색하거나 IANA 시간대 이름을 입력할 수도 있습니다. 지역 또는 시간대 설정을 저장한 후 열려 있는 페이지를 새로 고치세요.
  앱 안의 웹 페이지에만 영향을 주며, 표시 언어나 계정이 속한 AWS 리전은 바뀌지 않습니다
- Token / 사용량 자동 갱신 간격, IDE 사전 갱신, 일괄 및 가져오기 동시 실행 수, 갱신 빈도 제한을 설정할 수 있고, 계정 / API Key 갱신 작업 관리로 바로 이동할 수 있습니다
- 계정의 "소진 시 건너뛰기"는 "토큰"(기본 꺼짐)과 "크레딧 잔량"(기본 켜짐) 두 스위치로 나뉘며, API Key의 "소진 시 건너뛰기"는 기본으로 켜져 있습니다.
  크레딧을 모두 쓴 항목은 해당 갱신을 건너뛰고, 한도 초기화 시간이 되면 자동으로 재개합니다
- **데이터 관리**: 계정, Kiro API Key, 계정과 API Key의 사용량 기록, 리버스 프록시 API Key를 평문 `.json`(내보낸 시간과 버전 포함)으로 내보내며, 가져올 때는 파일에 들어 있는 부분만 교체합니다.
  "초기화"는 모든 데이터를 지우고 바뀐 외부 설정을 되돌려 처음 설치한 상태로 만듭니다. 예약 백업은 기본으로 켜져 있어 30분마다 조용히 백업하고 최신 3개를 보관하며, 주기와 보관 개수는 바꿀 수 있습니다
- 계정 갱신은 REST / CBOR 사용량 API를 전환할 수 있습니다. API Key 갱신은 관리 API(기본) / REST / CBOR를 전환할 수 있으며, REST나 CBOR가 거부되면 자동으로 관리 API로 돌아갑니다
- **네트워크 프록시**: http / https / socks5 / socks5h를 지원하고 사용자 이름과 비밀번호를 넣을 수 있으며, 저장하면 바로 적용됩니다. 카드 안에서 어떤 요청이 프록시를 거치고 어떤 요청이 직접 연결되는지 설명합니다
- **클라우드를 통한 사용 가능한 모델 조회 및 테스트 대화**은 기본적으로 켜져 있으며 첫 번째 공식 주소를 사용합니다. 두 가지 전송 형태가 있습니다. [중계](../../cloud-services/relay/README.md)와 [직접 연결](../../cloud-services/direct/README.md)이 있으며, 둘 다 암호화 전송입니다. 중계는 이중 TLS를, 직접 연결은 서버 공개 키로 협상한 AES-256-GCM 세션 키를 사용하며, 모두 HTTPS를 거칩니다. 공식 주소에는 중계와 직접 연결이 모두 있으며, 주소 목록에 각 주소의 모드가 표시됩니다.
- 온라인 로그인, 추가 및 가져오기 시 자격 증명 확인, 토큰 갱신과 사용량 조회는 로컬 네트워크를 이용합니다. 클라우드는 모델 조회 및 앱 내 상태 확인용 채팅에만 사용됩니다. 직접 배포하는 방법은 [클라우드 전달 안내](../../cloud-services/README.md)를 참고하세요.
- 추가하거나 가져온 계정과 API Key의 인증이 완료되면 사용 가능한 모델을 조회합니다. 클라우드를 켜면 첫 자동 조회에서도 공식 주소에 연결할 수 없을 때 다른 공식 주소로 재시도합니다. 이때 중계에서 직접 연결로 전환될 수 있습니다. 사용자 지정 주소를 선택하면 해당 주소만 사용합니다. 카드의 모델 수를 클릭하면 목록을 확인하거나 새로 고칠 수 있습니다. 기존 항목에는 개별 또는 일괄 조회에 성공한 후 모델 수가 표시됩니다.
- **로컬 프록시 → 매개변수 → 모델 새로 고침**은 클라우드 설정을 따릅니다. 로컬 프록시나 API Key 게이트웨이를 사용하는 에이전트, 데스크톱 앱 및 Kiro IDE의 채팅은 항상 로컬 네트워크로 전송됩니다. 재시도하거나 계정을 전환할 때도 클라우드를 거치지 않습니다.
- 사용자 지정 주소를 추가하면 해당 주소의 `/v1/mode`를 조회해 중계인지 직접 연결인지 판별하고 전송 방식을 선택합니다. 주소를 변경하면 다시 동의해야 합니다.
- 게이트웨이 포트, 그리고 데이터 / 백업 / 로그 폴더 바로 열기

### 🖥️ 데스크톱 사용 경험

- 트레이 아이콘을 클릭하면 IDE, CLI, Crew에 로그인한 계정과 API Key 게이트웨이에서 사용 중인 키의 앞부분과 뒷부분(예시 `ksk_ab12…9xyz`)이 표시됩니다. 각 행을 선택하면 계정 또는 키의 상세 정보가 열립니다
- 트레이 패널은 계정과 API Key의 총 한도, 사용량, 잔여 한도, 사용률을 구분해 표시합니다. 바로 가기 6개를 제공하며 앱의 테마, 언어, 이메일 및 API Key 마스킹 설정을 따릅니다
- 오른쪽 클릭 메뉴에서 새로 고침, 계정 전환, 이메일 복사, 앱 종료를 할 수 있습니다. 창을 닫을 때 트레이로 최소화, 앱 종료, 매번 묻기 중에서 선택할 수 있습니다
- 현지화된 macOS 메뉴 막대, 사용자 지정 프로토콜 `kiro-manager-lite://` / `kml://`, 단일 인스턴스 실행
- 관리 페이지의 상세, 차트, 각종 모달 창은 사용자 동작에 맞춰 실시간으로 마운트되고, 페이지를 전환할 때 종료 애니메이션을 기다리지 않아 데이터가 많을 때 빈 화면이 덜 보입니다
- 앱 내 업데이트: 새 버전이 나오면 앱 안에서 현재 플랫폼용 설치 파일을 내려받으며, 진행률을 보여 주고 언제든 취소할 수 있습니다. 다운로드가 끝나면 SHA-256을 검증합니다(GitHub 값과 로컬 값을 나란히 표시). "설치 후 다시 시작"을 누르면 앱이 먼저 정상 종료되고, 설치 도우미가 시스템 설치 프로그램(macOS pkg)이나 설치 마법사(Windows)를 열거나 AppImage를 교체합니다(Linux)
- 정보 페이지에서 수동으로 업데이트를 확인하면 바로 로딩 상태가 표시됩니다. GitHub API가 실패하면 자동으로 다시 시도하고 Releases 페이지로 대체하며, 실패한 뒤에는 다시 시도하거나 직접 업데이트할 수 있습니다

---

## 📥 다운로드

<p align="center">
  <a href="https://github.com/lucks-cloud/kiro-manager-lite/releases/latest">
    <img src="https://img.shields.io/badge/⬇%20최신%20버전%20다운로드-v1.0.60-6c5ce7?style=for-the-badge" alt="최신 버전 다운로드">
  </a>
  <a href="https://github.com/lucks-cloud/kiro-manager-lite/releases">
    <img src="https://img.shields.io/badge/전체%20버전-Releases-24292f?style=for-the-badge&logo=github" alt="전체 버전">
  </a>
</p>

**최신 버전: v1.0.60** (2027-01-01) · 변경 사항은 [CHANGELOG.md](../../CHANGELOG.md) (중국어)를 참고하세요

### 설치 파일 선택

<!-- 릴리스할 때 package.json의 version과 함께 수정: 버전 번호는 이 섹션의 배지, 최신 버전 줄, 아래 표의 모든 직접 링크에 나옵니다 -->

| 플랫폼 | 파일 | 대상 기기 | 빠른 다운로드 |
| --- | --- | --- | --- |
| macOS (Apple Silicon) | `*-mac-arm64.pkg`(권장) 또는 `*-mac-arm64.dmg` | Apple M 시리즈 칩 | [.pkg 설치 파일(권장)](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-arm64.pkg) · [.dmg 이미지](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-arm64.dmg) |
| macOS (Intel) | `*-mac-x64.pkg`(권장) 또는 `*-mac-x64.dmg` | Intel 칩 | [.pkg 설치 파일(권장)](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-x64.pkg) · [.dmg 이미지](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-x64.dmg) |
| Windows | `*-win-x64-setup.exe` | 64비트 Windows | [.exe 설치 파일](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-win-x64-setup.exe) |
| Linux | `*-linux-x86_64.AppImage` | 64비트 x86 Linux | [.AppImage](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-linux-x86_64.AppImage) |

Mac의 칩 종류를 모르겠다면 **Apple 메뉴 → 이 Mac에 관하여**에서 "칩" 항목을 확인하세요.

macOS에서는 `.pkg`를 권장합니다. 더블 클릭해 안내에 따라 설치하면, 설치 후 앱을 열 때 "손상되었다"는 경고가 나오지 않습니다.

`.zip`, `.blockmap`, `latest*.yml`은 자동 업데이트용이므로 수동 설치할 때는 내려받을 필요가 없습니다.

### 시스템 요구 사항

| 플랫폼 | 최소 버전 | 아키텍처 |
| --- | --- | --- |
| macOS | 13 Ventura | arm64 / x64 |
| Windows | Windows 10 | x64만 |
| Linux | 주요 배포판(Ubuntu / Debian / Fedora 등 아직 지원 중인 버전) | x64만 |

버전 기준은 Electron 45(Chromium 156)의 [플랫폼 지원 범위](https://github.com/electron/electron#platform-support)를 따릅니다.
**v1.0.38부터 macOS 최소 버전이 11 Big Sur에서 13 Ventura로 올라갔습니다**(Chromium이 macOS 12 이하 지원을 중단함).
macOS 11 / 12 사용자는 [v1.0.37](https://github.com/lucks-cloud/kiro-manager-lite/releases/tag/v1.0.37)을 계속 사용하세요.
Windows와 Linux용 arm64 패키지는 아직 제공하지 않습니다. 네이티브 의존성 `cbor-extract`에 해당 사전 빌드 바이너리가 없어서,
CI에서 크로스 컴파일하면 반드시 실패하기 때문입니다. 설치 후 약 300–400 MB를 차지합니다.

### 설치 요점

- **Windows**: `.exe`를 더블 클릭해 설치합니다. 설치 파일에 코드 서명이 없어 SmartScreen이 "Windows의 PC 보호"를 표시할 수 있습니다.
  파일이 공식 Releases에서 받은 것인지 확인한 뒤 "추가 정보 → 실행"을 선택하면 됩니다. **이 때문에 SmartScreen이나 백신 프로그램을 끄지 마세요**.
- **macOS**: `.pkg`를 더블 클릭해 안내에 따라 설치하는 것을 권장합니다. 처음 더블 클릭할 때 차단되면 "시스템 설정 → 개인정보 보호 및 보안"에서 "그래도 열기"를 클릭하세요.
  `.dmg`를 쓰는 경우 "응용 프로그램"으로 끌어다 놓습니다. 공증을 받지 않아 처음 열 때 "손상되었다"거나 "확인되지 않은 개발자"라는 경고가 나올 수 있으며,
  DMG에 들어 있는 "安装指南.txt"(설치 안내서)에 해결 방법이 나와 있습니다.
- **Linux**: AppImage는 설치가 필요 없으며 `chmod +x` 후 바로 실행합니다. FUSE가 없으면 `--appimage-extract-and-run`을 사용하세요.
- **업그레이드**: 먼저 앱을 완전히 종료한 뒤(트레이 / 메뉴 막대 백그라운드 프로세스 포함), 새 패키지로 덮어 설치합니다. 사용자 데이터는 영향을 받지 않습니다.
  앱의 "정보" 페이지에서도 업데이트를 확인할 수 있습니다.

시스템 차단, 잘못된 아키텍처 선택, 업그레이드나 제거 문제의 전체 해결 방법은 **[설치 안내 및 자주 묻는 질문](../../INSTALL.md)** (중국어)을 참고하세요.

---

## 📸 스크린샷

### 홈

![홈](screenshots/home.png)

### 계정 관리

![계정 관리](screenshots/account.png)

### 계정 추가

![계정 추가](screenshots/account-add.png)

### 온라인 로그인

![온라인 로그인](screenshots/account-add-online-login.png)

### 계정 전환

![계정 전환](screenshots/account-change.png)

### 계정 API Key 관리

![계정 API Key 관리](screenshots/account-apikey-manager.png)

### 계정 상태 확인

![계정 상태 확인](screenshots/account-online-test.png)

### API Key 관리

![API Key 관리](screenshots/apikey.png)

### API Key 게이트웨이

![API Key 게이트웨이](screenshots/apikey-gateway.png)

### 로컬 프록시

![로컬 프록시](screenshots/proxy.png)

각 클라이언트를 원클릭으로 연결한 뒤의 실측 스크린샷은 [원클릭 연결 실측](proxy-clients.md)에서 볼 수 있습니다.

### API 프록시

![API 프록시](screenshots/relay.png)

### 도구

![도구](screenshots/tool.png)

### 로그

![로그](screenshots/system-log.png)

### 설정

![설정](screenshots/setting.png)

### 정보

![정보](screenshots/about.png)

---

## 🛠️ 기술 스택

| 계층 | 선택 |
| --- | --- |
| 프런트엔드 프레임워크 | React 19.3.1 + TypeScript 6.0.3 |
| 데스크톱 프레임워크 | Electron 45.8.3 |
| 상태 관리 | MobX 7.1.11 + mobx-react-lite 5.1.4 |
| 라우팅 | React Router 8.5.5 |
| UI 컴포넌트 | Ant Design for React 6.7.5 |
| 빌드 도구 | Vite 8.4.6 + electron-vite 6.0.0 |
| 네트워크 계층 | undici(통합 fetch + 프록시) |
| 영속화 | electron-store(암호화 저장 + 예약 JSON 백업) |
| 직렬화 | cbor-x(Kiro 웹 포털의 CBOR API) |

---

## 🚀 개발

소스 코드로 개발하고 빌드하려면 Node.js 22.22.0 이상이 필요합니다.

```bash
# 의존성 설치
npm install

# 개발 환경 시작
npm run dev

# 타입 검사(각 언어 문자열의 key가 모두 있는지도 확인)
npm run typecheck

# 코드에 하드코딩된 중국어가 남아 있는지 검사(다국어)
npm run i18n:check

# 타입 검사 + 빌드 결과물 생성
npm run build

# 설치 파일 빌드(win / linux도 같은 방식)
npm run build:mac
```

[React 렌더러 개발 및 회귀 테스트 (중국어 간체)](../renderer.md)

---

## 📂 디렉터리 구조

```
.
├── .github/workflows/
│   └── release.yml          v* 태그를 푸시하면 세 플랫폼을 빌드하고, "빠른 다운로드" 직접 링크가 들어간 릴리스 노트를 생성
├── build/                   패키징 리소스
│   ├── background*.png      DMG 창 배경(1x / Retina)
│   ├── entitlements.mac*.plist  macOS 권한 선언
│   ├── icon.png             앱 아이콘 원본 이미지
│   ├── pkg-scripts/preinstall   pkg 설치 전에 실행 중인 앱을 정상 종료
│   ├── pkg-scripts/postinstall  pkg 설치 후 격리 속성을 지워 "손상되었다"는 경고를 방지
│   └── 安装指南.txt          macOS DMG에 들어가는 설치 안내서
├── docs/
│   ├── i18n.md              다국어: 작성 규칙, 용어집, 새 언어 추가 절차
│   ├── renderer.md          React 렌더러 개발 및 회귀 테스트 (중국어 간체)
│   ├── image/               모든 언어가 함께 쓰는 로고와 커뮤니티 그룹 QR 코드
│   ├── zh-CN/               중국어 간체 proxy-clients.md(원클릭 연결 실측)와 screenshots/(화면 스크린샷, proxy/는 프록시 클라이언트 스크린샷)
│   └── en/ zh-TW/ ja/ ko/ vi/  다른 언어: 각자의 README.md, proxy-clients.md, screenshots/. 구성은 zh-CN과 같음
├── resources/
│   ├── icons/               macOS / Windows 앱 아이콘
│   └── tray/                트레이 메뉴 아이콘
├── scripts/
│   ├── build-mac.mjs        macOS 패키징: 두 아키텍처의 dmg + zip을 먼저 만든 뒤 아키텍처별로 pkg를 차례로 생성
│   ├── clean.mjs            패키징 전에 dist와 out 정리
│   ├── dev-register-kiro-scheme.sh  개발 모드에서 Electron.app에 kiro:// 프로토콜 선언
│   ├── dmg-background.swift DMG 창 배경 이미지 생성
│   ├── i18n-check.mjs       코드에 아직 하드코딩된 중국어 찾기(npm run i18n:check)
│   ├── pad-mac-icon.py      꽉 찬 아이콘을 축소해 가운데 배치, macOS 아이콘 여백 규격에 맞춤
│   └── kiro-sdk-versions.sh 공식 Kiro dmg를 내려받아 IDE ↔ AWS SDK 버전 대조표 추출
├── src/                     소스 코드, 아래 참조
├── electron-builder.yml     패키징 설정(산출물 이름: kiro-account-lite-<버전>-<플랫폼>-<아키텍처>)
├── electron.vite.config.ts  메인 프로세스 / preload / 렌더러 프로세스 세 가지 빌드 설정
├── tsconfig*.json           node용과 web용 두 가지 타입 검사 설정
├── CHANGELOG.md             변경 로그
├── INSTALL.md               설치 안내 및 자주 묻는 질문
└── README.md                프로젝트 설명(중국어 간체). 다른 언어는 docs/<언어>/README.md
```

```
src/
  shared/                메인 프로세스와 렌더러 프로세스가 공유하는 단일 기준 소스
    types.ts             공유 타입과 기본 설정
    errors.ts            오류 정규화와 "확정적 실패 여부" 판정
    refreshPolicy.ts     갱신 건너뛰기 정책과 "가장 오래 확인하지 않은 항목 우선" 대기열(수동 / 자동 공용)
    retryPolicy.ts       게이트웨이 재시도의 상태 코드 기준
    regions.ts           AWS 리전 목록과 그룹
    portalLocale.ts      내장 브라우저 지역: 프리셋, 정규화, Accept-Language
    subscription.ts      구독 요금제 정규화
    modelSchema.ts       모델 schema에서 추론 단계를 파싱하고 요청 필드 구성
    proxyModels.ts       리버스 프록시의 모델 이름 매핑과 대체 모델 표
    itemGroups.ts        계정과 API Key가 함께 쓰는 다중 그룹, 휴지통 필드 읽기/쓰기
    backupSchedule.ts    예약 백업의 주기 정의와 다음 실행 시간
    kiroVersion.ts       Kiro UA 헤더 버전: 기본값, IDE ↔ SDK 대조표, 버전 번호 정규화
    privacyFields.ts     개인정보 가리기의 선택 가능 필드와 기본 범위
    i18n/                다국어 핵심: 언어 목록, 언어 결정, 번역 함수(메인 프로세스와 렌더러 프로세스 공용)
    locales/             shared 모듈의 6개 언어 문자열
    data/
      kiro-sdk-versions.json  scripts/kiro-sdk-versions.sh가 생성한 버전 대조표
  main/
    index.ts             앱 수명 주기와 창
    ipc.ts               IPC 등록과 런타임 설정 전달
    appMenu.ts           현지화된 macOS 메뉴 막대
    appProtocol.ts       사용자 지정 프로토콜 등록과 실행
    appearance.ts        테마를 Chromium에 동기화
    i18n.ts              메인 프로세스 번역 함수. 언어는 설정을 따르며, 전환 후 트레이와 메뉴 막대에 재구성을 알림
    locales/             메인 프로세스의 6개 언어 문자열(메뉴, 트레이, 대화상자, 오류 메시지)
    ── 계정
    accountService.ts    검증 / 갱신 / 상태 확인 / 계정 전환
    onlineLogin.ts       온라인 로그인: 기기 코드, 소셜 로그인, Enterprise SSO
    proactiveRenewal.ts  Token 사전 갱신 스케줄링
    ── Kiro API와 IDE 본체
    kiroApi.ts           Token 갱신, 사용자 정보, 사용량과 크레딧
    kiroApiKey.ts        계정 단위 API Key 발급 요청과 목록(컨트롤 플레인)
    kiroSubscription.ts  구독: 가입 가능한 요금제와 Stripe 청구 / 결제 링크(포털 CSRF 이중 제출)
    kiroAuth.ts          IDE 자격 증명 파일 읽기/쓰기와 profileArn 결정
    kiroCliAuth.ts       Kiro CLI 자격 증명 저장소 기록, whoami 확인, 로그아웃
    kiroCrewAuth.ts      Crew 실행 환경 검증, 로그인, 계정 전환 및 로그아웃
    kiroCrewBridge.py    Crew 내장 로그인 기능을 사용한 계정 동기화 및 검증
    kiroCliEnv.ts        API Key를 Kiro CLI가 인식하는 KIRO_API_KEY 환경 변수로 기록
    kiroToolsInstall.ts  로그인 대상에 따라 Kiro CLI 및 Kiro Crew 데스크톱 앱 설치 여부 확인
    kiroChat.ts          상태 확인: 모델 목록과 스트리밍 대화
    kiroEndpoints.ts     엔드포인트, 리전 매핑, 클라이언트 UA의 단일 정의(버전 번호는 설정에서 가져오며, 서버는 버전 번호로 접근을 허용)
    kiroMachineId.ts     머신 ID 읽기, 초기화, 백업, 복원
    kiroSettings.ts      IDE settings.json 읽기/쓰기와 엔드포인트 인수
    kiroPermissions.ts   AI 작업 자동 승인: 두 가지 메커니즘의 읽기/쓰기와 복원
    kiroCapability.ts    현재 IDE 버전이 사용자 지정 게이트웨이 엔드포인트를 지원하는지 판정
    kiroProcess.ts       IDE 프로세스 감지, 열기, 닫기, 재시작
    kiroProfile.ts       계정 전환 후 kiroAgent의 profile.json을 다시 써서 IDE가 상태 표시줄 사용량을 바로 새로 고치게 함
    kiroPortal.ts        내장 브라우저의 비공개 창, 도구 모음, 탐색, 지역 및 시간대
    ── API Key 게이트웨이
    keyService.ts        Key 관리와 게이트웨이 오케스트레이션
    keyGateway.ts        로컬 KRS / CPS 전달
    gatewayStats.ts      요청 수, 성공률, RPM, 크레딧 통계
    gatewayHistory.ts    분 단위로 집계한 호출 기록 저장
    eventStream.ts       AWS event-stream 프레임 파싱
    localPorts.ts        포트 사용 감지와 해제
    ── 로컬 프록시
    proxyServer.ts       HTTP 서버, 라우팅, 인증, 로그, 통계
    proxyConvert.ts      OpenAI / Anthropic / Gemini와 Kiro 사이의 요청·응답 변환
    proxyUpstream.ts     계정 선택 전략, 재시도 시 계정 전환, 업스트림 이벤트 스트림 파싱
    proxyClients.ts      클라이언트별 원클릭 기록, 감지, 재시작, 정밀 복원
    proxyClientInstall.ts  클라이언트별 설치 위치 찾기(macOS / Windows 따로 처리)
    proxyKeys.ts         리버스 프록시 API Key와 Key별 사용량
    proxyLogStore.ts     요청 로그와 통계 저장
    proxyUsageStore.ts   계정별, 리버스 프록시 Key별 사용량 통계(별도 작은 파일, 병합 저장)
    kiroWebSearch.ts     Kiro MCP 웹 검색
    searchMemory.ts      대신 실행한 웹 검색 결과를 요청 간에 유지
    ── 인프라
    net.ts               통합 fetch와 프록시
    networkCheck.ts      출구 IP 조회와 웹사이트 연결 테스트
    outboundLog.ts       외부 연결 도메인 통계
    store.ts             암호화 저장과 설정 읽기/쓰기(이전 기본값 마이그레이션 포함)
    dataBackup.ts        데이터 내보내기 / 가져오기(평문 JSON)와 초기화
    backupScheduler.ts   예약 백업: 주기에 따라 조용히 내보내고 최신 몇 개만 보관
    usageHistory.ts      크레딧 기록(디바운스 저장)
    refreshTaskLog.ts    계정 / API Key 갱신 작업 로그(별도 파일, 디바운스 저장)
    logger.ts            메모리 링 버퍼, 분할 저장, console 인수
    tray.ts              시스템 트레이
    updater.ts           버전 확인, 현재 플랫폼 설치 파일의 크기와 SHA-256도 함께 가져옴
    updateInstaller.ts   앱 내 업데이트: 다운로드, 검증, 설치 도우미 실행 후 정상 종료
    browser.ts           시스템 브라우저 열기
    childEnv.ts          다른 앱을 실행할 때 이 앱 자체의 환경 변수 제거
    xlsxWriter.ts        Excel 내보내기
    utils.ts             메인 프로세스 공용 유틸리티
  preload/               contextBridge로 노출하는 API 허용 목록
    index.ts             메인 창용
    index.d.ts           렌더러 프로세스에서 보이는 window.api 타입
    portalBar.ts         내장 브라우저 도구 모음용, 메인 창과 완전히 격리
  renderer/src/
    App.tsx / main.tsx   루트 컴포넌트와 시작 진입점(계정과 API Key 로드, 자동 갱신 시작)
    router/              React Router
    i18n/                렌더러 번역 함수 t()와 문장 안에 컴포넌트를 넣는 <I18nT>
    locales/             화면의 6개 언어 문자열. 중국어 간체는 메인 번들과 함께 로드되고, 다른 언어는 필요할 때 로드
    state/               관찰 가능한 상태와 React 훅
    stores/              MobX (accounts / keys / proxy / relay / settings / update / refreshLog)
    utils/rateGate.ts    일괄 갱신의 빈도 제한(N개 갱신할 때마다 M초 대기)
    views/               Home / Accounts / Keys / Proxy / Relay / Tools / Logs / Settings / About
    components/
      layout/            사이드바, 상단 내비게이션, 제목 표시줄
      home/              홈의 "현재 사용 중" 카드와 한도 통계 카드
      accounts/          계정 카드, 상세 패널, 추가 / 가져오기 / 내보내기, 상태 확인, 구독, 일괄 작업, 갱신 작업 관리와 결과 창
      keys/              API Key 카드, 상세 패널, 가져오기 / 내보내기, 상태 확인, 게이트웨이 기록, CLI 환경 변수
      proxy/             리버스 프록시의 클라이언트 아이콘, 엔드포인트 목록, 리버스 프록시 Key 관리
      tools/             도구 카드: 머신 ID, Kiro UA 헤더 버전, 외부 연결 도메인, 네트워크 진단
      common/            두 목록 페이지 공용: 필터, 그룹, 정렬, 일괄 조회, 개인정보 가리기, 모델 계단식 선택, 가상 목록 등
    hooks/               목록 다중 선택, 우클릭 메뉴, 스트리밍 상태 확인, 최근 사용량, 차트 크기
    utils/               서식, 마스킹, 가져오기 / 내보내기, Key 파생 값, 계단식 선택 위치 계산, 차트, 트레이 브리지 등
    assets/              전역 스타일과 이미지
```

---

## 🔒 보안 안내

- 계정 인증 정보와 API 키는 이 기기에 암호화하여 저장합니다. 중계 모드에서는 HTTPS로 중계 서버에 연결한 뒤 터널 안에서 Kiro 또는 AWS와 직접 TLS를 설정하고 상위 인증서를 검증하며, 중계 서버는 암호화된 데이터를 그대로 전달합니다. 직접 연결 모드에서는 서버 공개 키로 일회성 AES-256-GCM 세션 키를 협상하고, 요청과 응답을 이 채널 안에서 암호화해 전송합니다.
- 렌더러 프로세스는 contextIsolation을 켜고 nodeIntegration을 끄며, 모든 시스템 호출은 preload 허용 목록을 거칩니다
- 내보낸 내용에는 바로 로그인할 수 있는 자격 증명이 들어 있으므로 공개된 곳에 두지 마세요. 내보낼 때 "자격 증명 포함"을 끌 수 있습니다
- Google / GitHub 온라인 로그인 중에는 `kiro://` 프로토콜을 이 앱에 임시로 등록하며(Kiro 인증 서비스는 이 고정 콜백 주소만 받음), 로그인이 끝나거나 앱이 종료되면 바로 해제하므로 Kiro IDE의 프로토콜을 오래 차지하지 않습니다
- Enterprise SSO 콜백 서버는 `127.0.0.1`의 임의 포트에서만 수신하고 인증이 끝나면 바로 닫히며, state와 PKCE를 처음부터 끝까지 검증합니다
- "공식 사이트로 이동"은 유지되지 않는 메모리 세션 파티션을 사용해 종료하면 지워집니다. 열 때마다 먼저 cookie를 비우므로 계정이 섞이지 않고, 사용자 브라우저의 로그인 상태에도 기록하지 않습니다
- 로컬 게이트웨이를 켜면 Kiro IDE의 엔드포인트 설정을 고쳐 쓰는데, 고치기 전에 백업하고 끌 때 복원합니다. "AI 작업 자동 승인"도 원래 값을 백업해 그대로 복원할 수 있습니다
- 로컬 프록시는 기본적으로 `127.0.0.1`에서만 수신하고 API Key 검증을 강제합니다. LAN에 개방하면서 검증을 끄면 눈에 띄게 경고하는데, 같은 네트워크의 모든 기기가 사용자의 한도를 쓸 수 있게 되기 때문입니다
- 원클릭 클라이언트 연결은 상대 앱의 설정 파일을 고쳐 쓰므로, 기록 전에 전체 백업하고 복원할 때는 이 앱이 기록한 부분만 걷어 냅니다
- 머신 ID를 초기화하기 전에 원래 값을 자동으로 백업하므로 언제든 복원할 수 있습니다

---

## 🔖 변경 로그

버전별 변경 내역은 [CHANGELOG.md](../../CHANGELOG.md) (중국어)를 참고하세요. 현재 버전은 v1.0.60이며, 마지막 업데이트는 2027-01-01입니다.

---

## 💬 커뮤니티

<p align="center">
  <img src="../image/qq-group.png" width="260" alt="QQ 커뮤니티 그룹">
</p>

---

## 🙏 감사의 말과 라이선스

이 프로젝트는 AGPL-3.0 라이선스로 공개된 오픈 소스입니다. 먼저 길을 열어 준 다음 오픈 소스 프로젝트에 감사드립니다. 이 프로젝트는 이들을 바탕으로 배우고, 참고하고, 다시 구현했습니다:

- [Kiro-account-manager](https://github.com/chaogei/Kiro-account-manager): Kiro 다중 계정 관리자. 이 프로젝트 계정 관리 API 구현의 출처(AGPL-3.0)
- [Kiro-Go](https://github.com/Quorinex/Kiro-Go): Kiro 계정을 OpenAI / Anthropic 호환 API로 바꿔 주는 Go 서비스
- [kiro.rs](https://github.com/hank9999/kiro.rs): Rust로 작성한 Anthropic Claude API 호환 프록시. 요청을 Kiro API로 변환
- [new-api](https://github.com/QuantumNous/new-api): 모델, 앱, Agent를 연결하는 AI 게이트웨이
- [sub2api](https://github.com/touwaeriol/sub2api): AI API 게이트웨이 플랫폼. 구독 할당량 배분 관리

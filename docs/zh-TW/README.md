<p align="center">
  <img src="../image/logo.png" width="128" height="128" alt="Kiro Manager Lite Logo">
</p>

<h1 align="center">Kiro Manager Lite</h1>

<p align="center">
  <strong>Kiro 多帳號與 API Key 管理器輕量版</strong>
</p>

<p align="center">
  Kiro Manager Lite 可集中管理多個 Kiro 帳號與 API Key。你可以在 Kiro IDE、CLI 和 Crew 中快速切換帳號，查看點數用量與模型呼叫紀錄。<br>
  桌面應用程式以 Electron 建置，介面採用 React、TypeScript 和 Ant Design 開發，支援 Windows、macOS 與 Linux。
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
  <strong>繁體中文</strong> ·
  <a href="../ja/README.md">日本語</a> ·
  <a href="../ko/README.md">한국어</a> ·
  <a href="../vi/README.md">Tiếng Việt</a>
</p>

## ✨ 功能特色

### 🏠 首頁

- 依時段問候，憑證總數、帳號數、API Key 數與正常 / 異常數一目了然（正常與異常把帳號和 API Key 合併統計）
- 帳號額度統計與 API Key 額度統計左右並排：總額度、已使用、可用額度、使用率與整體進度；降級導致的「已用超過額度」單獨提示，可用額度按 0 計算
- 「目前使用」分別顯示 Kiro IDE、Kiro CLI、Kiro Crew 和 Kiro API Key 閘道的四張卡片，會隨視窗寬度自動換行。點選卡片查看詳細資料，點選「重新偵測」更新登入與閘道狀態。

### 🔐 多帳號管理

**新增與清單**

- 五種新增方式：Google / GitHub 社群登入、AWS Builder ID 裝置碼、Enterprise IAM Identity Center SSO、OIDC 憑證、讀取本機已登入的 Kiro 憑證
- 搜尋、依狀態 / 模型數量 / 訂閱 / 登入方式 / 點數占比 / 總點數 / 剩餘點數 / 匯入時間範圍（精確到時分秒）篩選、排序、多選與批次操作；上千個帳號用虛擬清單保持流暢
- 自訂群組：新增 / 重新命名 / 刪除、長按拖曳排序，依群組（含「未分組」）多選篩選，可批次把選取的帳號移入或移出群組，卡片上直接顯示群組標籤
- 卡片顯示電子郵件、暱稱、備註、訂閱等級、點數占比與 Token 剩餘時間；備註可以自己填，用來標記用途或來源
- 三種顯示形式可切換並記住選擇：卡片、卡片緊湊（收合額度明細）、清單（一排一個的橫向長條，一個畫面就能看幾十個）
- 詳細資料抽屜展開訂閱等級、點數構成、超額費率、Token 有效期與完整憑證，支援一鍵複製

**切換帳號與保活**

- 一鍵將所選帳號的憑證寫入 Kiro IDE。
- 透過帳號卡片和詳細資料抽屜的快速登入選單，可分別登入或登出 Kiro IDE、Kiro CLI 和 Kiro Crew。「全部登入」會依序將所選帳號登入三端。
- 登入 Kiro IDE 或 Kiro Crew 後，按一下「重新啟動」即可重新啟動該應用程式。「關閉」只會關閉對話框。「全部登入」成功後，可在「重新啟動」選單中選擇 IDE 或 Crew。
- 支援獨立登入的 Crew 桌面版無須先登入 CLI。選擇「登入 Kiro Crew」或「全部登入」會直接切換 Crew 帳號，也會影響背景工作。切換後請建立新對話。只支援共用 CLI 登入的版本會標示共用關係，登出 CLI 也會影響這類 Crew 工作階段。
- 切換帳號前會逐一實測 `profileArn` 候選值再寫入磁碟 —— 寫錯這個欄位是 IDE 報「Invalid token」的主因
- 批次重新整理 Token / 用量與點數，支援定時自動重新整理；「主動續期」會在 IDE 目前帳號的 Token 剩約 15 分鐘時搶先續期並寫入磁碟，避免 IDE 自己重新整理時發生衝突而被登出
- 以真實的串流對話做健康檢查：即時查看輸出、隨時中止。只有 runtime 端的真實對話才能揭露被停權的帳號；回應區可「檢視完整回應」，列出傳給官方的每次請求與原始回傳（成功、失敗、中止都能看）
- 健康檢查的模型改為可搜尋的階層式選單，第二層是該模型自己的推理檔位（Claude 系列 low / medium / high / xhigh / max，GPT 系列另有 none，沒有這一層的模型不顯示第二層）；只選主模型時自動補上它的預設檔位

**帳號 API Key**

- 卡片上的鑰匙圖示直接用該帳號的憑證向 Kiro 控制平面申請 Key，並列出它已建立的全部 Key（名稱、前綴、建立時間）
- 上游只在建立時回傳一次完整明文，因此產生後會單獨跳出視窗顯示，可複製或一鍵加入 API Key 管理；關閉後清單裡只剩前綴
- 批次產生：勾選多個帳號後，在「批次操作」裡為每個帳號各產生一個 Key，依序逐一執行、單一失敗不影響後續，可中止與重試失敗項目；產生後可複製全部，或透過批次匯入加入 API Key 管理

**訂閱管理**

- 點卡片上的訂閱標籤即進入訂閱管理，對話框內先查詢狀態再分流：已訂閱的帳號直接用內建瀏覽器開啟 Stripe 帳單頁（變更方案、取消訂閱都在那裡操作），未訂閱的帳號列出官方可開通的等級
- 等級卡片顯示名稱、價格、計費週期與特色，並標出目前方案；每個等級有兩個動作 —— 產生付款連結並用內建瀏覽器開啟，或只把連結複製到剪貼簿（想換個地方付款、或先存下來，都不必開啟瀏覽器）
- 查詢前視需要為該帳號續期 Token：入口網站的訂閱介面認的是 cookie 裡的 AccessToken，而 IDE 只會續期它自己正在用的那個帳號
- 查詢失敗時就地顯示原始錯誤訊息並附「關閉 / 重試」，不必關掉重開
- **批次產生訂閱連結**：勾選多個帳號後，在「批次操作」裡選一個訂閱等級（用勾選的第一個帳號向官方查詢可開通等級），為每個帳號逐一產生 Stripe 訂閱連結；
  已有訂閱的帳號判定為失敗，單一失敗不影響後續，可中止與重試失敗項目。產生後每一列都能用內建瀏覽器開啟或複製，也可下載 txt（`電子郵件----訂閱連結`）

**前往官網**

- 用該帳號的憑證在應用程式內的私密視窗直接進入 Kiro 官網後台，省去先切換帳號再手動登入
- 工作階段分區不保存、結束即清除，也不會動到你自己瀏覽器裡的登入身分；每次開啟前先清空 cookie，避免顯示上一個帳號
- 頁面內的跳轉全程留在應用程式內（含站外連結與二級彈出視窗），不會跳到系統瀏覽器而遺失工作階段
- 自帶工具列：上一頁 / 下一頁 / 重新整理、可前往任意網址的網址列、載入進度列，以及「更多」選單（IP 查詢、開啟百度、複製連結、開發者工具等）；彈出的視窗同樣有完整工具列
- 在「設定 → 內建瀏覽器 → 網路代理」中單獨設定私密視窗及其彈出視窗的代理。關閉或留空時使用系統代理。啟用後，點選「更多」右側的代理按鈕，可比對首次導覽與目前頁面的代理規則，查看首次回應、快取狀態及各檢測站回報的 IP 和地區。這些結果無法確認其他網站實際收到的 IP。
- 若網頁尚未開始傳回內容就遇到暫時性的連線錯誤，瀏覽器可自動重試一次。已開始傳回內容的網頁不會因載入超過 6 秒而重新整理。
- 請求標頭偽裝成一般的 Chrome，並可在設定的「內建瀏覽器」裡指定地區（內建 50 個常用地區，也支援自訂 BCP 47 標籤）

### 🔑 API Key 管理

- 支援單一新增、批次匯入、搜尋、依訂閱 / 狀態 / 模型數量 / 用量 / 總點數 / 剩餘點數 / 重設時間 / 匯入時間範圍篩選、排序、匯出和批次刪除
- 與帳號清單共用同一套自訂群組：新增 / 重新命名 / 刪除、長按拖曳排序、依群組多選篩選、批次設定群組，卡片上顯示群組標籤
- 同樣有卡片、卡片緊湊、清單三種顯示形式可切換並記住選擇
- 每個 Key 各自綁定區域，顯示訂閱等級、註冊電子郵件、User ID、額度、重設時間和異常原因
- 支援單一與批次重新整理、真實對話健康檢查、批次健康檢查；健康檢查的模型同樣是可搜尋的階層式選單，能選擇推理檔位並顯示點數倍率
- 大量 Key 使用虛擬網格呈現；詳細資料、歷史、健康檢查和匯入匯出對話框都依需求掛載，減少首次載入的負擔

### 🌐 本機閘道與呼叫統計

- 本機 KRS / CPS 閘道可將 Kiro IDE 的請求接管到指定的 API Key，支援執行中即時切換 Key
- 自動偵測目前的 Kiro 版本是否真正支援自訂閘道端點，並在設定被 IDE 回寫後自動恢復
- 依真實請求統計請求數、成功率、RPM 和伺服器端的權威點數消耗，輔助請求與對話請求分開計數
- 閘道呼叫歷史依分鐘彙總並持久保存，可查看請求數 / 成功率 / 點數曲線、明細和彙總資料
- 可選用「閘道錯誤自動續接」（API Key 接管卡片上設定按鈕右側的圖示），依狀態碼、次數和固定間隔重試可恢復的錯誤，不會掩蓋額度耗盡的問題；閘道執行中修改也會立即生效

### 🔁 本機反向代理

把帳號池轉成標準的大型語言模型介面，Claude Code、Codex、Cursor、VS Code 等用戶端可以直接當作自己的模型服務來用。

12 個用戶端的接入效果見 **[一鍵接入實測截圖](proxy-clients.md)**。

**介面與協定**

- 相容 OpenAI（`/v1/chat/completions`、`/v1/responses`、`/v1/models`）、Anthropic（`/v1/messages`、`/v1/messages/count_tokens`）與 Gemini（`/v1beta/models/*:generateContent`），另有 `/health` 與 `/admin/*` 維運介面
- 串流輸出、工具呼叫、圖片輸入與推理檔位完整轉換；用戶端指定的模型自動對應，帶日期或連字號的寫法也能辨識
- 「API 端點」對話框列出全部介面，可線上發送請求、查看格式化後的回應，並複製原文或請求範例
- 預設只監聽 `127.0.0.1`，可修改連接埠或開放給區域網路；預設強制驗證 API Key

**帳號調度**

- 帳號來源二擇一：帳號管理裡的 OAuth 帳號，或 API Key 管理裡的 Kiro API Key（`ksk_`）
- 使用策略：輪詢全部、指定群組（顯示成員數，群組成員變動即時生效）、指定帳號（可多選），在選取範圍內依請求輪詢
- 自動重試可開關：同一個帳號依間隔重試 x 次，仍失敗就靜默改用下一個帳號繼續；額度耗盡、被停權、憑證失效的帳號直接略過；已開始輸出後絕不重新傳送
- 上游端點可選自動 / CodeWhisperer / Amazon Q；請求主體超過上限時，先截斷最舊的超長訊息，再整則捨棄最舊的歷史

**工具與模型**

- 模型清單從目前選取的帳號即時取得，附上下文與輸出上限、推理檔位與點數倍率
- 工具執行模式：由反向代理呼叫 Kiro 內建的網路搜尋並把結果交回模型，不依賴任何第三方搜尋服務；搜尋結果會在後續輪次自動補回歷史，用戶端自帶搜尋工具的（DeepSeek Harness）則交給用戶端執行
- 可一鍵停用工具呼叫，只做純對話

**Key 與統計**

- 多個 `sk-` API Key：可命名、設定點數額度，用完回傳 429；每個 Key 都有請求數、點數、Tokens、完整用量明細、依模型統計與每日折線圖（預設最近 7 天，可自選日期範圍）
- 請求日誌與統計持久保存，以表格顯示狀態、協定、模型、帳號、輸入 / 輸出 Tokens、耗時與點數，並彙總消耗 Tokens 與消耗點數

**一鍵接入用戶端**

- 命令列：Claude Code、Codex CLI、DeepSeek Harness Web，提供啟動指令並可直接開啟終端機執行
- 桌面應用程式：Claude 桌面版（3P）、Codex 桌面版、DeepSeek Harness 桌面版、Cursor（Cursor++）、VS Code（Copilot 自訂端點）、WorkBuddy、Qoder CN、ZCode、Kimi Code
- **Cursor** — 首次接入會離線安裝內建的 Cursor++ 並修改 Cursor 程式檔案，無需 npx。寫入設定時會關閉 Cursor 的 HTTP/2。請完全結束並重新開啟 Cursor，然後在模型選擇器中選取已接入的模型。還原會移除本應用程式寫入的供應商並還原 HTTP/2 設定，保留 Cursor++ 和其他供應商。
- 寫入前偵測是否已安裝並完整備份。共用的設定檔只改我們那一部分，還原時也只移除這部分，你自己的設定原樣保留
- 模型、上下文上限與推理檔位依帳號即時寫入；偵測到系統代理攔截回送位址時會提前提示

### 📈 用量與歷史

- 帳號和 API Key 每次重新整理都會記錄點數變化，支援平滑趨勢曲線、明細表、清空與 Excel 匯出
- 歷史曲線採用不會過衝的單調平滑插值，時間軸末端的標籤完整顯示
- 刪除帳號或 Key 時同步清理相關的歷史、閘道統計和備份殘留，避免孤兒資料繼續佔用儲存空間

### 📦 匯入與匯出

- 帳號支援卡密、精簡 JSON、完整備份 JSON、CSV 和 TXT，可貼上內容或一次選擇多個檔案匯入
- 卡密 / TXT / CSV / 剪貼簿匯出可逐一勾選欄位並拖曳排序（預設為電子郵件、密碼、RefreshToken、登入方式（ID / Secret 自動跟隨），另有 AccessToken、暱稱、區域、訂閱、點數、狀態），每種格式各自記住設定，可一鍵還原預設
- 匯出範圍只有一條規則：**有勾選就匯出勾選的，沒勾選就匯出全部**，不需要在對話框裡再選一次
- API Key 匯出兩種格式：`apikey----地區`（分隔符號與卡密一致，可匯回並還原區域）或每行一個裸 Key
- 選取多個帳號時可「匯出為壓縮檔」或「逐一分割匯出」：後者每個帳號一個獨立檔案，外加一個整批的 `all` 檔案，一起打包成壓縮檔，檔名與單一匯出一致，取出即可匯回
- 匯出可儲存為檔案或複製到剪貼簿，帳號匯出可選擇是否包含敏感憑證
- 匯出成功後自動開啟所在資料夾並選取該檔案，也可在設定裡關閉
- 帳號與 Key 的大批次驗證 / 重新整理並行數皆可設定
- **重新整理任務管理**：帳號與 API Key 的每一輪重新整理（手動或自動）都記成一筆任務日誌，可查看逐一帳號的金鑰 / 用量結果並匯出 Excel；
  可依「每重新整理 N 個等待 M 秒」限制頻率，進度、等待倒數與「終止」都在標題列上；自動重新整理到期時若上一輪尚未結束，就略過本輪，兩輪不會重疊

### 🧰 常用工具

- **自動同意 AI 操作**：設定 Kiro 的指令、檔案和網路操作權限，開啟前明確顯示安全風險，關閉時原樣還原
- **機器碼重設與還原**：一次重設 Kiro IDE 分散在 `storage.json`、`machineid`、`state.vscdb` 與共用 `deviceid` 四處的裝置識別碼（只改一處的話，IDE 會從別處讀回）；首次重設前自動備份原始值，可一鍵還原，每一項都能複製或定位檔案；寫入前自動關閉正在執行的 IDE
- **網路檢測** 查看本機或網路代理的出口 IP，測試常用網站的連線狀況和延遲。雲端連線可在設定頁另行測試。
- **Kiro UA 請求標頭版本號**：依官方真實組合切換 UA 裡回報的 Kiro IDE 與 AWS SDK 版本，階層式選擇確保兩者成對（對照表由 `scripts/kiro-sdk-versions.sh` 逐一解析官方安裝套件產生）；修改與恢復預設都需要二次確認，反向代理、健康檢查、用量、金鑰重新整理與閘道統一生效
- **對外網域統計**：記錄本應用程式對外存取過的所有網域，依完整主機名稱去除重複，可查看每個網域的對外連線明細並匯出 Excel
- 工具狀態、目標設定路徑和不相容的原因都在頁面內以視覺化方式顯示

### 🧾 系統日誌

- 主程序與渲染程序的日誌匯入同一條時間軸，支援依關鍵字、時間、分類和層級篩選
- 記憶體環形緩衝區保留最近 5 萬筆，在磁碟上分片儲存並自動清理，虛擬捲動可承載數萬行
- 支援跟隨最新日誌、匯出篩選結果、開啟日誌目錄和一鍵清空；向上查看歷史時不會被新日誌強制拉回底部

### ⚙️ 個人化設定

- **介面語言**：简体中文、English、繁體中文、日本語、한국어、Tiếng Việt，可選「跟隨系統」，切換後立即生效（系統匣與 macOS 選單列一起切換）；新安裝預設跟隨系統，從舊版本升級的保持簡體中文
- 主題風格（自動 / 淺色 / 深色）、主題色（7 種預設配色，預設為紫羅蘭）、版面風格（左右版面 / 上下版面，上下版面把導覽放到視窗頂部）、控制項尺寸（預設 / 大尺寸，兩個清單頁的工具列那一排也跟著一起變）、點數精度與刪除前確認
- **隱私遮罩**：一鍵遮住電子郵件、暱稱、API Key、User ID、備註與群組標籤，截圖或錄影前很實用。
  清單工具列「隱私遮罩」旁的設定圖示可分別為帳號與 API Key 自由勾選遮罩內容（電子郵件、API Key 也可以取消）；
  電子郵件的遮罩字串由 md5 前綴產生，同一個帳號每次的結果一致，在遮罩狀態下仍能橫向比對是不是同一個帳號
- **內建瀏覽器**支援搜尋 50 個常用地區，也可自訂 BCP 47 標籤。
  瀏覽器時區預設跟隨系統，也可搜尋城市或輸入 IANA 時區名稱。儲存地區或時區設定後，重新整理已開啟的網頁即可生效。
  只影響應用程式內的網頁，不會改變介面語言，也不影響帳號所屬的 AWS 區域
- Token / 用量自動重新整理間隔、主動續期、批次與匯入並行數、重新整理頻率限制，以及帳號 / API Key 重新整理任務管理的入口
- 帳號的「用完不再重新整理」分為「金鑰」（預設關閉）與「點數餘額」（預設開啟）兩個開關，API Key 的「用完不再重新整理」預設開啟；
  點數已用完的會略過對應的重新整理，到額度重設時間自動恢復
- **資料管理**：帳號、Kiro API Key、帳號與 API Key 的用量紀錄、反向代理 API Key 可匯出為明文 `.json`（附匯出時間與版本），匯入時只取代檔案裡帶有的部分；
  「初始化」會清除全部資料並還原改過的外部設定，和初次安裝時一樣；備份計畫預設開啟，每 30 分鐘靜默備份一次、保留最新 3 份，週期與份數都可修改
- 帳號重新整理可切換 REST / CBOR 用量介面；API Key 重新整理可切換管理介面（預設）/ REST / CBOR，REST、CBOR 被拒絕時自動改回管理介面
- **網路代理**：支援 http / https / socks5 / socks5h，可帶帳號密碼，儲存即生效；卡片內說明哪些請求走代理、哪些直連
- **雲端查詢可用模型與測試對話**預設開啟，使用第一個官方網址。有兩種傳輸形態：[中繼](../../cloud-services/relay/README.md)與[直連](../../cloud-services/direct/README.md)，都是加密傳輸：中繼採用雙層 TLS，直連以伺服器公鑰協商 AES-256-GCM 工作階段金鑰，外層均經 HTTPS。「官方」網址中既有中繼也有直連，網址下拉選單會標出各自的模式。
- 線上登入、新增或匯入時的憑證驗證、權杖更新及用量查詢使用本機網路。雲端僅用於取得模型和應用程式內的健康檢查對話。自行部署請參閱[雲端轉送說明](../../cloud-services/README.md)。
- 新增或匯入帳號及 API Key 後，應用程式會為通過驗證的新記錄查詢可用模型。啟用雲端後，首次自動查詢也支援官方網址故障切換。若無法連上官方網址，用戶端可能從中繼切換到直連。選取自訂網址時只使用該網址。點選卡片上的模型數量即可查看及更新清單。既有記錄在成功查詢前不顯示數量，批次查詢也會更新標籤。
- **本機反向代理 → 參數 → 重新整理模型**會依雲端開關設定取得模型。透過本機反向代理或 API Key 閘道連線的 Agent、桌面應用程式和 Kiro IDE 一律使用本機網路傳送對話。重試或切換帳號時也不會轉到雲端。
- 新增自訂網址時會請求該網址的 `/v1/mode` 判定它是中繼或直連並據此選擇傳輸方案。啟用時須確認網址及風險，變更目前網址後須重新確認。
- 閘道連接埠，以及資料、備份和日誌目錄的快速開啟

### 🖥️ 桌面端體驗

- 點擊系統匣圖示可查看已登入的 IDE、CLI 和 Crew 帳號，以及 API Key 閘道目前使用的金鑰首尾（如 `ksk_ab12…9xyz`）。點選相應的列即可開啟詳細資料
- 系統匣面板分別顯示帳號和 API Key 的總額度、已使用額度、可用額度和使用率。面板提供六個捷徑，並套用應用程式的外觀、語言以及電子郵件和 API Key 的遮罩設定
- 右鍵選單可重新整理、切換帳號、複製電子郵件地址或結束程式。關閉視窗時可選擇最小化到系統匣、結束程式或每次詢問
- macOS 中文選單列、自訂協定 `kiro-manager-lite://` / `kml://` 和單一執行個體喚起
- 管理頁的詳細資料、圖表和各類對話框依使用者操作即時掛載，切換頁面不再等待離場動畫，減少大量資料下的空白畫面感
- 應用程式內更新：發現新版本後在應用程式裡下載目前平台的安裝檔，顯示進度並可隨時取消，下載完驗證 SHA-256（並排顯示 GitHub 與本機的值）；點「安裝並重新啟動」時應用程式先正常結束，再由安裝助手開啟系統安裝程式（macOS pkg）、安裝精靈（Windows）或取代 AppImage（Linux）
- 在關於頁手動檢查更新時會立即顯示載入狀態；GitHub API 失敗時自動重試，並以 Releases 頁面作為備援，失敗後可重試或手動更新

---

## 📥 下載

<p align="center">
  <a href="https://github.com/lucks-cloud/kiro-manager-lite/releases/latest">
    <img src="https://img.shields.io/badge/⬇%20下載最新版-v1.0.60-6c5ce7?style=for-the-badge" alt="下載最新版">
  </a>
  <a href="https://github.com/lucks-cloud/kiro-manager-lite/releases">
    <img src="https://img.shields.io/badge/全部版本-Releases-24292f?style=for-the-badge&logo=github" alt="全部版本">
  </a>
</p>

**最新版本：v1.0.60**（2027-01-01） · 變更詳情見 [CHANGELOG.md](../../CHANGELOG.md)（簡體中文）

### 選擇對應的安裝檔

<!-- 發版時與 package.json 的 version 一起改：版本號出現在本節的徽章、最新版本與下表每一條直接下載連結裡 -->

| 平台 | 檔案 | 適用裝置 | 快速下載 |
| --- | --- | --- | --- |
| macOS (Apple Silicon) | `*-mac-arm64.pkg`（推薦）或 `*-mac-arm64.dmg` | Apple M 系列晶片 | [.pkg 安裝檔（推薦）](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-arm64.pkg) · [.dmg 映像檔](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-arm64.dmg) |
| macOS (Intel) | `*-mac-x64.pkg`（推薦）或 `*-mac-x64.dmg` | Intel 晶片 | [.pkg 安裝檔（推薦）](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-x64.pkg) · [.dmg 映像檔](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-mac-x64.dmg) |
| Windows | `*-win-x64-setup.exe` | 64 位元 Windows | [.exe 安裝檔](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-win-x64-setup.exe) |
| Linux | `*-linux-x86_64.AppImage` | 64 位元 x86 Linux | [.AppImage](https://github.com/lucks-cloud/kiro-manager-lite/releases/download/v1.0.60/kiro-account-lite-1.0.60-linux-x86_64.AppImage) |

不確定 Mac 是哪種晶片：**蘋果選單 → 關於這台 Mac**，看「晶片」一欄。

macOS 推薦用 `.pkg`：按兩下後依照精靈安裝，裝好後開啟應用程式不會再提示「已損毀」。

`.zip`、`.blockmap` 與 `latest*.yml` 是自動更新用的，手動安裝不需要下載。

### 系統需求

| 平台 | 最低版本 | 架構 |
| --- | --- | --- |
| macOS | 13 Ventura | arm64 / x64 |
| Windows | Windows 10 | 僅 x64 |
| Linux | 主流發行版（Ubuntu / Debian / Fedora 等仍在維護的版本） | 僅 x64 |

版本門檻跟隨 Electron 45（Chromium 156）的[平台支援範圍](https://github.com/electron/electron#platform-support)。
**macOS 最低版本自 v1.0.38 起從 11 Big Sur 提高到 13 Ventura**（Chromium 已停止支援 macOS 12 及更早的版本）；
仍在使用 macOS 11 / 12 的使用者請繼續使用 [v1.0.37](https://github.com/lucks-cloud/kiro-manager-lite/releases/tag/v1.0.37)。
Windows 與 Linux 暫不提供 arm64 套件：原生相依套件 `cbor-extract` 沒有對應的預先編譯產物，
在 CI 上交叉編譯必定失敗。安裝後約佔 300–400 MB。

### 安裝重點

- **Windows**：按兩下 `.exe` 安裝。安裝檔未經程式碼簽署，SmartScreen 可能顯示「Windows 已保護您的電腦」，
  確認檔案來自官方 Releases 後，選「其他資訊 → 仍要執行」即可，**不要為此關閉 SmartScreen 或防毒軟體**。
- **macOS**：推薦按兩下 `.pkg` 依照精靈安裝；首次按兩下若被攔截，在「系統設定 → 隱私權與安全性」中點「強制打開」。
  若用 `.dmg` 則拖進「應用程式」，由於未經公證，首次開啟可能提示「已損毀」或「無法驗證開發者」，
  DMG 裡附了「安装指南.txt」說明處理方法。
- **Linux**：AppImage 免安裝，`chmod +x` 後直接執行；缺少 FUSE 時用 `--appimage-extract-and-run`。
- **升級**：先完全結束應用程式（含系統匣 / 選單列的背景程序），再用新的安裝檔覆蓋安裝，使用者資料不受影響。
  應用程式內的「關於」頁也能檢查更新。

遇到系統攔截、架構選錯、升級或解除安裝的問題，完整的排查步驟見 **[安裝說明與常見問題](../../INSTALL.md)**（簡體中文）。

---

## 📸 截圖

### 首頁

![首頁](screenshots/home.png)

### 帳號管理

![帳號管理](screenshots/account.png)

### 新增帳號

![新增帳號](screenshots/account-add.png)

### 線上登入

![線上登入](screenshots/account-add-online-login.png)

### 切換帳號

![切換帳號](screenshots/account-change.png)

### 帳號 API Key 管理

![帳號 API Key 管理](screenshots/account-apikey-manager.png)

### 帳號健康檢查

![帳號健康檢查](screenshots/account-online-test.png)

### API Key 管理

![API Key 管理](screenshots/apikey.png)

### API Key 閘道

![API Key 閘道](screenshots/apikey-gateway.png)

### 本機反向代理

![本機反向代理](screenshots/proxy.png)

各用戶端一鍵接入後的實測截圖見 [一鍵接入實測](proxy-clients.md)。

### API 反向代理

![API 反向代理](screenshots/relay.png)

### 常用工具

![常用工具](screenshots/tool.png)

### 系統日誌

![系統日誌](screenshots/system-log.png)

### 設定

![設定](screenshots/setting.png)

### 關於

![關於](screenshots/about.png)

---

## 🛠️ 技術堆疊

| 層 | 選用技術 |
| --- | --- |
| 前端框架 | React 19.3.1 + TypeScript 6.0.3 |
| 桌面框架 | Electron 45.8.3 |
| 狀態管理 | MobX 7.1.11 + mobx-react-lite 5.1.4 |
| 頁面路由 | React Router 8.5.5 |
| UI 元件 | Ant Design for React 6.7.5 |
| 建置工具 | Vite 8.4.6 + electron-vite 6.0.0 |
| 網路層 | undici（統一 fetch + 代理） |
| 持久化 | electron-store（加密儲存 + 定時 JSON 備份） |
| 序列化 | cbor-x（Kiro 網頁入口網站的 CBOR 介面） |

---

## 🚀 開發

從原始碼開發和建置需要 Node.js 22.22.0 或更新版本。

```bash
# 安裝相依套件
npm install

# 啟動開發環境
npm run dev

# 型別檢查（含各語言文案的 key 是否齊全）
npm run typecheck

# 檢查程式碼裡是否還有寫死的中文（多語言）
npm run i18n:check

# 型別檢查 + 建置產物
npm run build

# 打包安裝檔（win / linux 同理）
npm run build:mac
```

[React 算繪程序開發與回歸測試（簡體中文）](../renderer.md)

---

## 📂 目錄結構

```
.
├── .github/workflows/
│   └── release.yml          推送 v* 標籤後進行三平台建置，並產生附「快速下載」直接連結的發布說明
├── build/                   打包資源
│   ├── background*.png      DMG 視窗背景（1x / Retina）
│   ├── entitlements.mac*.plist  macOS 權限宣告
│   ├── icon.png             應用程式圖示原圖
│   ├── pkg-scripts/preinstall   pkg 安裝前讓仍在執行的應用程式正常結束
│   ├── pkg-scripts/postinstall  pkg 安裝完成後清除隔離屬性，避免提示「已損毀」
│   └── 安装指南.txt          打包進 macOS DMG 的安裝說明
├── docs/
│   ├── i18n.md              多語言：寫法規則、術語表與新增語言的步驟
│   ├── renderer.md          React 算繪程序開發與回歸測試（簡體中文）
│   ├── image/               各語言共用的 logo 與交流群 QR 碼
│   ├── zh-CN/               簡體中文的 proxy-clients.md（一鍵接入實測）與 screenshots/（介面截圖，proxy/ 下是反向代理用戶端截圖）
│   └── en/ zh-TW/ ja/ ko/ vi/  其他語言：各自的 README.md、proxy-clients.md 與 screenshots/，結構同 zh-CN
├── resources/
│   ├── icons/               macOS / Windows 應用程式圖示
│   └── tray/                系統匣選單圖示
├── scripts/
│   ├── build-mac.mjs        macOS 打包：先打包兩種架構的 dmg + zip，再依架構逐一打包 pkg
│   ├── clean.mjs            打包前清理 dist 與 out
│   ├── dev-register-kiro-scheme.sh  開發模式下為 Electron.app 宣告 kiro:// 協定
│   ├── dmg-background.swift 產生 DMG 視窗背景圖
│   ├── i18n-check.mjs       找出程式碼裡還寫死的中文（npm run i18n:check）
│   ├── pad-mac-icon.py      把滿版圖示縮放置中，符合 macOS 圖示留白規範
│   └── kiro-sdk-versions.sh 下載官方 Kiro dmg，擷取 IDE ↔ AWS SDK 版本對照表
├── src/                     原始碼，見下方
├── electron-builder.yml     打包設定（產物命名：kiro-account-lite-<版本>-<平台>-<架構>）
├── electron.vite.config.ts  主程序 / preload / 渲染程序三端建置設定
├── tsconfig*.json           node 端與 web 端兩套型別檢查設定
├── CHANGELOG.md             更新日誌
├── INSTALL.md               安裝說明與常見問題
└── README.md                專案說明（簡體中文），其他語言在 docs/<語言>/README.md
```

```
src/
  shared/                主程序與渲染程序共用的單一真實來源
    types.ts             共用型別與預設設定
    errors.ts            錯誤正規化與「是否為確定性失敗」判定
    refreshPolicy.ts     重新整理略過策略與「最久未檢查優先」排隊（手動 / 自動共用一份）
    retryPolicy.ts       閘道重試的狀態碼判定標準
    regions.ts           AWS 區域清單與分組
    portalLocale.ts      內建瀏覽器地區：預設值、正規化、Accept-Language
    subscription.ts      訂閱等級正規化
    modelSchema.ts       從模型 schema 解析推理檔位並組合請求欄位
    proxyModels.ts       反向代理的模型名稱對應與備援模型表
    itemGroups.ts        帳號與 API Key 共用的多群組、資源回收筒欄位讀寫
    backupSchedule.ts    備份計畫的週期定義與下次執行時間
    kiroVersion.ts       Kiro UA 請求標頭版本號：預設值、IDE ↔ SDK 對照表、版本號正規化
    privacyFields.ts     隱私遮罩的可選欄位與預設範圍
    i18n/                多語言核心：語言清單、語言解析與翻譯函式，主程序與渲染程序共用
    locales/             shared 模組的六種語言文案
    data/
      kiro-sdk-versions.json  scripts/kiro-sdk-versions.sh 產生的版本對照表
  main/
    index.ts             應用程式生命週期與視窗
    ipc.ts               IPC 註冊與執行階段設定推送
    appMenu.ts           macOS 中文選單列
    appProtocol.ts       自訂協定註冊與喚起
    appearance.ts        把主題風格同步給 Chromium
    i18n.ts              主程序翻譯函式，語言跟隨設定，切換後通知系統匣與選單列重建
    locales/             主程序六種語言文案（選單、系統匣、對話框、錯誤訊息）
    ── 帳號
    accountService.ts    驗證 / 重新整理 / 狀態檢查 / 切換帳號
    onlineLogin.ts       線上登入：裝置碼、社群登入、Enterprise SSO
    proactiveRenewal.ts  Token 主動續期排程
    ── Kiro 介面與本體
    kiroApi.ts           Token 重新整理、使用者資訊、用量與點數
    kiroApiKey.ts        帳號層級的 API Key 申請與清單（控制平面）
    kiroSubscription.ts  訂閱：可開通等級與 Stripe 帳單 / 結帳連結（入口網站 CSRF 雙重提交）
    kiroAuth.ts          IDE 憑證檔案讀寫與 profileArn 決策
    kiroCliAuth.ts       Kiro CLI 憑證庫寫入、whoami 驗證與登出
    kiroCrewAuth.ts      驗證 Crew 執行環境，處理登入、帳號切換與登出
    kiroCrewBridge.py    透過 Crew 內建的登入介面同步並驗證帳號
    kiroCliEnv.ts        把 API Key 寫成 Kiro CLI 認得的 KIRO_API_KEY 環境變數
    kiroToolsInstall.ts  依登入目標偵測 Kiro CLI 和 Kiro Crew 桌面版是否已安裝
    kiroChat.ts          健康檢查：模型清單與串流對話
    kiroEndpoints.ts     端點、區域對應與用戶端 UA 的唯一定義（版本號來自設定，伺服器依版本號准入）
    kiroMachineId.ts     機器碼讀取、重設、備份與還原
    kiroSettings.ts      IDE settings.json 讀寫與端點接管
    kiroPermissions.ts   自動同意 AI 操作：兩套機制的讀寫與還原
    kiroCapability.ts    目前的 IDE 版本是否支援自訂閘道端點
    kiroProcess.ts       IDE 處理程序偵測、開啟、關閉與重新啟動
    kiroProfile.ts       切換帳號後重寫 kiroAgent 的 profile.json，讓 IDE 立刻重新整理狀態列用量
    kiroPortal.ts        內建瀏覽器的私密視窗、工具列、導覽、地區與時區
    ── API Key 閘道
    keyService.ts        Key 管理與閘道編排
    keyGateway.ts        本機 KRS / CPS 轉送
    gatewayStats.ts      請求數、成功率、RPM 與點數統計
    gatewayHistory.ts    依分鐘彙總的呼叫歷史持久化
    eventStream.ts       AWS event-stream 訊框解析
    localPorts.ts        連接埠佔用偵測與釋放
    ── 本機反向代理
    proxyServer.ts       HTTP 服務、路由、驗證、日誌與統計
    proxyConvert.ts      OpenAI / Anthropic / Gemini 與 Kiro 請求、回應互相轉換
    proxyUpstream.ts     選號策略、重試換號與上游事件串流解析
    proxyClients.ts      各用戶端的一鍵寫入、偵測、重新啟動與精準還原
    proxyClientInstall.ts  各用戶端的安裝位置尋找（macOS / Windows 分開處理）
    proxyKeys.ts         反向代理 API Key 與依 Key 用量
    proxyLogStore.ts     請求日誌與統計持久化
    proxyUsageStore.ts   依帳號、依反向代理 Key 的用量統計（獨立小檔案，合併寫入磁碟）
    kiroWebSearch.ts     Kiro MCP 網路搜尋
    searchMemory.ts      代為執行的網路搜尋結果跨請求保留
    ── 基礎設施
    net.ts               統一 fetch 與代理
    networkCheck.ts      出口 IP 查詢與網站連線測試
    outboundLog.ts       對外網域統計
    store.ts             加密持久化與設定讀寫（含舊預設值遷移）
    dataBackup.ts        資料匯出 / 匯入（明文 JSON）與初始化
    backupScheduler.ts   備份計畫：依週期靜默匯出，只保留最新幾份
    usageHistory.ts      點數歷史（防抖寫入磁碟）
    refreshTaskLog.ts    帳號 / API Key 重新整理任務日誌（獨立檔案，防抖寫入磁碟）
    logger.ts            記憶體環形緩衝區、分片寫入磁碟、接管 console
    tray.ts              系統匣
    updater.ts           版本檢查，並帶出目前平台安裝檔的大小與 SHA-256
    updateInstaller.ts   應用程式內更新：下載、驗證、啟動安裝助手並正常結束
    browser.ts           喚起系統瀏覽器
    childEnv.ts          啟動其他應用程式時剝除本應用程式自身的環境變數
    xlsxWriter.ts        Excel 匯出
    utils.ts             主程序通用小工具
  preload/               contextBridge 公開的 API 白名單
    index.ts             主視窗用
    index.d.ts           渲染程序可見的 window.api 型別
    portalBar.ts         內建瀏覽器工具列用，與主視窗完全隔離
  renderer/src/
    App.tsx / main.tsx   根元件與啟動入口（載入帳號與 API Key、啟動自動重新整理）
    router/              React Router
    i18n/                介面翻譯函式 t() 與可在文案中嵌入元件的 <I18nT>
    locales/             介面六種語言文案，簡體中文隨主套件載入，其他語言依需求載入
    state/               可觀察狀態與 React Hooks
    stores/              MobX (accounts / keys / proxy / relay / settings / update / refreshLog)
    utils/rateGate.ts    批次重新整理的頻率限制（每重新整理 N 個等待 M 秒）
    views/               Home / Accounts / Keys / Proxy / Relay / Tools / Logs / Settings / About
    components/
      layout/            側欄、頂部導覽、標題列
      home/              首頁的「目前使用」卡片與額度統計卡片
      accounts/          帳號卡片、詳細資料抽屜、新增 / 匯入 / 匯出、健康檢查、訂閱、批次操作、重新整理任務管理與結果對話框
      keys/              API Key 卡片、詳細資料抽屜、匯入 / 匯出、健康檢查、閘道歷史、CLI 環境變數
      proxy/             反向代理的用戶端圖示、介面清單、反向代理 Key 管理
      tools/             常用工具卡片：機器碼、Kiro UA 請求標頭版本號、對外網域、網路檢測
      common/            兩個清單頁共用：篩選、群組、排序、批次查詢、隱私遮罩、模型階層式選單、虛擬清單等
    hooks/               清單多選、右鍵選單、串流健康檢查、近期用量、圖表尺寸
    utils/               格式化、遮罩、匯入匯出、Key 衍生值、階層定位、圖表、系統匣橋接等
    assets/              全域樣式與圖片
```

---

## 🔒 安全性說明

- 帳號憑證與 API Key 會加密儲存在本機。中繼模式下，透過 HTTPS 連線至中繼，再於隧道內與 Kiro 或 AWS 直接建立 TLS 並校驗上游憑證，中繼原樣轉送加密資料。直連模式下，以伺服器公鑰協商一次性的 AES-256-GCM 工作階段金鑰，請求與回應在這條通道內加密傳輸。
- 渲染程序開啟 contextIsolation、關閉 nodeIntegration，所有系統呼叫都經過 preload 白名單
- 匯出內容包含可直接登入的憑證，請勿放在公開位置；匯出時可關閉「包含憑證資訊」
- Google / GitHub 線上登入期間會暫時把 `kiro://` 協定註冊到本應用程式（Kiro 授權服務只接受這個固定的回呼位址），登入結束或應用程式結束時立即取消註冊，不會長期佔用 Kiro IDE 的協定
- Enterprise SSO 的回呼伺服器只監聽 `127.0.0.1` 的隨機連接埠，授權完成即關閉，state 與 PKCE 全程驗證
- 「前往官網」使用的是不保存的記憶體工作階段分區，結束即清除；每次開啟前先清空 cookie，不會發生帳號錯亂，也不會寫入你自己瀏覽器的登入狀態
- 開啟本機閘道會改寫 Kiro IDE 的端點設定，修改前先留備份，關閉時還原；「自動同意 AI 操作」同樣會備份原值，並可原樣還原
- 本機反向代理預設只監聽 `127.0.0.1` 並強制驗證 API Key；開放到區域網路且關閉驗證時會醒目提示，因為那等於同網段的任何裝置都能用你的額度
- 一鍵接入用戶端會改寫對方的設定檔，寫入前完整備份，還原時只移除本應用程式寫入的部分
- 重設機器碼前自動備份原始值，可隨時還原

---

## 🔖 更新日誌

各版本的變更紀錄見 [CHANGELOG.md](../../CHANGELOG.md)（簡體中文），目前版本 v1.0.60，最後更新於 2027-01-01。

---

## 💬 交流群

<p align="center">
  <img src="../image/qq-group.png" width="260" alt="QQ 交流群">
</p>

---

## 🙏 致謝與授權

本專案以 AGPL-3.0 授權開源。感謝以下開源專案的先行探索，本專案在它們的基礎上學習、借鏡與重新實作：

- [Kiro-account-manager](https://github.com/chaogei/Kiro-account-manager)：Kiro 多帳號管理器，本專案帳號管理介面實作的來源（AGPL-3.0）
- [Kiro-Go](https://github.com/Quorinex/Kiro-Go)：把 Kiro 帳號轉換為 OpenAI / Anthropic 相容 API 的 Go 服務
- [kiro.rs](https://github.com/hank9999/kiro.rs)：以 Rust 撰寫的 Anthropic Claude API 相容代理，將請求轉換為 Kiro API
- [new-api](https://github.com/QuantumNous/new-api)：連接模型、應用與 Agent 的 AI 閘道
- [sub2api](https://github.com/touwaeriol/sub2api)：AI API 閘道平台，訂閱配額分發管理

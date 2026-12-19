// 日本語 · proxy：本地反代页 views/ProxyView.vue
import type { Namespace } from '../types'

export default {
  // ---- 通用 ----
  nounAccount: 'アカウント',
  nounApiKey: 'API Key',
  nounAccounts: 'アカウント',
  nounApiKeys: 'API Key',
  inParens: '（{text}）',
  listSeparator: '、',
  saved: '保存しました',
  operationFailed: '操作に失敗しました',
  copyTip: 'クリックしてコピー',
  keyCopied: 'API Key をコピーしました',
  commandCopied: 'コマンドをコピーしました',
  streaming: 'ストリーミング',
  nonStreaming: '非ストリーミング',

  // ---- 风险提示 ----
  riskTitle: 'リバースプロキシにはリスクがあります。慎重にご利用ください',
  collapse: '折りたたむ',
  expand: '展開',
  riskAccountTitle: 'アカウントのリスク',
  riskAccount:
    '{title}：リバースプロキシは Kiro の内部チャット API を Anthropic / OpenAI プロトコルに包んでサードパーティのクライアントに提供するもので、非公式な使い方であり、利用規約に違反する可能性があります。リクエスト量、同時実行数、モデルはすべてクライアント次第で、異常なトラフィックは不正検知に引っかかりやすく、アカウントがレート制限や利用停止になる可能性があります。アカウントプール内の他のアカウントも巻き込まれることがあります。',
  riskQuotaTitle: '上限のリスク',
  riskQuota:
    '{title}：呼び出しで消費されるのはご自身のアカウントのクレジットです。agent 系クライアントは自動で何度も呼び出しを繰り返し、ファイルの読み書きやウェブ検索を何度も行うため、1 回のタスクで大量のクレジットを消費することがあります。',
  riskExposureTitle: '公開のリスク',
  riskExposure:
    '{title}：サービスはデフォルトでこのコンピューターだけで待ち受けます。API Key の検証をオフにすると、このコンピューター上のどのプログラムでもあなたのクレジットを勝手に使えます。待ち受けアドレスを 0.0.0.0 に変えると、同じネットワーク上のどの端末からも直接呼び出せるようになるため、検証は必ずオンのままにしてください。',
  riskDataTitle: 'データのリスク',
  riskData:
    '{title}：クライアントが送るすべての内容（ソースコード、設定、キーなどの機密情報）はそのままアップストリームに転送され、リクエストのメタ情報（モデル、アカウント、token 数、コンテンツの種類）はローカルのログに残ります。',
  riskConfigTitle: '設定のリスク',
  riskConfig:
    '{title}：ワンクリック書き込みはクライアントのローカル設定ファイルを書き換えます。このアプリは先に完全なバックアップを取り、ワンクリックで復元できますが、ご自身でも控えを残しておくことをおすすめします。',

  // ---- 状态与开关 ----
  proxyTitle: 'ローカルプロキシ',
  statusRunning: '実行中',
  statusStopped: '停止中',
  proxyDesc:
    'アカウントプールを OpenAI / Anthropic / Gemini 互換のモデル API に変換します。アカウントの自動選択と失敗時の切り替え、ウェブ検索の代行に対応し、ストリーミング、ツール呼び出し、画像、推論を完全に変換します。Claude Code、Codex、Cursor などのクライアントはワンクリックで接続できます。',
  stopProxy: 'プロキシを停止',
  startProxy: 'プロキシを起動',
  proxyUrl: 'ローカルプロキシ URL',
  lanAccessible: 'LAN からアクセス可',
  apiEndpoints: 'API エンドポイント',
  editAddress: 'アドレスを変更',
  anthropicUrl: 'Anthropic クライアント URL：',
  openAiUrl: 'OpenAI クライアント URL：',
  addressCopied: 'アドレスをコピーしました',
  extraKeys: 'ほかにカスタム Key が {count} 個',
  regenerate: '再生成',
  manageKeys: 'Key を管理',
  copyFullKeyTip: 'クリックして API Key 全体をコピー',
  keyNotSet: '未設定です。右上の「再生成」をクリックして作成してください',

  // ---- 监听地址与端口 ----
  portRequired: 'ポートを入力してください',
  savedRestarted: '保存しました。新しいアドレスでサービスを再起動しました',
  listenAddress: '待ち受けアドレス',
  listenLocalOnly: 'このコンピューターからのみ接続可（推奨）',
  listenLan: '同じ LAN 内の端末からも接続可',
  port: 'ポート',
  lanNoKeyWarn:
    'LAN からアクセスできるのに API Key の検証がオフです。同じネットワーク上のどの端末からでもあなたのクレジットを直接使えてしまいます',
  portChangedWarn:
    'ポートを変更すると、ワンクリック書き込み済みのクライアントには古いアドレスが残るため、もう一度書き込む必要があります',

  // ---- API Key ----
  generateFailed: '生成に失敗しました',
  keyRegenerated: 'API Key を再生成しました',
  regenerateConfirmTitle: 'API Key を再生成しますか？',
  regenerateConfirmApplied:
    '古い Key はすぐに無効になります。{clients} には古い Key が書き込まれているため、生成後にもう一度「ワンクリック書き込み」が必要です。',
  regenerateConfirmContent: '古い Key はすぐに無効になります。この Key で接続しているクライアントは新しい Key に変更する必要があります。',

  // ---- 启动前的风险确认 ----
  startRiskAccount:
    '非公式な使い方です。異常なトラフィックは不正検知に引っかかる可能性があり、アカウントがレート制限や利用停止になることがあります。',
  startRiskCredits:
    '呼び出しで消費されるのはご自身のアカウントのクレジットです。agent が自動で何度も呼び出すと、すぐに減っていきます。',
  startRiskData:
    'クライアントが送る内容（ソースコード、キーなど）はそのままアップストリームに転送されます。API Key の検証はオンのままにしてください。',
  startConfirm: '理解したうえで有効にする',

  // ---- 参数 ----
  paramsTitle: 'パラメータ',
  accountSource: 'アカウントの取得元',
  sourceAccount: 'アカウント',
  sourceApiKeyHint: '「API Key 管理」の Kiro API Key（ksk_）でリクエストを送ります',
  sourceAccountHint: '「アカウント管理」のアカウントでリクエストを送ります',
  accountMode: '利用方法',
  modeRoundRobin: 'ラウンドロビン',
  modeGroup: 'グループ指定',
  modeSelectedAccounts: 'アカウント指定',
  modeSelectedKeys: 'API Key 指定',
  selectGroupsPlaceholder: '{noun}のグループを選択',
  noGroups: '{noun}のグループはまだありません',
  selectMembersPlaceholder: '{nouns}を 1 つ以上選択',
  scopeHintAccount:
    '現在 {count} 個のアカウントでラウンドロビン中で、リクエストは順番に割り振られます。利用停止や認証情報が失効したアカウントは自動でスキップされます',
  scopeHintApiKey:
    '現在 {count} 個の API Key でラウンドロビン中で、リクエストは順番に割り振られます。上限に達した Key は最後に回されます',
  groupOptionLabel: '{name}（{count}）',
  model: 'モデル',
  modelUnavailable: '{model}（現在のアカウントでは利用不可）',
  modelPlaceholder: 'モデルと推論レベルを選択',
  refreshModelsTip: '現在選択中のアカウントでモデル一覧を取得し直します',
  refreshModels: 'モデルを更新',
  modelListHint:
    'モデル一覧：{source}。クライアントが指定したモデルが一覧にあればそのまま使います。claude-sonnet-4-5-20250929 のような日付やハイフン付きの表記は自動で対応付けます。認識できないものは上で選択したモデルになります',
  modelSourceFrom: '{count} 個、{owner} から取得 · {at}',
  modelSourceNone: 'まだアカウントから取得していないため、内蔵のよく使うモデルを使用中',
  copyFullEmailTip: 'クリックしてメールアドレス全体をコピー',
  emailCopied: 'メールアドレスをコピーしました',
  effortHint:
    '推論レベル：{effort}。クライアントが自分でレベルを指定した場合はクライアントを優先します（Codex の /model、Claude Code の thinking 予算）。モデルがそのレベルに対応していない場合は最も近い値になります',
  effortOptions:
    'このモデルは {options} を選択できます。モデルにカーソルを合わせると右側で選べます。モデルだけを選ぶとアップストリームのデフォルト（{default}）になります',
  effortUnlabeled: '表記なし',
  effortNone: 'このモデルには調整できる推論レベルがありません',
  upstreamEndpoint: 'アップストリームのエンドポイント',
  endpointAuto: '自動',
  endpointHint: '「自動」を推奨：まず Amazon Q を試し、失敗したら CodeWhisperer を試します（Kiro IDE と同じ）',
  autoRetry: '自動再試行',
  retryTip:
    'オン：失敗したら、まず同じ{noun}で間隔を空けて再試行し、それでも失敗したら通知せずに次の{noun}に切り替えて再試行を続け、すべて試すまで繰り返します。オフ：失敗はそのままクライアントに返し、再送しません。上限に達した、利用停止された、認証情報が失効した{noun}は、設定にかかわらずスキップされます。',
  retryLabel: '失敗時に自動再試行',
  sessionAffinity: 'セッション固定',
  sessionAffinityLabel: '同じ会話は同じ{noun}を使い続ける',
  sessionAffinityHint:
    'アップストリームのプロンプトキャッシュは{noun}ごとに分かれており、繰り返されたプレフィックスは約 1 割の料金で計算されます。オンにすると、同じ会話は 1 時間まで前回成功した{noun}を優先し、新しい会話は現在の会話数が最も少ない{noun}に割り当てます。その{noun}が使えないときは自動で切り替えます。',
  logSession: 'セッション',
  sessionSourceClient: 'クライアントのセッション ID',
  sessionSourceHeader: 'リクエストヘッダーのセッション ID',
  sessionSourceFingerprint: '会話の内容で識別',
  stickyHit: '前回と同じものを使用',
  stickyNew: '新しいセッション',
  stickyRebound: '前回のものが使えず切り替え',
  stickyOff: 'セッション固定はオフ',
  retryPerMember: '{noun}ごとに再試行',
  retryTimes: '回',
  retryInterval: '間隔',
  retryHint: '{detail}。出力が始まった後は再送しないため、2 つの返信がつながってしまうことはありません',
  retryHintOn:
    '失敗したら同じ{noun}で {count} 回再試行し、それでも失敗したら次の{noun}に切り替えて {count} 回再試行し、すべて試すまで繰り返します',
  retryHintOff: '失敗はそのままクライアントに返します。上限に達した、または利用停止された{noun}は引き続き次に切り替えます',
  keepAlive: '接続の維持',
  keepAliveBefore: 'アップストリーム接続のアイドルが',
  keepAliveAfter: '秒続いたら切断',
  keepAliveHint:
    'リクエストの間隔がこの時間内なら既存の接続を再利用し、ハンドシェイクのやり直しを省きます（実測で約 0.6 秒）。ネットワークライブラリのデフォルトは 4 秒しか維持せず、agent の各ターンの間隔は通常それより長くなります。サーバーがより短い時間を求める場合はサーバーに従います。空欄ならデフォルトの {seconds} 秒です',
  heartbeat: 'ハートビート',
  heartbeatTip:
    'ストリーミングの返信が始まった後、長い間新しい内容がない場合（大きなファイルの書き込み、モデルの思考中、ウェブ検索の代行）、内容のないキープアライブメッセージを送り、クライアントが切断と誤認しないようにします。Anthropic プロトコルでは公式の ping イベント、その他のプロトコルでは SSE コメントを使い、どちらもクライアントには無視されます。',
  heartbeatLabel: 'ストリーミングのハートビート',
  heartbeatBefore: '無出力が',
  heartbeatAfter: '秒を超えたら送信',
  heartbeatHint:
    '{detail}。返信が始まる前は送りません。その時点で送るとステータスは 200 しか返せず、レート制限や認証失敗の本来のステータスコードが伝わらなくなるためです',
  heartbeatHintOn: '返信開始後、{seconds} 秒を超えて無出力ならキープアライブを送ります。空欄ならデフォルトの {default} 秒です',
  heartbeatHintOff:
    'オフにすると、長い間出力がなくてもキープアライブを送りません。アイドルタイムアウトのあるクライアントは切断して再接続することがあります',
  tools: 'ツール',
  whenOn: 'オンのとき：',
  whenOff: 'オフのとき：',
  toolExecOn:
    '{label}モデルにウェブ検索を付けます。モデルが検索したいときはプロキシが Kiro 内蔵の検索を呼び出し、結果を返します（Codex などのクライアントはこれでウェブにアクセスします）',
  toolExecOff: '{label}プロキシはツールの注入も代行実行も一切行わず、すべてクライアントに任せます',
  toolExecLabel: 'ツール実行モード',
  disableToolsOn:
    '{label}リクエスト内のツールをすべて取り除き、履歴中のツール呼び出しもテキストに書き換えます。モデルはテキストだけで回答するため、チャット専用に向いています',
  disableToolsOff: '{label}クライアントが宣言したツールをそのままモデルに渡します',
  disableToolsLabel: 'ツール呼び出しを無効化',
  toolsDisabledWarn:
    'ツールを無効にしています：Claude Code や Codex などの agent はファイルの読み書きやコマンドの実行ができなくなります',
  logs: 'ログ',
  logRequestsTip:
    'オフにしてもリクエストの処理と統計の集計は通常どおり行いますが、下のリクエストログには記録されず、リクエストごとのアプリログも書き込みません（失敗の警告は引き続き書き込みます）',
  logRequestsLabel: 'ログを記録',
  logStreamTip:
    'リクエストが終わるたびに、アプリログにストリーミングの概要を 1 行書き込みます：テキストブロック、推論ブロック、ツール呼び出し、ウェブ検索の代行それぞれの数と、最初の出力までの時間、リクエストボディのサイズ。問題を調べるときにオンにしてください',
  logStreamLabel: 'ストリーミングログ',
  payload: 'ペイロード (KB)',
  payloadHint:
    'Kiro に送るリクエストボディの上限で、デフォルトは 153600（150MB）です。超えた場合はまず最も古い長すぎる履歴メッセージ（多くは長いツール出力）を切り詰め、それでも足りなければ最も古い履歴を削除します。システムプロンプトと直近 4 件は常に残します。アップストリームがリクエストボディが大きすぎるとして 400 を返す場合は値を小さくしてください。900 が安定した値です',
  other: 'その他',
  autoStart: 'アプリ起動時にプロキシを自動で起動',
  requireApiKey: 'API Key の検証を必須にする',
  requireApiKeyWarn: '検証をオフにすると、このコンピューター上のどのプログラムでもあなたのアカウントのクレジットを勝手に使えます',

  // ---- 客户端接入：卡片 ----
  clientsTitle: 'デスクトップ agent にワンクリック接続',
  groupCli: 'コマンドライン Agent',
  groupCliHint: 'ターミナルで実行',
  groupDesktop: 'デスクトップアプリ',
  groupDesktopHint: 'GUI クライアント',
  notInstalled: '未インストール',
  connected: '接続済み',
  notConfigured: '未設定',
  vendor: '提供元：{vendor}',
  clientsHint:
    'カードをクリックすると、設定ファイルの場所と書き込み / 復元の操作を確認できます。その他の OpenAI 互換クライアント（Cherry Studio、Cline、Continue など）は、上の {url} と API Key を手動で入力してください。',

  // ---- 客户端详情弹窗 ----
  pointedHere: 'このプロキシを使用中',
  installedPickHint: 'インストール済みの場合は、{link}',
  clickToSet: 'ここをクリックして設定してください',
  installLocation: 'インストール場所',
  customPathTag: '手動指定',
  reselect: '選び直す',
  change: '変更',
  restoreAutoDetect: '自動検出に戻す',
  launchCommand: '起動コマンド',
  configFiles: '設定ファイル',
  recheck: '再検出',
  oneClickApply: 'ワンクリック書き込み',
  restore: '復元',
  openInTerminal: 'ターミナルで実行',
  restartApp: '再起動',
  openApp: '開く',
  generateKeyFirst: '先に API Key を生成してください。クライアントはこれを使ってプロキシに接続します',
  clientLaunched: '{name} を起動しました',
  launchFailed: '起動に失敗しました',
  setFailed: '設定に失敗しました',
  installPathSet: '{name} のインストール場所を設定しました',
  installDetected: '{name} を検出しました',
  installStillMissing: '{name} がまだ検出されません。別の場所にインストールしている場合は手動で設定できます',
  autoDetectRestored: '自動検出に戻しました',
  revealFailed: 'フォルダを開けませんでした',

  // ---- 写入 / 还原弹窗 ----
  promptTitleApplyConfirm: '{name} の設定を書き込む',
  promptTitleRestoreConfirm: '{name} の設定を復元する',
  promptTitleApplyRunning: '{name} の設定を書き込んでいます',
  promptTitleRestoreRunning: '{name} の設定を復元しています',
  promptTitleApplyFailed: '{name} の設定の書き込みに失敗しました',
  promptTitleRestoreFailed: '{name} の設定の復元に失敗しました',
  promptTitleApplyDone: '{name} の設定の書き込みが完了しました',
  promptTitleRestoreDone: '{name} の設定の復元が完了しました',
  resultApplied: '{name} の設定を書き込みました',
  resultRestored: '{name} の設定を復元しました',
  confirmRestore: '{name} の設定を書き込み前の状態に戻し、このアプリが書き込んだ内容を取り消します。',
  confirmRestoreCodexApp: 'デスクトップ版が開いている場合は先に終了させます。復元後、最後のステップで起動し直せます。',
  confirmRestoreCursor: '復元すると、このアプリが追加したプロバイダーを削除し、HTTP/2 の設定を元に戻します。Cursor++ と他のプロバイダーは残ります。',
  confirmApply: '{name} のローカル設定ファイルを変更します。元の内容は完全にバックアップされ、いつでも復元できます。',
  confirmApplyCodexAppProvider:
    'デスクトップ版はグローバルのデフォルト provider しか読まないため、~/.codex/config.toml の model / model_provider を変更します。--profile を付けない codex コマンドもプロキシ経由になります。',
  confirmApplyCodexAppQuit: '実行中はこのファイルを自分で書き戻すため、先に終了させます。',
  confirmApplyCursor: '初回は同梱の Cursor++ をオフラインでインストールし、Cursor のアプリファイルを変更します。npx は不要です。設定の書き込み時に Cursor の HTTP/2 を無効にします。',
  restartHintCursor: 'Cursor を完全に終了して再度開き、モデル選択メニューで設定したモデルを選んでください。',
  confirmApplyClaudeApp:
    'Claude デスクトップ版の 3P モードをオンにし、推論エンドポイントを api.anthropic.com からローカルプロキシに切り替えます。',
  confirmApplyVscodeEndpoints:
    'chatLanguageModels.json に「Kiro Manager Lite」のカスタムエンドポイントを 1 グループ追加します。既存の他のグループはそのまま残ります。',
  confirmApplyVscodeKey: 'API Key も一緒に書き込むため、「言語モデルの管理」で手動入力する必要はありません。',
  confirmApplyDeepseekAppProfile:
    'デスクトップ版は独自の desktop profile を読み、コマンドライン版とは共有しないため、別途書き込む必要があります。',
  confirmApplyDeepseekAppModel:
    'デフォルトモデルも Kiro に向けます。そうしないと内蔵ルーティングのままになり、メッセージを送ると API Key がないというエラーになります。',
  confirmApplyDeepseekAppReload: 'このファイルはデスクトップ版がホットリロードするため、通常は再起動不要です。',
  confirmApplyQoderProviders:
    'settings.json に「Kiro Manager Lite」のカスタムプロバイダー（API Key 付き）を 1 グループ追加します。プラグインのオン / オフや、ご自身で追加したプロバイダーはそのまま残ります。',
  confirmApplyQoderVisible: 'Qoder では、ログインしていてアカウントがカスタムモデルを許可している場合にのみ表示されます。',
  confirmApplyKimi:
    'config.toml に「kiro-manager-lite」プロバイダー（API Key 付き）と各モデルのレベル設定を追加します。Kimi 独自のプロバイダーとデフォルトモデルはそのまま残ります。',
  confirmApplyZcode:
    'provider_config.json に「Kiro Manager Lite」カスタムプロバイダー（API Key 付き）と各モデルのレベル設定を追加します。ご自身で追加したプロバイダーはそのまま残ります。',
  confirmApplyWorkbuddy:
    'models.json に Kiro のモデル（API Key 付き）を追加します。設定画面で追加したカスタムモデルはそのまま残ります。',
  stepConfirm: '変更内容の確認',
  stepApply: '設定の書き込み',
  stepRestore: '設定の復元',
  filesToModify: '変更するファイル：{name}',
  startApply: '書き込みを開始',
  startRestore: '復元を開始',
  writingConfig: '設定ファイルを書き込んでいます…',
  copyLog: 'ログをコピー',
  runInTerminal: 'ターミナルで実行：',
  later: 'あとで自分で行う',
  openNowTerminal: '今すぐターミナルを開いて {name} を実行',
  openNowRestart: '今すぐ {name} を再起動',
  openNowOpen: '今すぐ {name} を開く',
  gotIt: 'わかりました',
  copyLogTitleApply: '[{name}] 設定の書き込みに失敗',
  copyLogTitleRestore: '[{name}] 設定の復元に失敗',
  copyLogTime: '時刻：{time}',
  copyLogPlatform: 'プラットフォーム：{platform}',
  copyLogError: 'エラー：{error}',
  copyLogDetails: '--- 詳細ログ ---',
  logCopied: 'ログをコピーしました',
  restartHintClaudeCode: '現在のセッションを終了し、claude を実行し直すと反映されます。',
  restartHintCodex: '現在の codex セッションを終了し、起動し直すと反映されます。',
  restartHintFullQuit: '設定は起動時にのみ読み込まれます。完全に終了してから開き直してください。',
  restartHintClaudeApp: '3P 設定は起動時にのみ読み込まれます。完全に終了してから開き直してください。',
  restartHintKiroIde: 'モデル名の先頭に Kiro が付きます。ログインと使用量は引き続き Kiro が提供します。ローカルプロキシを起動したまま、適用・切替・復元後は Kiro IDE を再起動してください。',
  restartHintVscode:
    'Chat のモデル選択で Kiro で始まるモデルを選んでください。表示されない場合は VS Code を再起動してください。',
  restartHintDeepseek:
    '実行中の dsh web を終了し、下のコマンドで起動し直すと反映されます。下のボタンでターミナルを開いて実行することもできます。',
  restartHintDeepseekApp:
    'デスクトップ版はこの設定を自動でホットリロードするため、通常は再起動不要です。反映されない場合は下のボタンで再起動してください。',
  restartHintWorkbuddy:
    'WorkBuddy は自動で再読み込みします。モデル選択で Kiro で始まるモデルを選んでください。表示されない場合は再起動してください。',
  restartHintQoder:
    'Qoder CN を再起動してから、モデル選択で Kiro で始まるモデルを選んでください。ログインしていて、アカウントがカスタムモデルの使用を許可している必要があります。',
  restartHintZcode:
    'ZCode は自動で再読み込みします。モデル選択の「Kiro Manager Lite」プロバイダーからモデルを選んでください。表示されない場合は再起動してください。',
  restartHintKimi:
    '設定は起動時にのみ読み込まれます。Kimi Code を再起動してから、モデル選択で Kiro で始まるモデルを選んでください。',

  // ---- 请求日志 ----
  logTitle: 'リクエストログ',
  logCount: '（{count} 件、リアルタイム更新）',
  clearLogs: 'ログをクリア',
  resetStats: '統計をリセット',
  statRequests: 'リクエスト',
  successRate: '成功率',
  tokensUsed: '消費 Tokens',
  creditsUsed: '消費クレジット',
  noRequests: 'まだリクエストはありません。プロキシを起動し、クライアントからメッセージを送るとここに記録が表示されます。',
  stateQueued: '待機中',
  stateStreaming: '出力中',
  time: '時刻',
  protocol: 'プロトコル',
  account: 'アカウント',
  colInputTokens: '入力 Tokens',
  colOutputTokens: '出力 Tokens',
  colCacheRead: 'キャッシュ読み取り',
  colCacheWrite: 'キャッシュ書き込み',
  cacheHitRate: 'キャッシュヒット率',
  cacheEstimatedHint:
    'Kiro はまだキャッシュ使用量を返さないため、ここはローカルの推定値です。同じアカウント・同じモデルで 5 分以内に再送された同じプロンプト先頭部分をキャッシュ読み取り、残りを書き込みとし、1024 トークン未満は数えません。セッション固定と追記のみの履歴でどれだけ節約できたかの目安で、Kiro の課金額ではありません。Kiro が実値を返した場合は実値を使います。',
  cacheSourceUpstream: 'Kiro の値',
  cacheSourceEstimated: 'ローカル推定',
  duration: '所要時間',
  credits: 'クレジット',
  typeText: 'テキスト',
  typeImage: '画像',
  typeToolResult: 'ツール結果',
  typeThinking: '推論',
  typeToolUse: 'ツール呼び出し',
  typeWebSearch: 'ウェブ検索',
  compactTenThousand: '{n}万',
  compactHundredMillion: '{n}億',
  firstTokenInline: '（最初の出力 {ms}ms）',
  segmentPrepare: 'アカウント準備 {ms}ms',
  segmentUpstream: 'アップストリーム受信 {ms}ms',
  segmentModel: 'モデル出力開始 {ms}ms',
  streamText: 'テキストブロック {count}',
  streamThinking: '推論ブロック {count}',
  streamToolCalls: 'ツール呼び出し {count}',
  streamSearchCalls: 'ウェブ検索の代行 {count}',
  streamRequestBody: 'リクエストボディ {size}',

  // ---- 按账号消耗 ----
  usageByAccount: 'アカウント別の消費',
  usageRequests: '{count} 件のリクエスト',
  usageFailed: '{count} 件の失敗',
  usageCredits: '{credits} クレジット',

  // ---- 单条日志详情 ----
  logDetailTitle: 'リクエストの詳細',
  colClient: 'クライアント',
  clientUnknown: '不明',
  clientUnknownHint:
    '手動で設定したクライアントや、このバージョンより前にワンクリック書き込みしたクライアントは、クライアント接尾辞のない Key を使うため識別できません。もう一度「ワンクリック書き込み」してください。',
  logSectionOverview: '概要',
  logSectionRequest: 'リクエストとモデル',
  logSectionTiming: '所要時間',
  logSectionUsage: '使用量',
  logSectionSession: 'セッションと Key',
  logUpstreamUrl: '上流 URL',
  cacheSourceLabel: 'キャッシュデータの出所',
  path: 'パス',
  clientModel: 'クライアントのモデル',
  actualModel: '実際のモデル',
  upstreamDefaultEffort: 'アップストリームのデフォルトレベル',
  attempts: '試行回数',
  firstToken: '最初の出力',
  inputType: '入力の種類',
  outputType: '出力の種類',
  upstreamModel: 'アップストリームが報告したモデル',
  autoRoutedModel: '（auto が実際にルーティングしたモデル）',
  upstreamOnlyAuto: 'アップストリームは auto とだけ報告し、具体的なモデルは返しませんでした',
  upstreamNoModel: 'アップストリームは具体的なモデルを報告しませんでした',
  streamDetail: 'ストリーミングの詳細',
  usedKey: '使用した Key',
  noKey: 'Key なし（検証を必須にしていない場合は許可）',
  retryProcess: '再試行の経過'
} satisfies Namespace<'proxy'>

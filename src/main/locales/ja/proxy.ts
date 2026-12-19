// 日本語 · proxy：本地反代：proxyServer / proxyUpstream / proxyClients / proxyClientInstall / proxyKeys / proxyConvert 等
import type { MainNamespace } from '../types'
export default {
  // ---- proxyServer.ts ----
  requestBodyTooLarge: 'リクエストボディが大きすぎます',
  noAvailableAccount: '利用できるアカウントがありません',
  modelUnspecified: '(未指定)',
  apiKeyInvalid: 'API Key が正しくありません',
  missingQueryParam: 'クエリパラメータ {name} がありません',
  missingField: '{name} がありません',
  onlyPost: 'POST のみ受け付けます',
  onlyGet: 'GET のみ受け付けます',
  bodyNotJson: 'リクエストボディが JSON ではありません',
  bodyInvalidJson: 'リクエストボディが有効な JSON ではありません',
  kiroWebSearchFailed: 'Kiro のウェブ検索に失敗しました：{error}',
  adminApiKeyRequired: '管理 API には有効な API Key が必要です',
  unsupportedAdminRoute: '未対応の管理エンドポイントです：{path}',
  unsupportedPath: '未対応のパスです：{path}',
  fieldEmpty: '{field} は空にできません',
  proxyNotRunning: 'ローカルプロキシが起動していません。先に上のスイッチをオンにしてください',
  invalidPath: 'パスが正しくありません',
  requestTimeout: 'リクエストがタイムアウトしました（{seconds} 秒）',
  portInUse: 'ポート {port} は既に使用されています。別のポートで再試行してください',

  // ---- proxyUpstream.ts ----
  poolPickAccountGroup: '先に「グループ指定」でアカウントグループを選択してください',
  poolPickKeyGroup: '先に「グループ指定」で API Key グループを選択してください',
  poolPickAccounts: '先に「アカウント指定」でアカウントを選択してください',
  poolPickKeys: '先に「API Key 指定」で API Key を選択してください',
  poolGroupNoAccount: '選択したグループに利用できるアカウントがありません',
  poolGroupNoKey: '選択したグループに利用できる API Key がありません',
  poolSelectedAccountMissing: '指定したアカウントが存在しないか、削除されています',
  poolSelectedKeyMissing: '指定した API Key が存在しないか、削除されています',
  poolNoAccount: '利用できるアカウントがありません。先にアカウントを追加してください',
  poolNoKey: '利用できる API Key がありません。先に API Key を追加してください',
  modelListEmpty: 'アップストリームが空のモデル一覧を返しました',
  fetchModelsFailed: 'モデル一覧の取得に失敗しました：{error}',
  noAvailableEndpoint: '利用できるエンドポイントがありません',
  clientDisconnected: 'クライアントが切断されました',
  noResponseBody: 'レスポンスボディなし',
  upstreamEmptyResponse:
    'アップストリームが空のレスポンスを返しました。アカウントにこのモデルの権限がないか、上限に達している可能性があります',
  refreshCredentialsFailed: '認証情報の更新に失敗しました：{error}',
  retryRefreshFailed: '{email}：認証情報の更新に失敗したため、次のアカウントに切り替えます',
  retryNextMember: '{email}：{reason}。次のアカウントに切り替えます',
  retryRound: '{email}：{reason}。再試行 {round}/{total} 回目',
  retryExhausted: '{email}：{count} 回再試行しても失敗したため、次のアカウントに切り替えます',

  // ---- proxyKeys.ts ----
  defaultKeyName: 'デフォルト',
  demotedKeyName: '元のデフォルト Key',
  defaultKeyCannotDisable: '使用中の Key は無効にできません。先に別の Key に切り替えてください',
  keyNotFound: 'この Key は存在しません。削除された可能性があります',
  defaultKeyCannotDelete: 'デフォルト Key は削除できませんが、再生成はできます',
  disabledKeyCannotBeDefault: '無効な Key はデフォルトに設定できません。先に有効にしてください',
  apiKeyNotConfigured:
    'ローカルプロキシには API Key が必要ですが、まだ設定されていません。「ローカルプロキシ」ページで生成してください',
  keyDisabled: 'API Key「{name}」は無効になっています',
  keyQuotaExhausted: 'API Key「{name}」の上限に達しました（{used} / {limit}）',

  // ---- localPorts.ts ----
  portNotOccupied: 'ポート {port} を使用している他のプロセスはありません',
  portReleased: 'ポート {port} を解放しました（元のプロセス PID {pids}）',
  portStillOccupied:
    'ポート {port} はまだ PID {pids} に使用されています。該当するプログラムを手動で終了する必要があるかもしれません',
  listSeparator: '、',

  // ---- proxyLogStore.ts ----
  requestUnfinishedOnExit: 'アプリ終了時にリクエストが完了していませんでした',

  // ---- proxyClientInstall.ts ----
  installLabelCommand: '{binary} コマンド',
  pickExecutableTitle: '{binary} の実行ファイルを選択',
  executableFilter: '実行ファイル',
  pickAppTitle: '{name} を選択',
  appFilter: 'アプリケーション',
  pickInstallDirTitle: '{exe} があるインストールフォルダを選択',
  pickedPathMissing: '選択した場所が存在しません',
  binaryNotFoundInPicked: '選択した場所に {binary} の実行ファイルが見つかりません',
  pickAppBundle: '.app アプリを選択してください',
  wrongAppPicked: '選択したものは {name} ではありません（bundle id は {id}）',
  exeNotFoundInDir: '選択したフォルダに {exe} が見つかりません',

  // ---- proxyClients.ts ----
  appNotFound: '{name} が見つかりません',
  invalidJsonFile: '{file} は有効な JSON ではありません。先に手動で確認してください',
  restartUnsupported:
    'アプリからの再起動は現在 macOS と Windows のみ対応しています。{name} を手動で終了してから開き直してください',
  restartUnsupportedDeepseek:
    'アプリからの再起動は現在 macOS と Windows のみ対応しています。手動で終了してから DeepSeek Harness を開き直してください',
  restartUnsupportedClaude:
    'アプリからの再起動は現在 macOS と Windows のみ対応しています。手動で完全に終了してから Claude を開き直してください',
  restartUnsupportedCursor:
    'アプリからの再起動は現在 macOS と Windows のみ対応しています。Cursor を手動で完全に終了してから開き直してください',
  quitFailed: '{name} を自動で終了できませんでした。手動で終了してから開き直してください',
  quitFailedTray:
    '{name} を自動で終了できませんでした。トレイアイコンも含めて手動で完全に終了してから開き直してください',
  quitFailedUnsaved:
    '{name} を自動で終了できませんでした（未保存のファイルが確認待ちになっている可能性があります）。手動で終了してから開き直してください',
  launchFailed: '{name} を起動できません：{error}',
  workbuddyInvalidJson:
    '{file} は標準の JSON ではありません。カスタムモデルを上書きしないよう書き込みを中止しました。先にこのファイルを確認してください',
  workbuddyUnknownFormat: '{file} の形式を認識できません（配列または { models: [...] } である必要があります）',
  vscodeInvalidJson:
    '{file} は標準の JSON ではありません（コメントや末尾のカンマが手動で追加された可能性があります）。設定を上書きしないよう書き込みを中止しました。先にこのファイルを確認してください',
  vscodeNotArray: '{file} は配列である必要があります',
  cursorInstalling: '同梱の Cursor++ をオフラインでインストール中…',
  cursorInstallFailed: 'Cursor++ をオフラインでインストールできませんでした。Cursor のインストール先と書き込み権限をご確認ください。',
  cursorApplyDone: 'Cursor++ のプロバイダー設定を保存しました。',
  cursorRestoreDone: 'Cursor++ の接続設定を復元しました。',
  codexAppQuitFailed:
    'Codex デスクトップ版を自動で終了できませんでした。手動で完全に終了（Cmd+Q）してから再試行してください',
  codexAppNotFound:
    'ChatGPT.app（Codex デスクトップ版）が見つかりません。「アプリケーション」にインストールされているか確認してください',
  codexAppLaunchUnsupported:
    'アプリからの起動は現在 macOS のみ対応しています。手動で完全に終了してから Codex デスクトップ版を開き直してください',
  systemProxyLoopback:
    'システムプロキシ（{host}:{port}）がローカルへのリクエストをリモートに転送しているため、クライアントがプロキシに接続できません。プロキシツールのルールで 127.0.0.1/8 を DIRECT（直接接続）に設定してから再試行してください。',
  runInTerminalManually: 'ターミナルで手動で実行してください：{command}',
  launchNotSupported: 'このクライアントはアプリからの起動に対応していません',
  installHintCli: '{binary} コマンドが見つかりません。インストール：{command}',
  installHintApp: '{name} が見つかりません。上のリンクから簡単にインストールできます。',
  installHintClaudeApp: 'Claude デスクトップ版が見つかりません。上のリンクから簡単にインストールできます。',
  installHintCodexApp: 'Codex デスクトップ版（ChatGPT）が見つかりません。上のリンクから簡単にインストールできます。',
  installHintDeepseek:
    'dsh が見つかりません。インストール：npm i -g @deepseek-ai/dsh、または先に npx @deepseek-ai/dsh web を一度実行してください。',
  installHintDeepseekApp: 'DeepSeek Harness デスクトップ版が見つかりません。上のリンクから簡単にインストールできます。',
  deepseekAppNotLaunched: '先に DeepSeek Harness デスクトップ版を一度開いて、profile フォルダを作成させてください',
  installNotDetected: '{target} のインストールが検出されませんでした',
  apiKeyRequiredForApply: '先にプロキシの API Key を設定してから、クライアント設定を書き込んでください',
  noBackup: 'バックアップがないため復元できません',
  clientBackupMoved: 'クライアントの設定ファイルのパスが変更されました。元のファイルとバックアップはそのまま残っています。元の設定フォルダーに戻してから、もう一度お試しください。',
  codexGlobalProvider:
    'config.toml でグローバルの model_provider = "{provider}" が設定されています。--profile を付けないと、このプロキシではなくそちらが使われます。'
} satisfies MainNamespace<'proxy'>

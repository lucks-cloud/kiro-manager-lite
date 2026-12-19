// 日本語 · accountIo：账号的导入 / 导出 / 字段选择 / Kiro 工具检测 / 批量生成 API Key
import type { Namespace } from '../types'

export default {
  // ============ 两个导入弹窗共用 ============
  kindFullBackup: '完全バックアップ',
  kindCredentialItems: '認証情報エントリ',
  noValidCredentials: '有効な認証情報が見つかりません。形式を確認してください',
  exportFailed: 'エクスポートに失敗しました',
  failedExported: '失敗したアカウント {count} 件をエクスポートしました',
  failedFilename: 'kiro-failed-{stamp}-{count}件.json',
  retryFailed: '失敗した項目を再試行',
  exportFailedJson: '失敗した項目を JSON でエクスポート',
  rowWaiting: 'インポート待ち',
  rowImporting: 'インポート中',
  rowImported: 'インポート済み',
  rowSkipped: 'スキップ済み',
  importFinished: 'インポート完了',
  importEmpty: '該当する項目がありません',
  noEmail: 'メールアドレス未指定',
  startImport: 'インポート開始',

  // ============ ImportAccountsFileModal ============
  importFileTitle: 'ファイルからアカウントをインポート',
  kindUnparsable: '解析できません',
  fileAlreadyAdded: '{name} はすでにリストにあります',
  fileEmpty: 'ファイルが空です',
  filesStillReading: '読み込み中のファイルがあります。しばらくお待ちください',
  addFilesFirst: 'インポートするファイルを先に追加してください',
  fileCountTag: 'ファイル {files} 個 · 計 {count} 件',
  dropTitle: 'クリックして選択するか、ここにファイルをドラッグ',
  dropHint:
    '複数のファイルを一度に選択でき、リストの順にインポートします。 対応形式：完全バックアップ JSON、簡易 JSON、カードキー TXT、CSV',
  fileMeta: '{kind} · {count} 件 · {size}',
  reading: '読み込み中…',
  skipTag: 'スキップ',
  fileCredentialHint:
    '認証情報エントリはインポート時にオンラインで検証し、使用量を取得します。同時実行数 {concurrency}（設定で変更できます）',
  startImportFiles: 'インポート開始（ファイル {count} 個）',

  // ============ ImportAccountsTextModal ============
  importTextTitle: 'テキストを貼り付けてアカウントをインポート',
  textPlaceholder:
    '以下のいずれかの形式に対応しています：\n\n' +
    '1) カードキー：メールアドレス----パスワード----RefreshToken----ClientId----ClientSecret----ログイン方法\n' +
    '2) 簡易 JSON 配列：[{ "email": "a@b.c", "refreshToken": "...", "provider": "BuilderId" }]\n' +
    '3) このアプリでエクスポートした完全な JSON（使用量・サブスクリプションのスナップショットを含む）\n' +
    '4) CSV（ヘッダー行あり）/ TXT（メールアドレス,RefreshToken,ニックネーム,ログイン方法）',
  pasteFirst: 'インポートする内容を先に貼り付けてください',
  detectedAs: '{kind} として認識',
  itemCount: '計 {count} 件',
  textCredentialHint:
    '· インポート時にオンラインで検証し、使用量を取得します。同時実行数 {concurrency}（設定で変更できます）',

  // ============ ExportAccountsModal ============
  exportTitle: 'アカウントをエクスポート',
  scopeSelected: '選択した {count} 件',
  scopeAll: '全 {count} 件',
  noFieldsChecked: 'フィールドが選択されていません',
  formatJsonDesc: 'すべてのデータを含み、インポートに使えます。Kiro Manager Lite に完全対応。',
  formatOidc: '簡易 JSON（互換性が高い）',
  formatOidcDesc: '主要な Kiro アカウント管理ツールに対応し、一括追加に貼り付けることもできます。',
  formatKami: 'カードキー',
  formatCsvDesc: '{fields}、Excel 対応',
  formatClipboard: 'クリップボード',
  checkAtLeastOneField: 'エクスポートするフィールドを 1 つ以上選択してください',
  noAccountsToExport: 'エクスポートできるアカウントがありません',
  copiedAccounts: 'アカウント {count} 件をクリップボードにコピーしました',
  exportedAccounts: 'アカウント {count} 件をエクスポートしました',
  zipExported: 'アカウント {count} 件を圧縮ファイルにまとめてエクスポートしました',
  splitExported: 'アカウント {count} 件を個別のファイルに分けてエクスポートしました',
  zipDoneWithFiles: '{text}（計 {count} ファイル）',
  includeCredentials: '認証情報を含める',
  includeCredentialsHint: 'Token などの機密データを含みます。完全なインポートに使えます',
  fixedCredentialsWarning:
    'この形式には Token などの認証情報が必ず含まれます。エクスポートしたファイルは大切に保管し、公開の場所にアップロードしないでください。',
  copyToClipboard: 'クリップボードにコピー',
  copyToClipboardCount: 'クリップボードにコピー（{count} 件）',
  exportCount: 'エクスポート（{count} 件）',
  exportAsZip: '圧縮ファイルでエクスポート',
  splitExport: '1 件ずつ分けてエクスポート',

  // ============ ExportFieldPicker ============
  fieldsTitle: 'エクスポートするフィールド',
  fieldsHint: '{count} 項目を選択中 · クリックで選択、長押しでドラッグして並べ替え',
  restoreDefault: 'デフォルトに戻す',
  fieldViewOnlyTip: '表示専用で、インポート時には読み込まれません',
  fieldViewOnly: '表示用',

  // ============ KiroToolsCheckModal / utils/kiroToolsCheck ============
  shellTerminal: 'ターミナル',
  cliWinNote: '公式サイトのトップページにある curl … | bash は macOS / Linux 用です。Windows では上のコマンドを使ってください。',
  crewWinNote: '公式サイトのダウンロードページから Kiro Crew の Windows 用インストーラーをダウンロードしてインストールしてください。',
  detectFailed: 'kiro-cli のインストール状況を確認できませんでした',
  titleLoginAll: 'すべてにログイン（Kiro IDE + Kiro CLI）',
  titleLoginCli: 'Kiro CLI にログイン（KiroCrew を含む）',
  cliLoginFailed: 'Kiro CLI へのログインに失敗しました',
  initNote:
    '案内に従ってブラウザで任意のアカウントにログインしてください。ログインしたら戻って「再確認」をクリックし、使うアカウントを書き込みます。',
  guideInstallCli: 'kiro-cli をインストール',
  guideInstallCliAfter: 'インストールしたら戻って「再確認」をクリックしてください。',
  guideInitCli: 'kiro-cli を初期化',
  guideInstallCrew: 'Kiro Crew をインストール（任意）',
  commandCopied: 'コマンドをコピーしました',
  openDirFailed: 'フォルダを開けませんでした',
  loggingInAll: 'Kiro IDE にログインし、kiro-cli の認証情報を書き込んでいます…',
  loggingInCli: 'Token を更新し、kiro-cli の認証情報を書き込んでいます…',
  detecting: 'このコンピューターに kiro-cli と Kiro Crew がインストールされているか確認しています…',
  detectFailedTitle: 'インストールの確認に失敗しました',
  skipDetectContinue: '確認をスキップしてログインを続ける',
  tipCliMissing:
    'Kiro CLI にログインするには、先にこのコンピューターに kiro-cli をインストールする必要があります。KiroCrew も kiro-cli 経由でログインします。',
  tipNeedsInit:
    'kiro-cli はインストール済みですが、まだ一度も実行されていないため、このコンピューターに認証情報ストアがありません。下の方法で一度ログインして初期化してください。',
  tipReady:
    'kiro-cli はインストール済みで、すぐにログインできます。Kiro Crew は任意で、インストールすると同じログインアカウントを自動で使います。',
  statusNotInstalled: '未インストール',
  statusNotInitialized: '未初期化',
  statusInstalled: 'インストール済み',
  cliRequired: 'kiro-cli（必須）',
  crewOptional: 'Kiro Crew（任意）',
  runIn: '{shell} で実行：',
  copyCommand: 'コマンドをコピー',
  openWebsite: '公式サイトを開く',
  recheckInstalled: 'インストールしたので再確認',
  recheckInitialized: '初期化したので再確認',
  continueLoginAll: 'すべてへのログインを続ける',
  continueLoginCli: 'Kiro CLI へのログインを続ける',

  // ============ BatchCreateApiKeyModal ============
  batchApiKeyTitle: 'API Key を一括生成',
  batchApiKeyAlert:
    'リストの順に、アカウントごとに API Key を 1 つずつ生成します。1 件失敗しても後続のアカウントには影響しません。完全な Key はこの 1 回しか表示されないため、生成後にコピーするか API Key 管理に追加してください。',
  apiKeyNamePlaceholder: 'キー名（空欄の場合はそれぞれランダムに生成）',
  apiKeyCreateFailed: '生成に失敗しました',
  apiKeyCopied: 'API Key をコピーしました',
  apiKeysCopied: 'API Key {count} 件をコピーしました',
  unsavedCloseTitle: '生成した API Key をまだ保存していません。閉じますか？',
  unsavedCloseContent:
    '閉じると完全な API Key は二度と取得できません。先にすべてコピーするか、API Key 管理に追加してください。',
  closeAnyway: 'それでも閉じる',
  totalAccounts: 'アカウント {count} 件',
  statOk: '成功 {count}',
  statFail: '失敗 {count}',
  statPending: '未生成 {count}',
  generatingProgress: '生成中 {current}/{total}',
  rowPending: '生成待ち',
  rowRunning: '生成中',
  rowDone: '生成済み',
  copyApiKey: 'API Key をコピー',
  copyAllCount: 'すべてコピー（{count}）',
  addToApiKeys: 'API Key 管理に追加',
  aborting: '中止しています',
  abort: '中止',
  retryFailedItems: '失敗した項目を再試行',
  startGenerate: '生成開始'
} satisfies Namespace<'accountIo'>

// 日本語 · keysUi：API Key 相关组件 components/keys/*
import type { Namespace } from '../types'
export default {
  // ============ 共通 ============
  region: 'リージョン',
  currentInUse: '使用中',
  switchToKey: 'この Key に切り替え',
  editNote: 'メモを編集',
  exportFailed: 'エクスポートに失敗しました',
  abort: '中止',
  unknownError: '不明なエラー',
  successRate: '成功率',
  requests: 'リクエスト',
  credits: 'クレジット',
  requestCount: 'リクエスト数',
  creditsConsumed: 'クレジット消費',

  // ============ AddApiKeyModal ============
  addTitle: 'Kiro API Key を追加',
  addRegionHint: 'Key ごとにリージョンが異なる場合があります。誤ったリージョンを選ぶと上限の照会やリクエストが失敗します',
  addNotePlaceholder: '例：メイン Key',
  addSuccess: 'API Key を追加し、検証に成功しました',
  addVerifyFailed: 'Key は保存しましたが、リモート検証に失敗しました：{error}',

  // ============ ImportApiKeysModal ============
  importTitle: 'API Key を一括インポート',
  importRegionHint: 'このバッチの Key はすべてこのリージョンを使います。インポート後にカードで個別に変更できます',
  importPlaceholder: 'ksk_ で始まる API Key を 1 行に 1 つ入力してください。空行と重複は自動で無視されます',

  // ============ ExportApiKeysModal ============
  exportTitle: 'API Key をエクスポート',
  exportScopeSelected: '選択中 {count} 件',
  exportScopeAll: 'すべて {count} 件',
  exportFormatKeyRegion: 'APIKey-リージョン',
  exportFormatKeyRegionDesc: '1 行に apikey----リージョン。再インポート時にリージョンも復元できます',
  exportFormatKeyDesc: '1 行に完全な Key を 1 つ。そのまま貼り付けて使えます',
  exportCredentialWarning:
    'どちらの形式にもそのまま使える完全な API Key が含まれます。エクスポート後は大切に保管し、公開の場所にアップロードしないでください。',
  exportCopy: 'クリップボードにコピー',
  exportCopyCount: 'クリップボードにコピー（{count} 件）',
  exportSaveCount: 'エクスポート（{count} 件）',
  exportEmpty: 'エクスポートできる API Key がありません',
  exportCopied: '{count} 件の API Key をクリップボードにコピーしました',
  exportDone: '{count} 件の API Key をエクスポートしました',

  // ============ BatchKeyModelsModal ============
  modelsAlert:
    'リストの順に、各 API Key で使えるモデルを 1 件ずつ照会します。1 件失敗しても後続には影響しません。サブスクリプションのプランによって使えるモデルが異なる場合があります。',
  modelsEmpty: 'この区分には API Key がありません',
  modelsGone: 'これらの API Key はリストにありません',
  copyFullKeyTip: 'クリックして完全な API Key をコピー',
  keyCopied: 'API Key をコピーしました',

  // ============ ApiKeyTestModal ============
  testTitle: 'API Key オンライン疎通テスト',
  testCurrentKey: '現在の API Key：{key}',
  testOkLabel: 'API Key 利用可能',
  testLoadingModels: 'この Key で使えるモデルを Kiro 公式から取得しています…',
  testModelsFailed: 'モデル一覧の取得に失敗しました',
  testNoModels: '利用可能なモデルが公式から返されませんでした',
  testModelLabel: 'モデル（{count} 件）',
  testReloadModels: 'モデル一覧を再取得',
  testInputLabel: '送信内容',
  testWaiting: 'モデルの応答を待っています…',
  testOutputHint: '「テスト開始」をクリックすると、ストリーミングの返信がここにリアルタイムで表示されます',
  testStart: 'テスト開始',
  testFailed: 'テストに失敗しました',

  // ============ ApiKeyBatchTestModal ============
  batchTestTitle: 'API Key 一括疎通テスト',
  batchTestWarning: '一括疎通テストでは Key ごとに実際の会話を 1 回送信するため、上限を消費する場合があります',
  batchTestWarningDesc:
    '上限を消費するのは実際に使える Key だけです（1 件につき 1 リクエスト、プロンプトは最短にしています）。失効した Key や停止された Key は上流で即座に拒否され、消費は発生しません。異常なアクティビティと判定されないよう、リストの順に 1 件ずつテストします。',
  batchTestTotal: '全 {count} 件',
  batchTestOkCount: '利用可能 {count}',
  batchTestFailCount: '失敗 {count}',
  batchTestPendingCount: '未テスト {count}',
  batchTestProgress: 'テスト中 {done}/{total}',
  batchTestFinished: '完了',
  batchTestWaiting: 'テスト待ち',
  batchTestTesting: 'テスト中',
  batchTestOk: '利用可能',
  batchTestFailed: '疎通テストに失敗しました',
  batchTestEmpty: 'API Key がまだ追加されていません',
  batchTestStart: '疎通テストを開始',
  batchTestRestart: '再テスト',

  // ============ GatewayRetryModal ============
  retryTitle: 'ゲートウェイのエラー自動リトライ',
  retryDesc:
    '有効にすると、API Key ゲートウェイは Kiro のレート制限を受けたときに自動で待機して再送します。会話は中断されず、手動で「続行」を押す必要もありません。',
  retryHint:
    'Kiro はレート制限時に {error} を返し、IDE はこれを受け取ると現在の回答を中断します。ゲートウェイはレスポンスを IDE に渡す前にこの種のエラーを捕捉し、{sameKey} で再送します。{noSwap}。上限の消費は引き続き現在の Key に記録されます。今期の上限を使い切った場合はリトライせず、すぐ気付けるようそのままエラーを返します。',
  retryHintSameKey: '同じ API Key',
  retryHintNoSwap: '別の Key に切り替えることはありません',
  retryMaxAttempts: '最大リトライ',
  retryTimesUnit: '回',
  retryInterval: '間隔',
  retryResetRecommended: '推奨に戻す',
  retryStatusesTitle: '自動リトライするエラー',
  retrySelectedCount: '{count} 件選択中',
  retryMeta: '変更は即時保存され、ゲートウェイの実行中でもすぐに反映されます',
  retryEnabled: '有効にしました：選択したエラーが発生するとゲートウェイが自動でリトライします（Key は切り替えません）',
  retryDisabled: '無効にしました：エラーはそのまま Kiro IDE に返されます',
  retryResetDone: '推奨のステータスコードに戻しました',

  // ============ KiroCliConnectModal ============
  cliTitle: 'API Key で Kiro CLI に接続',
  cliLead:
    'Kiro CLI は環境変数 {env} を読み取ってログインします。ブラウザは不要で、CI/CD や自動化スクリプトに適しています。',
  cliAutoTitle: 'ワンクリック設定',
  cliAutoDescWindows: 'Windows のユーザー環境変数に書き込みます。新しく開いた PowerShell や cmd のウィンドウで使えます',
  cliAutoDescUnix: 'シェルの起動ファイル（zsh / bash / fish）に書き込みます。新しく開いたターミナルで使えます',
  cliWrittenThis: 'この Key を設定済みです',
  cliWrittenOther: '別の Key が設定されています：{key}',
  cliNotWritten: '未設定',
  cliWrite: '書き込む',
  cliReplace: 'この Key に変更',
  cliRemove: '削除',
  cliReopenHintWindows:
    'すでに開いているターミナルには反映されないため、新しく開いてください。起動中の VS Code などのエディタから開いたターミナルは、先にエディタを再起動してください。',
  cliReopenHintUnix:
    'すでに開いているターミナルには反映されないため、新しく開いてください。または現在のターミナルで source ~/.zshrc（bash は ~/.bashrc）を実行してください。',
  cliManualTitle: '手動設定',
  cliManualDesc: 'ターミナルで 1 回実行すれば、以降に開くターミナルでも有効になります',
  cliShellZsh: 'macOS（zsh）',
  cliShellBash: 'Linux（bash）',
  cliHintZsh: '~/.zshrc に追記します（macOS の既定シェル）。元に戻すには ~/.zshrc からこの行を削除します',
  cliHintBash:
    '~/.bashrc に追記します（多くの Linux ディストリビューションの既定シェル）。元に戻すには ~/.bashrc からこの行を削除します',
  cliHintPowershell:
    'Windows のユーザー環境変数に書き込み、PowerShell と cmd の両方から読み取れます。元に戻すには 1 行目の Key を $null に置き換えて実行します',
  cliHintCmd:
    'Windows のユーザー環境変数に書き込み、cmd と PowerShell の両方から読み取れます。元に戻すには「アカウントの環境変数を編集」で KIRO_API_KEY を削除します',
  cliNoteNonInteractive: 'API Key は非対話モード（{cmd}）のみ対応です。対話型チャットには引き続きブラウザでのログインが必要です',
  cliNoteLoggedIn:
    'すでに {login} でログインしている場合、CLI はログインセッションを優先し、この Key は使いません。{whoami} を実行すると現在有効な方式を確認できます',
  cliNotePlans: 'Kiro Pro、Pro+、Pro Max、Power のサブスクリプションでのみ利用でき、そのサブスクリプションのクレジットを消費します',
  cliNotePlaintext:
    'Key は上記の場所に平文で保存される長期有効な認証情報です。コードリポジトリにコミットしないでください。漏洩した場合は Kiro の Web コンソールで取り消してください',
  cliViewDocs: 'Kiro 公式ドキュメントを見る',
  cliWriteFailed: '書き込みに失敗しました：{error}',
  cliRemoveFailed: '削除に失敗しました：{error}',
  cliWrittenDone: '書き込みました。新しいターミナルを開けば kiro-cli をすぐに使えます',
  cliRemoved: 'KIRO_API_KEY を削除しました',
  cliCommandCopied: 'コマンドをコピーしました（完全な API Key を含みます）',

  // ============ KeyCard ============
  cardUpdatedAt: '使用量とクレジットの更新日時：{time}',
  cardNotSynced: '未同期',
  cardNoGatewayRequests: 'この Key はまだローカルゲートウェイ経由でリクエストを送信していません',
  cardRequestTip: '会話リクエスト {requests} 回：成功 {succeeded} / 失敗 {failed}',
  cardAuxRequestTip: 'ほかに補助リクエスト {aux} 回（/mcp、モデル一覧など）、失敗 {auxFailed} 回。成功率には含みません',
  cardCreditTip:
    'ゲートウェイ経由の累計消費 {amount}{unit}（サーバーの課金イベントより）\nクリックしてクレジット消費のグラフと明細を表示',
  cardEmail: 'メール：{email}',
  cardNote: 'メモ：{note}',
  cardTierUnknown: 'プラン不明',
  cardGroupTitle: 'グループ：{name}',
  cardRegionTip: '{region}。クリックしてリージョンを変更',
  cardUsageTip: 'クリックしてクレジットの推移を表示',
  cardUsage: '使用量',
  cardResetRemaining: '上限リセットまであと {days} 日',
  cardResetOn: '{date} にリセット',
  cardUsedTotal: '使用済み / 上限',
  cardSuccessRateTip: '全リクエストに占める 2xx レスポンスの割合。クリックして成功率のグラフを表示',
  cardRpmTip:
    '直近 1 分間にゲートウェイ経由で送信したリクエスト数（再起動でリセット）。クリックしてリクエスト数のグラフを表示',
  cardSyncTip: '使用量とクレジットを更新',
  cardTestTip: '疎通テスト（実際の会話を 1 回送信）',
  cardCopyTip: '完全な API Key をコピー',
  cardCliTip: 'この API Key で Kiro CLI に接続',

  // ============ GatewayHistoryModal ============
  historyTitle: 'ゲートウェイ呼び出し履歴',
  historyTitleWithLabel: 'ゲートウェイ呼び出し履歴 · {label}',
  historyColTime: '時刻（分単位）',
  historySucceeded: '成功',
  historyFailed: '失敗',
  historyChatRequests: '会話リクエスト',
  historySucceededFailed: '成功 / 失敗',
  historyTotalCredits: '累計クレジット',
  historyAvgActive: 'アクティブな分の平均',
  historyPerMinute: '回/分',
  historyLoading: '読み込み中…',
  historyEmpty: 'この Key はまだゲートウェイ経由の呼び出しがありません',
  historyTipRequests: 'リクエスト {requests} · 成功 {succeeded}',
  historyTipCredits: 'クレジット {credits}',
  historyResetTitle: 'この Key のゲートウェイ統計をクリア',
  historyResetContent:
    '累計のリクエスト数、成功率、クレジット消費と、すべての履歴グラフが同時に消去されます。この操作は元に戻せません。',
  historyResetDone: 'この Key のゲートウェイ統計をクリアしました',

  // ============ ApiKeyDetailDrawer ============
  detailTitle: 'API Key の詳細',
  detailRefreshUsage: '使用量を更新',
  detailTest: 'オンライン疎通テスト',
  detailWarning: 'API Key で Kiro 公式サービスを直接呼び出せます。他人と共有しないでください。',
  detailFullCredential: '完全な認証情報',
  detailBasicInfo: '基本情報',
  detailStatusError: '異常',
  detailStatusNormal: '正常',
  detailStatusUnchecked: '未確認',
  detailEdit: '変更',
  detailCreatedAt: '追加日時',
  detailLastSynced: '最終同期',
  detailSubscription: 'サブスクリプション',
  detailPlan: 'プラン',
  detailNextReset: '次回リセット',
  detailResetInDays: '（あと {days} 日）',
  detailCreditsUsage: 'クレジットと使用量',
  detailTotalCredits: '合計 {credits} Credits',
  detailBaseQuota: '基本上限',
  detailQuota: '上限',
  detailBonusQuota: 'ボーナス上限',
  detailBonusExpires: '（{date} に期限切れ）',
  detailRegionTitle: 'リージョンを変更',
  detailRegionWarning:
    'リージョンを変更すると、この Key のキャッシュ済みのサブスクリプション、上限、クレジット履歴が消去され、再同期が必要になります。',
  detailRegionRequired: 'リージョンを選択または入力してください',
  detailRegionChanged: 'リージョンを {region} に変更し、上限を再同期しました',
  detailSynced: 'サブスクリプションと上限を更新しました',
  detailKeyCopied: '完全な API Key をコピーしました',
  detailEmailCopied: 'メールアドレスをコピーしました',
  detailExported: 'エクスポートしました',

  // ============ ApiKeyFilterPanel ============
  filterMatched: '{count} 件の API Key が一致'
} satisfies Namespace<'keysUi'>

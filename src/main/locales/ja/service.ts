// 日本語 · service：账号与 API Key 服务、IPC 处理、表格导出、机器码、数据备份、网络检测
import type { MainNamespace } from '../types'
export default {
  // ============ 共通 ============
  listSeparator: '、',
  errorSeparator: '、',
  unknownError: '不明なエラー',

  // ============ API Key とゲートウェイ（keyService.ts） ============
  regionInvalid: 'リージョンの形式が無効です。小文字の英字、数字、ハイフンのみ使用できます',
  regionRequired: 'リージョンを指定してください',
  apiKeyPrefixInvalid: 'API Key は ksk_ で始まる必要があります',
  apiKeyFormatInvalid: 'API Key の形式が正しくありません',
  portInvalid: '{name} ポートは 1024–65535 の整数で指定してください',
  portsMustDiffer: 'KRS と CPS に同じポートは指定できません',
  endpointRepaired: 'Kiro IDE のエンドポイントが書き換えられたため、ローカルゲートウェイに自動で戻しました',
  apiKeyExists: 'この API Key はすでに存在します',
  apiKeyNotFound: 'この API Key が見つかりません',
  groupNotFound: 'このグループが見つかりません',
  activeKeyCannotTrash:
    '引き継ぎ中に使用している Key はゴミ箱に移動できません。先に別の Key を選択するか、引き継ぎを無効にしてください',
  activeKeyRegionChanged:
    '現在の Key のリージョンを {region} に変更しました。以降のゲートウェイリクエストにすぐ反映されます。上限を再同期してください',
  keyRegionChanged: 'リージョンを {region} に変更しました。この Key の上限を再同期してください',
  activeKeyCannotDelete:
    'この Key は引き継ぎ用に選択されています。先に別の Key を選択するか、引き継ぎを無効にしてください',
  gatewayNotEnabled: 'API Key ゲートウェイが無効です。ゲートウェイを有効にしてから切り替えてください',
  activeKeyUpdated: '引き継ぎ用の Key を更新しました。次のゲートウェイリクエストから新しい Key を使用します',
  apiKeyReplaced: 'API Key は削除されたか、置き換えられました',
  forcedPortsStillBusy:
    'Kiro IDE のエンドポイントを強制的に引き継ぎましたが、ポート {ports} はまだ使用中です。該当するプログラムを手動で終了してください',
  forcedStoppedGateways: '他のローカルゲートウェイ（ポート {ports}）を終了し、Kiro IDE のエンドポイントを強制的に引き継ぎました',
  forcedNoOtherGateway: 'Kiro IDE のエンドポイントを強制的に引き継ぎました。実行中の他のローカルゲートウェイは見つかりませんでした',
  addKeyBeforeEnable: '先に API Key を追加してから、ゲートウェイを有効にしてください',
  selectKeyBeforeEnable: '先に API Key を選択してから、ゲートウェイを有効にしてください',
  kiroIdeNotInstalled:
    'Kiro IDE のユーザーデータフォルダが見つかりません。先に Kiro IDE をインストールして一度起動してください',
  selectedKeyReplaced: '選択した API Key は削除されたか、置き換えられました。もう一度選択してください',
  takeoverEnabled: 'API Key 引き継ぎを有効にしました。エンドポイントを反映するには Kiro IDE を再起動してください',
  forcedNoteWithEnabled: '{note}。{opened}',
  takeoverDisabled:
    'API Key 引き継ぎを無効にし、現在の Key をクリアしました。公式サービスに戻すには Kiro IDE を再起動してください',
  disableBeforePortChange: '先に引き継ぎを無効にしてから、ポートを変更してください',
  gatewayConfigSaved: 'ゲートウェイの設定を保存しました',
  takeoverRestoreFailed: '前回の API Key 引き継ぎを復元できませんでした：{error}',

  // ============ アカウント：検証・更新・切り替え・Kiro CLI への書き込み（accountService.ts） ============
  refreshTokenMissing: 'Refresh Token がありません',
  idcClientRequired: 'IdC アカウントには Client ID と Client Secret の両方が必要です',
  oidcCredentialsMissing: 'OIDC の更新用認証情報（clientId / clientSecret）がありません',
  accountNoCredentials: 'アカウントに認証情報がありません',
  tokenRefreshFailed: 'Token の更新に失敗しました',
  tokenRefreshFailedWithReason: 'Token の更新に失敗しました：{error}',
  tokenExpiredRefreshFailed: 'Token の有効期限が切れており、更新にも失敗しました：{error}',
  syncSkipNotActive:
    'このアカウントは Kiro IDE で現在使用中のアカウントではないため、ディスクへの同期をスキップしました',
  syncSkipNoToken:
    'ローカルに kiro-auth-token.json が見つからない（IDE 未ログイン）ため、ディスクへの同期をスキップしました',
  syncFailed: 'ディスクへの同期に失敗しました：{error}',
  switchRefreshFailed:
    'Token の更新に失敗しました。Kiro IDE が強制ログアウトされないよう、切り替えを中止しました。原因：{error}',
  enterpriseArnFound: 'Enterprise アカウントの実際の profileArn を取得しました：{arn}',
  usageNoResult: '使用量 API から認識できる結果が返されませんでした',
  arnCandidateFailed: 'profileArn {arn} の検証に失敗しました。次の候補を試します',
  arnDefaultWritten: '実測で検証できなかったため、既定のルールで profileArn を書き込みました：{arn}',
  arnOmitted: '(書き込まない)',
  staleRegistrationsPruned: '古いクライアント登録ファイルを {count} 件削除しました',
  cliClientRequired: 'IdC / BuilderId アカウントを kiro-cli に書き込むには clientId と clientSecret が必要です',
  cliRefreshFailed:
    'Token の更新に失敗しました。kiro-cli に無効な認証情報が保存されないよう、書き込みを中止しました。原因：{error}',

  // ============ マシン ID（kiroMachineId.ts） ============
  sharedDeviceIdLabel: '共有 deviceid',
  machineIdFileLabel: 'machineid ファイル',
  machineIdWriteFailed: '{label} への書き込みに失敗しました：{error}',
  storageJsonInvalid: 'storage.json が有効な JSON ではないため、書き込みを中止しました。先にこのファイルを確認してください',
  sqliteUnsupported: '現在の実行環境は SQLite に対応していないため、state.vscdb を処理できません',
  registryWriteFailed: 'レジストリへの書き込みに失敗しました',
  closeIdeFailed: 'Kiro IDE を終了できませんでした。手動で終了してから再試行してください',
  kiroDataDirMissing: 'Kiro のデータフォルダが見つかりません。先に Kiro IDE をインストールして一度起動してください',
  noMachineIdBackup: 'バックアップがないため、復元できません',

  // ============ ネットワーク診断（networkCheck.ts） ============
  ipResponseUnrecognized: '{source} から認識できない応答が返されました',
  ipQueryFailed: 'IP の照会に失敗しました：{errors}',
  unknownSiteTarget: '不明なテスト対象です',
  siteTimeout: '接続がタイムアウトしました（{seconds}s）',

  // ============ データのインポート（dataBackup.ts） ============
  backupUnreadable: 'このファイルを読み込めません。有効な JSON ではないか、ファイルが破損しています',
  backupNotOurs: 'このファイルは Kiro Manager Lite でエクスポートしたデータファイルではありません',

  // ============ IPC：ダイアログとエラー（ipc.ts） ============
  userCancelled: 'ユーザーがキャンセルしました',
  noLocalKiroLogin: 'ローカルに Kiro のログイン状態がありません',
  cliRevealOutOfScope: 'kiro-cli のデータフォルダ内のファイルのみ表示できます',
  ssoRevealOutOfScope: 'Kiro SSO キャッシュフォルダ内の認証情報ファイルのみ表示できます',
  machineIdInRegistry: 'この項目はレジストリに保存されているため、対応するファイルはありません',
  unknownConfigFile: '不明な設定ファイルです',
  httpOnly: 'http/https のリンクのみ対応しています',
  nothingToZip: 'まとめる内容がありません',
  importJsonOnly: 'インポートできるのは .json データファイルのみです',
  pickImportFirst: '先にインポートするバックアップファイルを選択してください',
  exportLogTitle: 'ログをエクスポート',
  exportAccountsTitle: 'アカウントデータをエクスポート',
  exportZipTitle: 'ZIP ファイルをエクスポート',
  exportSheetTitle: '表をエクスポート',
  exportDataTitle: 'データをエクスポート',
  importDataTitle: 'データをインポート',
  filterLog: 'ログ',
  filterText: 'テキスト',
  filterExcel: 'Excel ブック',
  filterZip: 'ZIP ファイル',
  filterAllFiles: 'すべてのファイル',
  filterAppData: 'Kiro Manager Lite データ',
  dataProcessed: 'データの処理が完了しました',
  devRelaunchUnsupported:
    '開発モードでは自動で再起動できません（dev server はアプリと一緒に終了します）。npm run dev をもう一度実行してください。'
} satisfies MainNamespace<'service'>

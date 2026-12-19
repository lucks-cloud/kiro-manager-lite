// 日本語 · kiro：Kiro 相关能力：权限、对话、CLI 登录、进程控制、联网搜索、API Key、订阅、模型能力、网关统计等
import type { MainNamespace } from '../types'
export default {
  // ============ 共通 ============
  listSeparator: '、',
  errorSeparator: '、',
  unknownError: '不明なエラー',
  cancelled: 'キャンセルしました',
  noResponseBody: 'レスポンスボディなし',

  // ============ コマンドの自動承認：settings.json と permissions.yaml（kiroPermissions.ts） ============
  permissionsTrustedLabel: 'Kiro IDE の設定：kiroAgent.trustedCommands',
  permissionsDenylistNote: 'コマンド拒否リストにまだ {count} 件あり、許可より優先されます',
  permissionsIdeNotFound: 'Kiro IDE のユーザーデータフォルダが見つからないため、この項目をスキップしました',
  permissionsSettingsVerifyFailed: 'Kiro の設定を書き込んだ後の検証に失敗しました：{file}',
  permissionsJsonActive:
    '現在有効なのは permissions.json です。YAML を作成するとそちらが優先されるため、先にルールを手動で permissions.yaml に移行してください',
  permissionsYamlNoRules:
    'permissions.yaml に最上位の rules キーがなく形式を認識できないため、自動変更をスキップしました',
  permissionsYamlLabel: 'Kiro Agent の権限ルール：permissions.yaml',
  permissionsYamlDenyNote: '同じ設定に {caps} の deny ルールがあり、許可より優先されます',
  permissionsDenylistReason: 'kiroAgent.commandDenylist に拒否ルールが {count} 件あります（{items}）',
  permissionsYamlDenyReason: 'permissions.yaml に {caps} の deny ルールがあります',
  permissionsNothingWritable: '書き込める Kiro の設定がありません',
  permissionsWriteSettingsFailed: 'Kiro の設定の書き込みに失敗しました：{error}',
  permissionsWriteYamlFailed: 'permissions.yaml の書き込みに失敗しました：{error}',
  permissionsWriteNothing: 'Kiro の設定を 1 つも書き込めませんでした',

  // ============ チャットテストとモデル一覧（kiroChat.ts） ============
  chatAllArnRejected: 'すべての profileArn 候補が拒否されました',
  rawBodyTruncated: '{body}…（以降省略）',
  chatThinkingOnly: '思考内容 {count} 文字のみが返され、本文がありません',
  chatEmptyResponse:
    'API が空のレスポンスを返しました。アカウントにこのモデルの利用権限がない可能性があります',
  chatKeyEmptyResponse:
    'API が空のレスポンスを返しました。Key にこのモデルの利用権限がないか、上限に達している可能性があります',
  chatTestFailed: 'チャットテストに失敗しました',
  chatApiKeyInvalid: 'API Key の形式が無効です',

  // ============ Kiro IDE を開く / 閉じる / 再起動（kiroProcess.ts） ============
  ideBroughtToFront: 'Kiro IDE を前面に表示しました',
  ideStarted: 'Kiro IDE を起動しました',
  ideExecutableNotFound: 'Kiro IDE の実行ファイルが見つかりません。手動で開いてください',
  ideNotRunning: 'Kiro IDE は実行されていません',
  ideClosed: 'Kiro IDE を終了しました',
  ideCloseFailed: 'Kiro IDE を終了できませんでした。手動で終了してください',
  ideQuitFailed:
    'Kiro IDE を終了できませんでした。手動で閉じてから開き直してください。認証情報はすでにディスクに書き込まれています',
  ideClosedButNotFound: 'Kiro IDE を終了しましたが、実行ファイルが見つかりません。手動で開いてください',
  ideRestarted: 'Kiro IDE を再起動しました',

  // ============ Kiro CLI に認証情報を書き込む（kiroCliAuth.ts） ============
  cliDbNotFound:
    'kiro-cli のデータベースが見つかりません。先に kiro-cli をインストールし、少なくとも一度実行 / ログインしてください',
  cliKeychainWriteFailed: 'キーチェーン {service} への書き込みに失敗しました：{error}',
  cliBinaryNotFound: 'kiro-cli の実行ファイルが見つからないため、検証をスキップしました',
  cliWhoamiFailed: 'whoami の実行に失敗しました',
  cliSocialProviderUnsupported: 'ソーシャルログインは Github / Google のみ対応しています。受け取った値：{provider}',
  cliClientRequired: 'IdC / BuilderId アカウントを kiro-cli に書き込むには clientId と clientSecret が必要です',
  cliNoKeychain:
    'このプラットフォームではキーチェーンに書き込まず、data.sqlite3 のみに書き込みます（kiro-cli はここから読み込みます）',
  cliRecognizedAs: 'kiro-cli の認識結果：{type}',
  cliVerifyFailed: '検証に失敗しました：{error}',

  // ============ 環境変数 KIRO_API_KEY（kiroCliEnv.ts） ============
  cliEnvKeyInvalid: 'API Key の形式が正しくないため、書き込みませんでした',
  cliEnvPathChanged: 'シェルの設定ディレクトリが変更されました。以前の設定と記録は残っています。元のディレクトリ設定に戻してから削除してください。',
  cliEnvWindowsLocation: 'Windows のユーザー環境変数（PowerShell / cmd 共通）',

  // ============ ウェブ検索（kiroWebSearch.ts） ============
  searchQueryEmpty: '検索語が空です',
  mcpNotJson: 'MCP の応答が JSON ではありません：{body}',
  mcpToolFailed: 'MCP から web_search の実行に失敗したと返されました',
  mcpEmptyContent: 'MCP の応答内容が空です',
  mcpResultNotJson: 'MCP が返した検索結果が有効な JSON ではありません：{body}',
  searchFailed: '検索に失敗しました：{error}',

  // ============ サブスクリプション（kiroSubscription.ts） ============
  subscriptionNoAccessToken: 'アカウントに AccessToken がないため、サブスクリプションを照会できません',
  portalHomeFailed: 'ポータルのトップページを開けませんでした：HTTP {status}',
  portalNoCsrf: 'ポータルのトップページから CSRF token が返されませんでした。認証情報が無効になっている可能性があります',
  portalNoUserId: 'ポータルのトップページから UserId が発行されませんでした。認証情報が無効になっている可能性があります',
  subscriptionTypeMissing: 'サブスクリプションの種類が指定されていません',
  subscriptionAlreadyActive:
    'このアカウントにはすでにサブスクリプションがあるため、新しいサブスクリプションリンクを生成できません',
  subscriptionNoPaymentUrl: 'API から支払いリンクが返されませんでした',

  // ============ Kiro バージョンの機能チェック（kiroCapability.ts） ============
  capabilityNoInstallDir: 'Kiro のインストールフォルダが見つからないため、バージョンの機能チェックをスキップしました',
  capabilityNoExtension: 'kiro-agent 拡張機能のファイルが見つからないため、バージョンの機能チェックをスキップしました',
  capabilityNoOverride: '現在の Kiro は krsEndpoints / cpsEndpoints によるエンドポイントの上書きを読み込みません',
  capabilityNoOverrideVersion:
    '現在の Kiro {version} は krsEndpoints / cpsEndpoints によるエンドポイントの上書きを読み込みません',

  // ============ アカウントの認証情報で API Key を管理（kiroApiKey.ts） ============
  accountNoCredentials: 'アカウントに認証情報がありません',
  controlPlaneFailed: 'Kiro コントロールプレーンの呼び出しに失敗しました',
  apiKeyNameRequired: 'Key 名を入力してください',
  apiKeyNameTooLong: 'Key 名は 64 文字以内で入力してください',
  apiKeyNoRawKey:
    'アップストリームは成功を返しましたが、認識できる完全な API Key が含まれていません。しばらくしてから再試行してください',
  apiKeyPrefixOnly:
    'アップストリームから Key のプレフィックスのみが返され、完全な平文がありません。しばらくしてから再試行してください',
  apiKeyIdMissing: '削除する keyId が指定されていません',

  // ============ API Key ゲートウェイと IDE のエンドポイント（keyGateway.ts / kiroSettings.ts） ============
  gatewayNoApiKey: 'Key ゲートウェイ：API Key が設定されていません',
  gatewayListenFailed: '{label} の待ち受けに失敗しました：{error}',
  portsMustDiffer: 'KRS と CPS に同じポートは指定できません',
  endpointVerifyFailed: 'Kiro のエンドポイントを書き込んだ後の検証に失敗したため、元の設定に戻しました：{file}',
  gatewayTakenOver:
    'Kiro IDE は別のローカルゲートウェイに切り替えられています（{endpoints}）。先に別のローカルゲートウェイや同種のツールを終了してください。',
  gatewayPortInUse: 'ポート {port} は別のプログラムまたはローカルゲートウェイが使用しています',
  gatewayCurrentKiro: '現在の Kiro のバージョン',
  gatewayUnsupported:
    '{label} を検出しました。このバージョンはローカルゲートウェイに対応していません。Kiro を 0.12.xxx 以降にアップグレードしてからご利用ください。',

  // ============ ローカルの Kiro IDE 認証情報を読み込む（kiroAuth.ts） ============
  localTokenMissing:
    'kiro-auth-token.json が見つからないか、refreshToken がありません。先に Kiro IDE でログインしてください',
  localRegistrationMissing:
    'クライアント登録ファイルが見つかりません。Kiro IDE でログインが完了していることを確認してください'
} satisfies MainNamespace<'kiro'>

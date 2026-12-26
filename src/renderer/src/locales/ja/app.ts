// 日本語 · app：应用外壳与杂项：导航、标题栏、路由标题、主页、关于页、App.tsx、utils/、hooks/、stores/update 与 refreshLog
import type { Namespace } from '../types'
export default {
  // ナビゲーションとルートタイトル
  navHome: 'ホーム',
  navAccounts: 'アカウント管理',
  navAccountsCount: 'アカウント管理（{count} 件）',
  navKeys: 'API Key 管理',
  navKeysCount: 'API Key 管理（{count} 件）',
  navProxy: 'LLM ゲートウェイ',
  navProxyLocal: 'ローカルプロキシ',
  navProxyRelay: 'API プロキシ',
  navTools: 'ツール',
  navLogs: 'ログ',
  navSettings: '設定',
  navAbout: 'このアプリについて',
  themeLightMode: 'ライトモード',
  themeDarkMode: 'ダークモード',
  backHome: 'ホームに戻る',
  newVersionBadge: '更新あり',
  sidebarExpand: 'サイドバーを展開',
  sidebarCollapse: 'サイドバーを折りたたむ',

  // タイトルバー：バックグラウンドタスク
  taskImportValidation: '一括インポートを検証中',
  taskKeyRefresh: 'アカウントのトークンを更新中',
  taskUsageRefresh: 'アカウントの使用量とクレジットを更新中',
  taskFullRefresh: 'アカウントのトークンとクレジットを更新中',
  taskApiKeyUsageRefresh: 'API Key の使用量を更新中',
  taskViewResult: '今回の更新結果を表示',
  taskAborting: '停止中…',
  taskAbort: '停止',
  abortRefreshTitle: '今回の更新を停止しますか？',
  abortRefreshContent:
    '{task}、{done}/{total} 完了。停止すると残りのアカウントは今回更新されません。更新済みの結果は保持されます。',
  abortKeyRefreshTitle: '今回の API Key 更新を停止しますか？',
  abortKeyRefreshContent:
    '{done}/{total} 完了。停止すると残りの API Key は今回更新されません。更新済みの結果は保持されます。',

  // タイトルバー：現在のアカウント / API Key
  viewAccountDetail: 'クリックしてアカウントの詳細を表示',
  ideAccount: 'IDE：{account}',
  ideNoMatch: 'IDE に一致するアカウントがありません',
  cliAccount: 'Kiro CLI：{account}',
  cliNoMatch: 'Kiro CLI に一致するアカウントがありません',
  crewDetecting: 'Kiro Crew のログイン状態を確認中…',
  crewNoMatch: 'Kiro Crew に一致するアカウントがありません',
  crewDetectionUnavailable: 'Kiro Crew のログイン状態を確認できません',
  crewAccount: 'Kiro Crew：{account}',
  crewCliAccount: 'Kiro Crew（CLI 経由）：{account}',
  redetect: '再検出',
  currentApiKey: '現在の API Key：{key}',
  gatewayDetecting: 'API Key ゲートウェイを確認中',
  currentApiKeyPending: '現在の API Key：{key}（IDE のリクエストで確認待ち）',
  gatewayNoKey: 'ゲートウェイが IDE を引き継ぎましたが、API Key が選択されていません',
  selectedKeyTakeoverError: '選択中の API Key：{key}。IDE の引き継ぎ状態に異常があります',
  gatewayNotTakenOver: 'API Key ゲートウェイはオンですが、IDE のエンドポイントが引き継がれていません',
  gatewayOff: 'API Key ゲートウェイはオフです',

  // App.tsx：終了の確認
  quitTitle: 'Kiro Manager Lite を終了',
  quitContent: '終了すると自動更新と IDE の自動延長が停止し、トレイアイコンも閉じます。',
  quitOk: '終了',

  // utils/format
  never: '未更新',
  statusNormal: '正常',
  statusExpired: '期限切れ',
  statusError: '異常',
  statusBanned: '利用停止',
  statusUnchecked: '未確認',

  // utils/ui
  labelValue: '{label}：{value}',
  confirmDeleteOk: '削除する',
  moveToTrash: 'ゴミ箱に移動',
  useApiKeyTitle: 'この API Key を使用（現在のキーに設定）',
  useApiKeyContent: '{label} を使用し、現在の API Key に設定しますか？',
  useApiKeyOk: '現在のキーに設定',

  // utils/tray
  tokenMinutesLeft: '残り {count} 分',
  tokenHoursLeft: '残り {count} 時間',
  trayNoActive: 'ログイン中のアカウントがありません',
  trayRefreshed: '現在のアカウント情報を更新しました',
  refreshFailed: '更新に失敗しました',
  trayNoUsable: '切り替え可能な正常なアカウントがありません',
  trayNoOther: '切り替え可能な他のアカウントがありません',
  traySwitched: '{email} に切り替えました。Kiro IDE を再起動すると反映されます',
  switchFailed: '切り替えに失敗しました',

  // utils/groups・batchRun・batchQuery・freshAccount
  groupNameEmpty: 'グループ名を入力してください',
  groupNameExists: 'グループ「{name}」は既に存在します',
  batchAborted: '中止しました',
  batchAborting: '中止しています。実行中のリクエストが戻るのを待っています…',
  batchQueryResult: '{count} 件のキーワードを一括検索：{hits} 件ヒット',
  batchQueryResultMissing: '{count} 件のキーワードを一括検索：{hits} 件ヒット、{missing} 件見つかりません',
  refreshTokenFailed: 'トークンの更新に失敗しました：{error}',

  // utils/appInfo
  appTagline:
    'Kiro マルチアカウント / API Key 管理 · Kiro IDE / CLI / Crew へのクイックログイン · ローカルプロキシとクライアント連携 · ローカルゲートウェイと呼び出し統計 · トークン/クレジットの自動更新 · ツール · 内蔵プライベートブラウザ · トレイ常駐',

  // utils/listSort
  sortCreatedAt: '追加日時',
  sortEmail: 'メール（アルファベット順）',
  sortUsage: '使用率',
  sortUsedCredits: '使用クレジット',
  sortRemainingCredits: '残りクレジット',
  sortRecent30: '直近 30 分のクレジット使用量',
  sortRecent60: '直近 1 時間のクレジット使用量',
  sortRecentDay: '直近 24 時間のクレジット使用量',
  sortReset: 'リセットまでの日数',
  sortToken: 'Token 有効期限',
  sortDesc: '降順',
  sortAsc: '昇順',
  sortLabel: '{field}・{dir}',

  // hooks/useChatTest
  chatTestDefaultPrompt: 'あなたの具体的なモデル名と、現在の正確な時刻を出力してください！',
  chatTestInputRequired: '送信する内容を入力してください',
  chatTestModelRequired: 'モデルを選択してください',
  chatTestFirstByte: '初回応答 {ms} ms',
  chatTestTotalTime: '合計 {ms} ms',
  chatTestChars: '計 {count} 文字',
  chatTestThinkingChars: '思考 {count} 文字',

  // hooks/useListSelection
  batchScopeSuffix: '（{count} 件）',

  // ホーム
  homeWelcome: '{greeting}、Kiro Manager Lite へようこそ',
  greetNight: '夜も更けました',
  greetMorning: 'おはようございます',
  greetForenoon: 'おはようございます',
  greetNoon: 'こんにちは',
  greetAfternoon: 'こんにちは',
  greetEvening: 'こんばんは',
  homeStatTotal: '認証情報の合計',
  homeStatAccounts: 'アカウント数',
  homeStatKeys: 'API Key 数',
  homeAccountQuota: 'アカウントの上限統計',
  homeKeyQuota: 'API Key の上限統計',
  quotaNounAccount: 'アカウント',
  quotaNounKey: 'API Key',
  homeInUse: '使用中',
  homeCardKeyTitle: 'Kiro API Key ゲートウェイ',
  homeIdeEmpty: 'Kiro IDE には管理対象のアカウントでログインしていません',
  homeCliEmpty: 'Kiro CLI は管理対象のアカウントでログインしていません',
  homeCrewEmpty: 'Kiro Crew は管理対象のアカウントでログインしていません',
  homeKeyEmpty: 'ローカルゲートウェイがオフか、API Key がまだ選択されていません',
  goAccounts: 'アカウント管理へ',
  goKeys: 'API Key 管理へ',
  tokenUnknown: 'Token 不明',
  tokenExpired: 'Token 期限切れ',
  tokenMinutes: 'Token 残り {count} 分',
  tokenHours: 'Token 残り {count} 時間',
  groupTagTitle: 'グループ：{name}',
  ideInUse: 'IDE で使用中',
  cliInUse: 'CLI で使用中',
  crewInUse: 'Crew で使用中',
  crewViaCli: 'Crew（CLI 経由）',
  gatewayInUse: 'ゲートウェイで使用中',
  usageUpdatedAt: '使用量とクレジットの更新：{time}',
  subscriptionDaysLeft: 'サブスクリプション残り {days} 日',
  tierUnknown: 'プラン不明',
  notSynced: '未同期',
  quotaResetInDays: '上限は {days} 日後にリセット',
  quotaResetUnknown: 'リセット日時不明',
  homeCardViewDetail: '{name} の詳細を表示',
  homeCardNote: 'メモ：{note}',
  quotaBasedOn: '有効な{noun} {count} 件に基づく',
  quotaTotal: '総上限',
  quotaUsed: '使用済み',
  quotaAvailable: '利用可能',
  quotaUsageRate: '使用率',
  quotaProgress: '全体の使用状況',
  quotaOverWarning:
    '{count} 件の{noun}で使用クレジットが現在の上限を超えています（合計 {excess}）。多くはプランのダウングレードによるもので、利用可能な上限は 0 として計算します',
  quotaEmpty: '上限のある{noun}はまだありません',

  // このアプリについて
  aboutVersion: 'バージョン {version}',
  aboutCheckUpdate: 'アップデートを確認',
  aboutChangelog: '更新履歴',
  aboutJumpVersion: 'バージョンに移動',
  aboutChangelogFailed: '更新履歴を読み込めませんでした',
  aboutJoinGroup: 'コミュニティに参加',
  aboutVersionInfo: 'バージョン情報',
  aboutAppVersion: 'アプリのバージョン',
  aboutPlatform: 'プラットフォーム',
  aboutTechStack: '技術スタック',
  aboutIntroTitle: 'このアプリについて',
  aboutSummary:
    'Kiro Manager Lite では、複数の Kiro アカウントと API キーをまとめて管理できます。Kiro IDE、CLI、Crew でアカウントを切り替えたり、クレジット使用量やモデルの呼び出し履歴を確認したりできます。',
  aboutIntroText:
    'Electron ベースのデスクトップアプリで、Windows、macOS、Linux に対応しています。画面の開発には React、TypeScript、Ant Design を使用しています。',
  aboutDataPrivacy:
    'アカウントの認証情報と API キーは端末に暗号化して保存します。クラウド転送を有効にした場合も通信は暗号化されます。中継は二重の TLS、直結はサーバーの公開鍵で確立した AES-256-GCM のセッション鍵を使用します。',
  aboutFeatures: '主な機能',
  colon: '：',
  featureAccountsName: 'マルチアカウント管理',
  featureAccountsDesc:
    'Google / GitHub / Builder ID / Enterprise SSO のオンラインログイン、OIDC 認証情報、ローカルのログイン状態の読み込みという 5 つの追加方法。検索、多条件フィルター（総クレジットと残りクレジットを含む）、並べ替えと一括操作は、数千件のアカウントでも快適です',
  featureKeysName: 'API Key 管理',
  featureKeysDesc:
    'ksk_ で始まる Kiro API Key を管理し、リージョン別の上限同期、疎通テスト、クレジット履歴の確認が可能。アカウントの認証情報から API Key を直接発行でき、一括生成にも対応',
  featureGroupsName: 'グループと表示',
  featureGroupsDesc:
    'アカウントと API Key で共通のカスタムグループを使用。カード、コンパクトカード、リストの 3 つの表示を切り替えられ、選択は保存されます',
  featureQuickLoginName: 'クイックログイン',
  featureQuickLoginDesc:
    'ワンクリックでアカウントを Kiro IDE に書き込み（保存前に profileArn を実際に検証し、IDE の自動再起動も可能）。Kiro CLI と Kiro Crew にもワンクリックでログインでき、ログイン前にローカルのインストール状況を確認します',
  featureRefreshName: '更新と自動延長',
  featureRefreshDesc:
    'トークンとクレジットはそれぞれのスケジュールで自動更新。IDE の現在のアカウントの Token は期限切れ前に自動で延長して保存し、ログアウトを防ぎます',
  featureChatTestName: 'ストリーミング疎通テスト',
  featureChatTestDesc:
    '実際の会話で疎通テスト。モデルは検索でき、推論レベルはサブメニューで選択可能。公式に送った各リクエストと生のレスポンスを確認できます',
  featureSubscriptionName: 'サブスクリプションと公式サイト',
  featureSubscriptionDesc:
    'サブスクリプションの状態と申し込み可能なプランの確認、Stripe の請求ページを開く、サブスクリプションリンクの一括生成。内蔵プライベートブラウザでログイン不要で Kiro 公式サイトの管理画面に入れます',
  featureProxyName: 'ローカルプロキシ',
  featureProxyDesc:
    'アカウントプールまたは API Key プールを OpenAI / Anthropic / Gemini 互換 API に変換。ラウンドロビン選択、失敗時の別アカウントでの再試行、ウェブ検索の代行に対応し、リクエストログとキーごとの使用量統計付き',
  featureClientsName: 'クライアント連携',
  featureClientsDesc:
    'Claude Code、Codex、Cursor、VS Code など 12 種類の CLI・デスクトップクライアントにワンクリックで設定を書き込み。書き込み前に完全バックアップし、ワンクリックで復元できます',
  featureGatewayName: 'ローカルゲートウェイ',
  featureGatewayDesc:
    'Kiro IDE の AI リクエストを指定した API Key に引き継ぎ、実行中もいつでもキーを切り替え可能。実際のリクエストからリクエスト数、成功率、クレジットを集計し、呼び出し履歴も確認できます。エラー時の自動継続もオプションで、ステータスコード・回数・間隔に応じて再試行します',
  featureUsageName: '使用量と履歴',
  featureUsageDesc: '更新ごとのクレジットの変化を記録し、推移グラフ、明細表、Excel エクスポートに対応',
  featureImportExportName: 'インポート / エクスポート',
  featureImportExportDesc:
    'カード形式、JSON、CSV、TXT を相互変換。複数ファイルの一括インポートや、分割して圧縮ファイルへのエクスポートが可能',
  featureToolsName: 'ツール',
  featureToolsDesc:
    'AI 操作の自動承認、マシン ID のリセットと復元、Kiro UA ヘッダーのバージョン（公式の実際の組み合わせで Kiro IDE / AWS SDK のバージョンを切り替え）、送信先ドメインの統計、送信元 IP とサイト接続の確認',
  featurePrivacyName: 'プライバシーマスク',
  featurePrivacyDesc:
    'メール、ニックネーム、API Key、メモ、グループタグをワンクリックで隠せます。アカウントと API Key でマスクする項目を個別に選べるので、スクリーンショットや録画も安心',
  featureLogsName: 'ログ',
  featureLogsDesc: 'メインプロセスと画面のログを同じタイムラインに表示し、レベル・分類・キーワード・時間で絞り込んでエクスポート可能',
  featureSettingsName: 'カスタマイズ',
  featureSettingsDesc:
    'テーマとアクセントカラー、左右 / 上下レイアウト、コントロールサイズ、ネットワークプロキシ（HTTP / SOCKS5）、内蔵ブラウザの地域、定期バックアップと初期化',
  featureUpdateName: 'アプリ内アップデート',
  featureUpdateDesc:
    '新しいバージョンをアプリ内で直接ダウンロードし、SHA-256 を検証してインストール。ダウンロードの進行状況を表示し、いつでもキャンセル可能',
  featureDesktopName: 'デスクトップ体験',
  featureDesktopDesc:
    'システムトレイに常駐（現在のアカウントの確認、更新、切り替え）、閉じるときの動作を設定可能、カスタムプロトコルでの起動、多重起動の防止',
  aboutAuthor: '作者',
  aboutAuthorAvatar: '作者のアバター',
  aboutGithubHome: 'GitHub プロフィール',
  aboutSponsor: '支援する',
  aboutSponsorText:
    '本プロジェクトは無料のオープンソースです。役に立ったら、作者にコーヒーを一杯ごちそうしてください。もちろん任意です。',
  sponsorWechat: 'WeChat',
  sponsorAlipay: 'Alipay',
  aboutSponsorQrAlt: '{name} の送金用 QR コード',
  aboutCredits: '謝辞とライセンス',
  aboutCreditsText:
    '本プロジェクトは AGPL-3.0 ライセンスのオープンソースです。先行して取り組んだ以下のオープンソースプロジェクトに感謝します。本プロジェクトはそれらを学び、参考にし、再実装しています：',
  creditAccountManager: 'Kiro マルチアカウントマネージャー。本プロジェクトのアカウント管理 API 実装の元になっています（AGPL-3.0）',
  creditKiroGo: 'Kiro アカウントを OpenAI / Anthropic 互換 API に変換する Go サービス',
  creditKiroRs: 'Rust で書かれた Anthropic Claude API 互換プロキシ。リクエストを Kiro API に変換します',
  creditNewApi: 'モデル、アプリ、エージェントをつなぐ AI ゲートウェイ',
  creditSub2api: 'サブスクリプションの割り当てを配分・管理する AI API ゲートウェイプラットフォーム',
  creditKiro: 'Kiro 公式リポジトリ',
  aboutCheckEmpty: '有効なバージョン確認結果を受け取れませんでした。しばらくしてから再試行してください',
  aboutChecking: 'アップデートを確認中',
  aboutCheckingDetail: 'GitHub に接続して最新バージョンを取得しています。しばらくお待ちください…',
  aboutCheckFailed: 'アップデートの確認に失敗しました',
  aboutCheckFailedDetail: 'しばらくしてから再試行するか、プロジェクトページから最新バージョンを手動でダウンロードしてください。',
  aboutUpToDate: '最新バージョンです',
  aboutCurrentVersion: '現在のバージョン v{version}',
  aboutCheckingFooter: '確認中です。閉じないでください…',
  aboutRecheck: '再確認',
  aboutManualUpdate: '手動でアップデート',
  aboutGotIt: 'OK',
  aboutGroupTitle: 'ユーザーコミュニティ',
  aboutGroupQrAlt: 'QQ グループの QR コード',
  aboutGroupTip: 'QQ でスキャンしてグループに参加'
} satisfies Namespace<'app'>

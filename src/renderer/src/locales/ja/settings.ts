// 日本語 · settings：設定画面 views/SettingsView.tsx
import type { Namespace } from '../types'
export default {
  appearanceTitle: 'インターフェースと表示',
  language: '表示言語',
  languageSystem: 'システムに従う（{name}）',
  languageHint:
    '切り替えるとすぐに反映されます。「システムに従う」は OS の優先言語を使い、一覧にない場合は English になります',

  // インターフェースと表示
  themeMode: 'テーマ',
  themeAuto: '自動',
  themeLight: 'ライト',
  themeDark: 'ダーク',
  themeModeHint: '画面のテーマを選択します。「自動」はシステムのライト / ダークに合わせて切り替わります',
  primaryColor: 'テーマカラー',
  colorViolet: '菫色',
  colorSkyBlue: '空色',
  colorCyan: '青碧色',
  colorEmerald: '翡翠色',
  colorAmber: '琥珀色',
  colorSakura: '桜色',
  colorVermilion: '朱色',
  primaryColorHint: 'ボタン、リンク、選択状態に使うアクセントカラーを選択します',
  layoutMode: 'レイアウト',
  layoutSide: 'サイドバー',
  layoutTop: 'トップバー',
  layoutModeHint:
    'サイドバーはナビゲーションを左側に、トップバーはウィンドウ上部に配置し、コンテンツ領域が広くなります',
  fontMode: 'フォント',
  fontSans: 'ゴシック体',
  fontSerif: '明朝体',
  radiusMode: '角の丸み',
  componentSize: 'コントロールサイズ',
  sizeDefault: '標準',
  sizeLarge: '大',
  privacyMode: 'プライバシーマスク',
  privacyModeHint: '一覧と詳細でメールアドレス、ニックネーム、API Key などの個人情報を隠します',
  usagePrecision: 'クレジット小数 2 桁',

  // 自動更新の次回実行
  nextRefreshOff: 'オフ（自動実行されません）',
  nextRefreshRunning: '今回の処理を実行中…',
  countdownMinutes: '{minutes} 分 {seconds} 秒後',
  countdownSeconds: '{seconds} 秒後',
  nextRefreshAt: '次回更新 {time}（{countdown}）',

  // アカウントと API Key の更新で共通
  taskManager: 'タスク管理',
  autoRefreshUsage: '使用量の自動更新',
  skipExhausted: '使い切り後スキップ',
  autoRefreshTrashed: 'ゴミ箱内の自動更新',
  autoRefreshTrashedHint: '上の対応する自動更新もオンにしてください。手動更新には影響しません。',
  creditUsageLabel: 'クレジット使用量',
  usageApi: '使用量 API',
  usageApiRest: 'REST（q.*.amazonaws.com）',
  usageApiRestRecommended: 'REST（q.*.amazonaws.com、推奨）',
  usageApiCbor: 'CBOR（app.kiro.dev ポータル）',
  usageApiManagementRecommended: '管理 API（management.*.kiro.dev、推奨）',
  usageRefreshInterval: '使用量の更新間隔',
  concurrency: '同時実行数',
  throttle: 'レート制限',
  throttleRule: '{count} 更新するごとに {wait} 待機してから続行',
  throttleCountUnit: '件',
  throttleHint: '待機を 0 にすると制限しません',
  confirmBeforeDelete: '削除前に確認',

  // アカウントの更新
  accountRefreshTitle: 'アカウントの更新',
  autoRefreshKey: 'トークンの自動更新',
  autoRefreshKeyHint:
    '30 分以内に期限切れになるアカウントだけを更新し、Refresh Token の無駄なローテーションを避けます',
  proactiveRenewal: 'IDE の事前更新',
  proactiveRenewalHint:
    'IDE で有効なアカウントの token が残り ~15 分になったら先回りして refresh し、Kiro IDE が自分で refresh しないようにします',
  autoRefreshUsageHint:
    '下の使用量の更新間隔と同時実行数に従い、アカウントのクレジット使用量とサブスクリプション情報を定期的に取得します',
  refreshKeyLabel: 'トークン',
  skipExhaustedCredits: 'クレジット残量',
  skipExhaustedHint:
    'クレジットを使い切ったアカウントはオンにした項目を更新せず、上限のリセット時刻に自動で再開します。IDE の現在のアカウントのトークンは通常どおり更新します',
  keyRefreshInterval: 'トークンの更新間隔',
  keyRefreshIntervalHint: '期限切れ間近のトークンを確認する間隔',
  usageRefreshIntervalHint: 'クレジット使用量とサブスクリプション情報を取得する間隔',
  concurrencyHint: '同時実行数が多すぎるとレート制限を受けやすくなります',
  accountTipScope:
    'トークンの自動更新は 30 分以内に期限切れになるアカウントだけが対象です。使用量の自動更新では、停止中のアカウントや認証情報が無効なアカウントをスキップします。どちらも最も長く確認していないアカウントから順に更新し、ペースは同時実行数と上のレート制限で決まります。',
  accountTipSkipExhausted:
    '「使い切り後スキップ」の「トークン」「クレジット残量」の 2 つのスイッチは、自動更新とアカウント未選択時の一括更新に適用され、使用済みクレジットが上限に達し、まだリセット時刻になっていないアカウントだけが対象です。超過課金を有効にしたアカウントは使い切った扱いになりません。両方オンの場合、これらのアカウントは丸ごとスキップされます。「トークンとクレジット」をまとめて更新するときに片方だけオンなら、もう片方だけを更新します。選択したアカウントの更新やカード上の個別更新は影響を受けないため、サブスクリプションのアップグレードや上限の追加後は手動で一度更新してください。',
  accountTipIdeAccount:
    'IDE に現在ログインしているアカウントには「使い切り後スキップ」の「トークン」スイッチは適用されません。保存済みの認証情報が無効にならないよう、通常どおり更新されます。クレジット使用量だけを更新する場合も、照会時に期限切れのトークンを一度だけ自動更新することがあります。',
  accountTipLanes:
    'トークンの更新と使用量の更新は別々のレーンでそれぞれ計時され、同時に実行できます。同じアカウントが両方から同時に更新されることはありません。',
  accountTipManyAccounts:
    'アカウントが多い場合は使用量の更新間隔を長めにしてください。使用量の一括取得のリクエスト数はアカウント数に比例して増えます。',
  accountTipStartup:
    '起動時に前回の更新から間隔以上が経過していれば、すぐに更新を開始します。進捗とレート制限の待機カウントダウンは上部の進捗バーに表示され、いつでも停止できます。',
  accountTipOverlap:
    '使用量の更新時刻に前回の使用量更新（自動または手動）がまだ終わっていない場合、今回はスキップして次の間隔に繰り延べるため、2 回が重なることはありません。トークンの更新時刻に前回のトークン更新がまだ終わっていない場合は、終わり次第すぐに実行します。',
  accountTipThrottle:
    'レート制限は手動・自動のトークン更新と使用量更新のどちらにも適用され、同時実行数とは無関係です。設定した件数に達したら、処理中のリクエストがすべて戻るのを待ってから一時停止します。カウントは実行ごとに独立しています。',
  accountTipMissedRounds:
    'ウィンドウをトレイに最小化している間や、スリープから復帰した後に逃した回は自動で実行されるため、ウィンドウを開き直す必要はありません。',
  accountTipProactiveRenewal:
    '事前更新は IDE で現在有効な 1 つのアカウントだけにタイマーを保持し、更新に成功するとディスクに書き戻して画面を更新します。そのアカウントが IDE の現在のアカウントでなくなると自動で停止し、IDE 自身に任せます。',

  // API Key の更新
  apiKeyRefreshTitle: 'API Key の更新',
  apiKeyAutoRefreshUsageHint:
    'API Key のサブスクリプション種別とクレジット使用量を定期的に同期します（既定でオン）',
  apiKeySkipExhaustedHint:
    'クレジットを使い切った API Key は使用量を更新せず、上限のリセット時刻に自動で再開します',
  apiKeyUsageRefreshIntervalHint: '既定では 5 分ごとに同期します',
  apiKeyConcurrencyHint:
    '1 バッチで同時に同期する API Key の数です。多すぎるとレート制限を受けやすくなります',
  apiKeyConfirmBeforeDeleteHint: 'API Key を削除する前に確認ダイアログを表示します',
  apiKeyTipStartup:
    '初めてオンにしたときや、前回の同期から間隔以上が経過しているときは、アプリ起動後に自動で 1 回実行します。進捗と待機カウントダウンは上部の進捗バーに表示され、いつでも停止できます。',
  apiKeyTipOrder: '自動同期は最も長く確認していない Key から順に更新し、認証情報が無効なものはスキップします。',
  apiKeyTipUsageApi:
    '3 つの使用量 API が返すのは同じ上限です。管理 API は Kiro IDE が API Key を使うときの API で、既定ではこれを使います。REST は Key のあるリージョンしか照会できず、CBOR は Web ポータル経由です。REST または CBOR を選んだ場合、API に拒否されると（400 / 401 / 403）自動で管理 API に切り替えて再照会します。',
  apiKeyTipSkipExhausted:
    '「使い切り後スキップ」は自動同期、未選択時の一括更新に適用され、使用済みクレジットが上限に達し、まだリセット時刻になっていない Key をスキップします。選択した Key の更新やカード上の個別更新は影響を受けないため、サブスクリプションのアップグレードや上限の追加後は手動で一度更新してください。',
  apiKeyTipThrottle:
    'レート制限は手動・自動の同期のどちらにも適用され、同時実行数とは無関係です。設定した件数に達したら、処理中のリクエストがすべて戻るのを待ってから一時停止します。実行時刻に前回がまだ終わっていない場合は今回をスキップし、次の間隔に繰り延べます。',
  apiKeyTipMissedRounds:
    'ウィンドウをトレイに最小化している間や、スリープから復帰した後に逃した回は自動で実行されます。',
  apiKeyTipFailure: '同期に失敗しても前回成功時のサブスクリプションと上限は保持され、エラー状態だけが更新されます。',

  // ネットワークプロキシ
  proxyTitle: 'ネットワークプロキシ',
  proxyEnabled: 'プロキシを使用',
  proxyUrl: 'プロキシアドレス',
  proxySaved: 'プロキシアドレスを保存しました',
  testConnection: '接続テスト',
  proxySaveFailed: 'プロキシアドレスを保存できませんでした。もう一度お試しください。',
  proxyTestTitle: 'プロキシ接続テスト',
  proxyTestHint: '保存済みのプロキシのみを使用します。プロキシのオン・オフは変更されません。',
  proxyTimeout: '自動で1回再試行しましたが、再びタイムアウトしました',
  proxyIpRateLimited: 'テストサイトのリクエスト上限に達しました',
  proxyIpForbidden: 'テストサイトがアクセスを拒否しました',
  proxyTipFormat:
    'http / https / socks5 / socks5h に対応し、ユーザー名とパスワードも指定できます（例：socks5h://ユーザー名:パスワード@ホスト:ポート）。プロトコルを省略すると http として扱います（例：127.0.0.1:7890）。',
  proxyTipProxied:
    'プロキシを経由するリクエスト：アカウントのトークン更新、クレジット使用量とサブスクリプションの照会、オンラインログイン、アカウントと API Key の疎通テスト対話、API Key の使用量同期、API Key の申請、ローカルプロキシから上流への転送、Web 検索、ネットワーク診断、アプリ更新の確認とダウンロード。',
  proxyTipDirect: 'API Key ゲートウェイはチャットを直接上流に送信します。モデル一覧の取得はクラウド設定に従います。内蔵ブラウザはシステムプロキシを使用します。',
  proxyTipFallback:
    'スイッチがオフ、またはアドレスが空の場合、API リクエストには環境変数 HTTPS_PROXY / HTTP_PROXY を使い、どちらもなければ直接接続します。',
  proxyTipSocks:
    'socks5 と socks5h の動作は同じで、接続先ドメインはすべてプロキシ側で名前解決し、ローカルでは DNS 照会を行いません。ユーザー名やパスワードに @ : / などの特殊文字が含まれる場合は、先に URL エンコードしてください（例：@ は %40）。',
  proxyTipApply:
    '保存するとすぐに反映され、再起動は不要です。実際の出口 IP は「ツール → ネットワーク診断」で確認できます。',

  cloudTitle: 'クラウド経由の利用可能モデルの照会と疎通テスト用チャット',
  cloudEnabled: 'クラウドを有効化',
  cloudConfirmTitle: '有効にする前に',
  cloudAcknowledge: '確認して有効化',
  cloudScope: '下記のクラウドを使うのはモデル取得とアプリ内の疎通テスト画面でのチャットのみです。アカウントや API Key は、この端末での認証後に利用可能なモデルを自動取得します。',
  cloudReconfirm: '現在の URL を編集または削除すると中継は無効になります。再度有効にするときに URL とモードを確認してください。',
  cloudToggleFailed: 'クラウド設定を変更できませんでした。現在の URL を確認して再試行してください。',
  cloudUrl: 'クラウド URL',
  cloudInvalid: 'HTTPS の URL を入力してください。ポートは指定できますが、認証情報、パス、パラメーターは含めないでください。',
  cloudSaved: 'クラウド URL を保存しました',
  cloudSaveFailed: 'クラウド URL を保存できませんでした',
  cloudConnected: 'クラウド経由で Kiro に接続しました（{ms} ミリ秒）',
  cloudFailed: 'Kiro に接続できません。ネットワークを確認するか、別の URL をお試しください。',
  cloudAddressCheckFailed: 'URL の検証に失敗しました。この URL に中継サービスまたは直接接続サービスが正しくデプロイされているか確認してください。',
  cloudOfficial: '公式',
  cloudRelay: '中継',
  cloudDirect: '直結',
  cloudRelayHint: '中継は二重の TLS を使用します。アプリは HTTPS で中継サーバーに接続し、トンネル内で Kiro または AWS と直接 TLS 接続を確立します。中継サーバーは暗号化されたデータを転送するだけです。',
  cloudDirectHint: '直結では HTTPS と AES-256-GCM を使用します。サーバーはリクエストを復号し、トークン、API Key、テストの会話を読み取れます。信頼できるサービスのみを使用してください。',
  cloudCustom: 'カスタム',
  cloudAdd: 'クラウド URL を追加',
  cloudEdit: 'クラウド URL を編集',
  cloudEditHint: '接続テストに成功した場合のみ元の URL を新しい URL に置き換えます。',
  cloudDelete: 'クラウド URL を削除',
  cloudDeleteConfirm: 'カスタム URL {url} を削除しますか？',
  cloudDeleteActive: 'この URL は使用中です。削除するとクラウドが無効になり、既定の URL {url} に戻ります。',
  cloudDeleted: 'クラウド URL を削除しました',
  cloudDeleteFailed: 'クラウド URL を削除できませんでした',
  cloudDuplicate: 'この URL はすでに登録されています。一覧から選択してください。',
  cloudTesting: '接続テスト中',
  cloudAddHint: '接続テストに成功すると URL が一覧に追加されます。一覧から選択し、確認して有効にしてください。',
  cloudPurpose:
    'モデル取得とアプリ内の疎通テストでのチャットをクラウド経由で行えます。アカウントや API Key の追加・インポート後のモデル取得にも適用されます。{guide}',
  cloudGuide: '2 つのモードの説明とデプロイ手順を見る',
  cloudHint: 'URL を選んで確認すると、保存と有効化が同時に行われます。「カスタム」の横の「追加」から自分の中継サーバーを追加できます。',
  cloudPrivacy: 'ログイン、認証情報の検証、通常のトークン更新と使用量の照会にはローカルネットワークを使います。ローカルプロキシと API Key ゲートウェイのモデル取得にはこの設定を適用し、外部クライアントのチャットは常にローカルで処理します。',

  // 内蔵ブラウザ
  browserTitle: '内蔵ブラウザ',
  browserLocale: 'ブラウザの地域',
  browserLocaleCustom: 'カスタム…',
  browserLocaleApplyHint: 'アプリの再起動は不要です。開いているページには再読み込みで反映されます。',
  customLocaleTag: 'カスタムタグ',
  customLocalePlaceholder: '例：zh-Hant-HK',
  customLocaleCurrent: '保存済み：{locale}',
  browserTipScope:
    '内蔵ブラウザーとそのポップアップに適用されます。地域設定は優先言語を指定します。表示通貨は各サイトが決定します。',
  browserTipSearch:
    'ドロップダウンは検索でき、地域名や言語タグで絞り込めます。「カスタム」を選ぶと任意の BCP 47 タグを入力できます。',
  browserTipApply:
    '保存後は、新しいリクエストの Accept-Language ヘッダーと、新しいページが取得するブラウザーの言語に選択した地域が反映されます。',
  browserTipIndependent: 'このアプリ自体の表示言語は変わらず、アカウントの AWS リージョンにも影響しません。',
  browserTimeZone: 'ブラウザーのタイムゾーン',
  browserZoneSystem: 'システムに合わせる',
  browserZoneFixed: 'カスタムタイムゾーン',
  browserZoneSearch: '主な都市名や IANA タイムゾーン名で検索できます。「カスタム」を選ぶと手入力できます。',
  browserZoneInvalid: 'Asia/Tokyo など、有効な IANA タイムゾーン名を入力してください。',
  browserZoneSaveFailed: 'ブラウザのタイムゾーンを保存できませんでした。もう一度お試しください。',
  browserZoneTip: 'ブラウザのタイムゾーンは初期設定でシステムに従います。変更は内蔵ブラウザとそのポップアップにのみ適用され、パソコンの時刻は変わりません。',
  zoneShanghai: '上海',
  zoneHongKong: '香港',
  zoneTaipei: '台北',
  zoneTokyo: '東京',
  zoneSeoul: 'ソウル',
  zoneSingapore: 'シンガポール',
  zoneHoChiMinh: 'ホーチミン',
  zoneLosAngeles: 'ロサンゼルス',
  zoneDenver: 'デンバー',
  zoneChicago: 'シカゴ',
  zoneNewYork: 'ニューヨーク',
  zoneLondon: 'ロンドン',
  zoneParis: 'パリ',
  zoneBerlin: 'ベルリン',
  zoneSydney: 'シドニー',

  // 一括インポート
  importTitle: '一括インポート',
  importConcurrency: '同時実行数',
  importConcurrencyHint: '同時に検証するアカウント数です。大きすぎると API のレート制限を受けることがあります',
  importTipRange:
    '推奨範囲は 10-100 です。大きすぎると「検証失敗」が大量に出ることがあり、小さすぎるとインポートが遅くなります。',
  importTipBatches:
    '数千件をインポートする場合もこの同時実行数で分割して検証し、すべてのリクエストを一度に送ることはありません。',
  importTipIndependent: '「アカウントの更新」の同時実行数とは独立しており、互いに影響しません。',

  // システムトレイ
  trayTitle: 'システムトレイ',
  trayEnabled: 'トレイを有効化',
  trayEnabledHint: 'システムトレイにアイコンを表示します',
  closeAction: '閉じるボタンの動作',
  closeActionHint: '閉じるボタンをクリックしたときの動作',
  closeAsk: '毎回確認する',
  closeMinimize: 'トレイに最小化',
  closeQuit: 'アプリを終了',
  trayTipClick: 'トレイアイコンをクリックするとクイックパネルが開き、ダブルクリックするとメインウィンドウが表示されます。',
  trayTipRightClick: '右クリックでアカウントの更新・切り替え、メールアドレスのコピー、アプリの終了ができます。',
  trayTipMenu: 'ログイン中の IDE、CLI、Crew のアカウントだけが表示されます。アカウントを選択すると詳細が開きます。',

  // データ管理
  dataTitle: 'データ管理',
  dataDir: 'データフォルダ',
  importExport: 'データの入出力',
  exportData: 'データをエクスポート',
  importData: 'データをインポート',
  resetData: '初期化',
  backupScope: 'アカウント、Kiro API Key、アカウントと API Key の使用量履歴、ローカルプロキシの API Key',
  dataTipExportScope: 'エクスポート内容：{scope}。設定項目やリバースプロキシの待ち受け設定などは含まれません。',
  dataTipPlaintext:
    '平文の .json ファイルとしてエクスポートされ、アカウントの認証情報と各種 API Key を含みます。大切に保管し、他人に渡さないでください。',
  dataTipImport:
    'インポートできるのはこのアプリでエクスポートした .json ファイルだけです。この端末の該当するアカウント、API Key、使用量履歴、リバースプロキシの API Key を置き換え、それ以外のデータはそのまま残ります。完了するとアプリは自動で再起動します。バックアップフォルダのファイルもそのままインポートできます。',
  dataTipReset:
    '初期化すると、まずこのアプリが変更した外部設定（マシン ID、Kiro IDE のエンドポイント、AI 操作の自動承認、書き込んだデスクトップ agent）を元に戻し、次にすべてのデータ、ログ、履歴、バックアップフォルダを削除して、初回インストール時と同じ状態にします。完了するとアプリは自動で再起動します。',
  exportFailed: 'エクスポートに失敗しました',
  exported: 'データをエクスポートしました',
  readBackupFailed: 'バックアップの読み込みに失敗しました',
  importAccounts: 'アカウント {count} 件',
  importApiKeys: 'Kiro API Key {count} 件',
  importProxyKeys: 'リバースプロキシの API Key {count} 件',
  importUsageHistory: '使用量履歴',
  listSeparator: '、',
  importExportedAt: 'エクスポート日時：{time}',
  importExportedAtVersion: 'エクスポート日時：{time}（v{version}）',
  importIncludes: '内容：{items}',
  importNothing: 'インポートできる内容がありません',
  importReplaceNote:
    'ファイルに含まれる部分はこの端末の該当データを置き換え、含まれない部分や設定などその他のデータはそのまま残ります。完了するとアプリは自動で再起動します。',
  importNewerSchema:
    'このファイルは新しいバージョンのアプリで作成されています。このバージョンが認識できる部分は通常どおりインポートし、それ以外は無視します。',
  importOk: 'インポートして再起動',
  importFailed: 'インポートに失敗しました',
  resetContent:
    'すべてのアカウント、API Key、設定、ローカルプロキシの設定とリバースプロキシの API Key、ログ、履歴、バックアップフォルダ内のすべてのバックアップを削除し、初回インストール時と同じ状態にします。',
  resetIrreversible: 'この操作は元に戻せません。完了するとアプリは自動で再起動します。',
  resetOk: '初期化する',
  resetFailed: '初期化に失敗しました',

  // 定期バックアップ
  backupTitle: '定期バックアップ',
  backupEnabledHint: 'オンにすると下のスケジュールで自動的にバックアップします。内容は「データをエクスポート」と同じです',
  backupCycle: 'スケジュール',
  backupHourUnit: '時',
  backupMinuteUnit: '分',
  monthDay: '{day} 日',
  backupNextRun: '· 次回実行 {time}',
  backupKeep: '保持数',
  backupKeepPrefix: '最新',
  backupKeepSuffix: '件',
  backupKeepHint: '超えた古いバックアップは次回のバックアップ後に自動で削除されます',
  backupDir: 'バックアップ先',
  backupStatus: '前回のバックアップ：{last} · 現在 {count} 件',
  backupLastError: '（{error}）',
  backupNever: 'まだバックアップしていません',
  backupLastFailed: '{time}（失敗）',
  backupNow: '今すぐバックアップ',
  openBackupDir: 'バックアップフォルダを開く',
  backupFailed: 'バックアップに失敗しました',
  backupFailedReason: 'バックアップに失敗しました：{error}',
  backupDone: 'バックアップフォルダにバックアップしました',
  backupTipContent:
    'バックアップファイルは「データをエクスポート」と同じ内容（平文の .json）で、認証情報も含まれます。大切に保管してください。',
  backupTipMissed:
    'アプリを開いていない間やスリープ中に逃したバックアップは、次回の起動時または復帰後に 1 回だけ実行し、逃した回数分は繰り返しません。'
} satisfies Namespace<'settings'>

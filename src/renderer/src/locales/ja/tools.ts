// 日本語 · tools：常用工具 components/tools/* 与 views/ToolDetailView.vue、views/ToolsView.vue
import type { Namespace } from '../types'

export default {
  // ============ ツール一覧と個別ページ ============
  toolsHome: 'ツール',
  notFoundTitle: 'このツールは見つかりません',
  notFoundDesc: '削除されたか、名前が変更された可能性があります',
  backToTools: 'ツールに戻る',
  openDirFailed: 'フォルダを開けませんでした',

  // ============ ツール一覧：カードのタイトルと説明（registry.ts） ============
  autoApproveTitle: 'AI 操作の自動承認',
  autoApproveDesc:
    'Kiro がターミナルコマンドの実行、ファイルの読み書き、Web リクエストや検索を行うたびに確認ダイアログを出さないようにします。オフにすると元の設定に戻ります',
  machineIdTitle: 'マシン ID のリセットと復元',
  machineIdDesc: 'Kiro IDE 用に新しいデバイス識別子を一式生成するか、バックアップした元のマシン ID を書き戻します',
  kiroVersionTitle: 'Kiro UA ヘッダーのバージョン',
  kiroVersionDesc:
    'リクエストの UA で送信する Kiro IDE と AWS SDK のバージョンをカスタマイズします。リバースプロキシ、疎通テスト、使用量、ゲートウェイで共通です',
  outboundTitle: '送信先ドメイン統計',
  outboundDesc: 'このアプリがアクセスしたすべてのドメインを完全なホスト名で重複なく記録し、ドメインごとの送信明細を確認できます',
  networkTitle: 'ネットワーク診断',
  networkDesc: '現在の出口 IP を確認し、よく使うサイトへの接続性と遅延をテストします',
  creditsTitle: 'プランクレジット計算機',
  creditsDesc:
    'UTC の今月の残り時間から、Free から各プランへアップグレードした場合の今月の費用と獲得クレジットを計算します。時刻の指定にも対応',

  // ============ AI 操作の自動承認 ============
  autoApproveCardTitle: 'AI 操作の自動承認（コマンド / ファイル / ネットワーク）',
  autoApprovePartial: '一部有効',
  autoApproveCardDesc:
    'オンにすると、Kiro がターミナルコマンドの実行、ファイルの読み書き、Web リクエストや Web 検索を行う際に毎回の確認ダイアログを出さず、そのまま許可します。',
  autoApproveHint:
    'Kiro はバージョンによって 2 つの仕組みを使うため、このツールは両方に書き込みます。0.x は IDE 設定の {trusted} を使用します（ワイルドカード {wildcard} を追加し、優先度の高い {denylist} を一時的に空にします。ターミナルコマンドのみ対象）。1.0+ は {permissions} を使用します（match なしの {tools} の allow ルールを追加）。元の設定は完全にバックアップされ、オフにすると元に戻ります。',
  autoApproveDenyConflict: '優先度の高い拒否ルールがあるため、コマンドがブロックされる可能性があります',
  autoApproveExternalAllow:
    'ご自身で設定した許可ルールが見つかりました（shell、ファイルの読み書き、Web リクエストと検索がすべて match なしの allow）。これらの操作はもともと確認なしで実行されます。これらのルールはこのアプリのものではないため、オフにしても変更しません。',
  autoApproveUnavailable: '利用不可',
  autoApproveApplied: '有効',
  autoApproveNotWritten: '未書き込み',
  autoApproveNoRestartTip: '変更は Kiro にすぐ反映され、再起動は不要です',
  autoApproveRecheck: '再チェック',
  autoApproveReadFailed: '権限設定を読み込めませんでした',
  autoApproveRechecked: '権限設定を再チェックしました',
  autoApproveFileMissing: 'このファイルはまだ存在しないため、保存先のフォルダを開きました',
  autoApproveEnableFailed: 'オンにできませんでした',
  autoApproveEnabled: 'オンにしました。Kiro にすぐ反映され、再起動は不要です',
  autoApproveDisableFailed: 'オフにできませんでした',
  autoApproveDisabledRestored: 'オフにして、オンにする前の設定に戻しました',
  autoApproveDisabledRemoved: 'オフにして、このアプリが書き込んだ許可項目を削除しました',
  autoApproveConfirmTitle: 'オンにする前にリスクを確認してください',
  autoApproveConfirmLead:
    'オンにすると、Kiro がターミナルコマンドの実行、ファイルの読み書き、Web リクエストや Web 検索を行う際に、1 件ずつ確認する必要がなくなります。',
  autoApproveRiskTitle: 'ターミナル、ファイルシステム、ネットワークへのアクセスを AI に任せることになります',
  autoApproveRiskDesc:
    'rm -rf、del、Remove-Item などの破壊的なコマンド、任意のファイルの読み書き、任意の URL へのリクエストがすべてそのまま実行されます。また、オンの間はコマンドの拒否リストが一時的に空になります。AI が Web ページなど外部コンテンツ内の指示に誘導されても、人による確認はありません。',
  autoApprovePointWrite:
    'Kiro IDE 設定の {trusted} と {permissions} に書き込みます（shell、ファイルの読み書き、Web リクエストと検索を許可）。いずれも追記で、既存の項目はそのまま残ります。',
  autoApprovePointBackup:
    'オンにする前の値は完全にバックアップされ、オフにするとそのまま元に戻ります（もともとなかったキーやファイルは削除されます）。',
  autoApprovePointHotReload: 'Kiro は設定をリアルタイムに読み込み、権限ファイルを監視しているため、{noRestart}。',
  autoApproveNoRestart: '再起動は不要です',
  autoApprovePointTrust: '信頼できるプロジェクトでのみ一時的にオンにし、使い終わったらすぐにオフにしてください。',
  autoApproveConfirmOk: 'リスクを理解したうえでオンにする',

  // ============ マシン ID のリセットと復元 ============
  machineIdStateLoading: '読み込み中',
  machineIdStateNoBackup: '未バックアップ',
  machineIdStateOriginal: '元のマシン ID',
  machineIdStateReset: 'リセット済み',
  machineIdReadFailed: 'マシン ID を読み込めませんでした',
  machineIdReread: 'マシン ID を再読み込みしました',
  machineIdIdeRestarted: '{done}。Kiro IDE を再起動しました',
  machineIdIdeClosed: '{done}。Kiro IDE を終了しました。手動で起動してください',
  machineIdIdeNextStart: '{done}。次回 Kiro IDE の起動時に反映されます',
  machineIdPartialWritten: '{result}。一部の場所に書き込めませんでした：{warnings}',
  machineIdWarningSep: '、',
  machineIdResetConfirmTitle: 'Kiro のマシン ID をリセットしますか？',
  machineIdResetConfirmBackedUp:
    '新しいデバイス識別子を一式生成します。元のバックアップはそのまま残り、いつでも復元できます。Kiro IDE が起動中の場合は先に終了し、書き込み後に再度起動します。',
  machineIdResetConfirmFirst:
    '新しいデバイス識別子を一式生成します。初回のリセット前に現在のマシン ID を自動でバックアップするので、後からいつでも復元できます。Kiro IDE が起動中の場合は先に終了し、書き込み後に再度起動します。',
  machineIdResetOk: 'リセット',
  machineIdResetFailed: 'リセットに失敗しました',
  machineIdResetDone: 'マシン ID をリセットしました',
  machineIdRestoreConfirmTitle: '元のマシン ID を復元しますか？',
  machineIdRestoreConfirmContent:
    '{time} にバックアップしたマシン ID を書き戻します。Kiro IDE が起動中の場合は先に終了し、書き込み後に再度起動します。',
  machineIdRestoreOk: '復元',
  machineIdRestoreFailed: '復元に失敗しました',
  machineIdRestoreDone: '元のマシン ID を復元しました',
  machineIdRereadBtn: '再読み込み',
  machineIdRestoreBtn: '元に戻す',
  machineIdResetBtn: 'マシン ID をリセット',
  machineIdCardDesc: 'Kiro IDE 用に新しいデバイス識別子を一式生成するか、バックアップした元のマシン ID を書き戻します。',
  machineIdBackupAt: '元のバックアップ：{time}',
  machineIdNoBackup: 'バックアップはまだありません。初回のリセット前に自動でバックアップします',
  machineIdHint:
    'Kiro のデバイス識別子は {storage}、{machineid} ファイル、{state}、Microsoft DeveloperTools の共有 {deviceid} の 4 か所に分散しています。1 か所だけ変更しても IDE の起動時に他の場所から読み戻されるため、ここではまとめて変更します。共有 deviceid は VS Code などのツールでも使われているため、リセット後はそれらのデバイス識別子も変わります。IDE は終了時にメモリ上の値をディスクへ書き戻すため、書き込み前に起動中の Kiro IDE を終了します。',
  machineIdKiroMissing: 'Kiro のデータフォルダが見つかりません。先に Kiro IDE をインストールして一度起動してください',
  machineIdValueEmpty: '（空）',
  machineIdValueMissing: '（なし）',
  machineIdChanged: '元のバックアップと異なります',
  machineIdRegistry: 'レジストリ',

  // ============ Kiro UA ヘッダーのバージョン ============
  versionRecommended: '{version}（推奨）',
  versionIdeLabel: 'Kiro IDE バージョン',
  versionSdkLabel: 'AWS SDK バージョン',
  versionSelectSdk: 'AWS SDK バージョンまで選択してください',
  versionChanged: 'KiroIDE {ide} / aws-sdk-js {sdk} に変更しました。以降のリクエストにすぐ反映されます',
  versionUaMachineId: 'マシン ID',
  versionResetDone: 'デフォルトのバージョンに戻しました。以降のリクエストにすぐ反映されます',
  versionCardDesc:
    '外部へのリクエストの UA で送信する Kiro IDE バージョンと AWS SDK バージョンをカスタマイズします。リバースプロキシ、疎通テスト、使用量、トークン更新、ゲートウェイで共通です。',
  versionHint:
    '先に IDE バージョンを選び、次にそのバージョンの公式インストーラーに実際に同梱されている {pkg} のバージョンを選びます。これにより 2 つは常に対応した組み合わせになり、公式にリリースされたことのない組み合わせにはなりません。サーバーは UA のバージョン番号でアクセスを制限しており、古すぎるバージョンでは Builder ID / IdC アカウントに 403 が返されます。',
  versionAlreadyDefault: 'すでにデフォルトのバージョンです',
  versionResetDefault: 'デフォルトに戻す',
  versionPlaceholder: 'IDE バージョン / AWS SDK バージョンを選択',
  versionEdit: '変更',
  versionEditAria: 'Kiro UA ヘッダーのバージョンを変更',
  versionSaveAria: 'Kiro UA ヘッダーのバージョンを保存',
  versionCancelAria: 'Kiro UA ヘッダーのバージョンの変更をキャンセル',
  versionCurrent: '現在の設定：{ua}',
  versionConfirmTitle: 'Kiro UA ヘッダーのバージョン変更の確認',
  versionDowngrade: 'ダウングレード',
  versionNotRecommended: '非推奨',
  versionUaAfterChange: '変更後の UA：{ua}',
  versionRiskTitle: 'Kiro UA ヘッダーのバージョンを変更すると、アカウントのリクエストが失敗する可能性があります',
  versionRiskDesc:
    'この値はリバースプロキシ、アカウントの疎通テスト、モデル一覧、使用量の照会、トークン更新、API Key ゲートウェイのすべてのリクエストヘッダーに書き込まれ、保存すると以降のリクエストにすぐ反映されます。',
  versionPoint403:
    'サーバーは UA のバージョン番号でアクセスを制限しています。バージョンが古すぎると Builder ID / IdC アカウントは拒否され、403 "User is not authorized to make this call." が返されます。',
  versionPointDowngrade: '今回はダウングレードのため、上記の 403 が発生する可能性が高くなります。',
  versionPointNotRecommended: 'この IDE バージョンには複数の SDK が同梱されており、選択したのは推奨の最新バージョンではありません。',
  versionPointRestore: '問題が起きた場合は、いつでも「デフォルトに戻す」で {version} に戻せます。',
  versionAck: '上記のリスクを理解したうえで変更する',
  versionConfirmChange: '変更する',
  versionResetConfirmTitle: 'デフォルトのバージョンに戻すことの確認',
  versionUaAfterReset: '戻した後の UA：{ua}',
  versionDefaultPair: 'デフォルトの組み合わせ {ide} / {sdk} は、公式インストーラーに実際に同梱されている組み合わせです。',
  versionDefaultPairUnlisted:
    'デフォルトの組み合わせ {ide} / {sdk} は、公式インストーラーに実際に同梱されている組み合わせです（ドロップダウンの対応表にある {count} 個のバージョンには含まれないため、戻した後の選択欄には元の値がそのまま表示されます）。',
  versionResetPointApply: '保存すると、リバースプロキシ、疎通テスト、使用量、トークン更新、ゲートウェイの以降のリクエストにすぐ反映されます。',
  versionResetPointDiscard: '編集中で未保存の変更がある場合は、あわせて破棄されます。',
  versionConfirmReset: '戻す',

  // ============ 送信先ドメイン統計 ============
  outboundClearFailed: 'クリアできませんでした',
  outboundCleared: '送信先ドメイン統計をクリアしました',
  outboundDetailTitleHost: '送信明細 · {host}',
  outboundDetailTitleAll: '送信明細 · すべてのドメイン',
  outboundSheetName: '送信明細',
  outboundColTime: '日時',
  outboundColHost: 'ドメイン',
  outboundColUrl: '完全な URL',
  outboundExportFailed: 'エクスポートに失敗しました',
  outboundExported: '明細をエクスポートしました',
  outboundHostCount: '{count} 個のドメイン',
  outboundCardDesc:
    'このアプリがアクセスしたすべてのドメインを、完全なホスト名で重複なく記録します。アカウント / キーのトークン更新、クレジットと使用量の照会、オンラインログイン、会話の転送、内蔵ブラウザで開いたページ（Stripe の請求ページ、Kiro 公式サイトの管理画面など）が対象です。',
  outboundHint:
    'このアプリが外部にリクエストを送信するか、内蔵ブラウザでページを開くと、その送信先ドメインがここに記録されます（第 2 / 3 / 4 レベルのサブドメインはそれぞれ重複なく記録）。記録するのはドメイン、URL、日時のみで、リクエストの内容やクエリパラメータは記録しません。統計はメモリに保存され、アプリを再起動するとリセットされます。',
  outboundDetail: '明細',
  outboundSummary: '合計 {hosts} 個のドメイン、{requests} 回の送信リクエスト',
  outboundHostTip: '{sample}\n（クリックしてこのドメインの送信明細を表示）',
  outboundEmpty: '送信記録はまだありません。アプリが外部にリクエストを送信するか、内蔵ブラウザでページを開くとここに表示されます。',
  outboundDetailCount: '合計 {count} 件（新しい順）',
  outboundUrlTip: '{url}\n（クリックしてコピー）',
  outboundUrlCopied: 'URL をコピーしました',
  outboundNoDetail: '明細はありません。',
  outboundDownload: '明細をダウンロード',

  // ============ ネットワーク診断 ============
  networkIpFailed: 'IP を取得できませんでした',
  networkTestFailed: 'テストに失敗しました',
  networkNoIpYet: 'まだ IP を取得していません',
  networkCardDesc: '現在の出口 IP を確認し、よく使うサイトへの接続性と遅延をテストします。',
  networkHint:
    'ローカルネットワークまたは設定したプロキシで診断します。クラウドの接続は設定画面で別途テストしてください。遅延には DNS、TCP、TLS のハンドシェイクが含まれ、HTTP 応答があれば接続可能と判定します。',
  networkRetestAll: 'すべて再テスト',
  networkIpSource: '取得元 {source}',
  networkNoIp: 'まだ出口 IP を取得していません',
  networkRetestSite: 'クリックして {host} を再テスト',
  networkUnreachable: '接続不可',

  // ============ プランクレジット計算機 ============
  creditsCurrencyUsd: '米ドル',
  creditsCurrencyCny: '人民元 · レート {rate}',
  creditsZoneLocal: 'ローカル時刻（{offset}）',
  creditsBeforeEffective: 'この表のルールは 2026-11-01 00:00 UTC から適用されるため、適用開始時刻に調整しました',
  creditsStatusCustom: '指定時刻で試算：UTC {time}',
  creditsStatusLive: 'ローカル時計を UTC に換算して試算、毎秒更新',
  creditsStatusWithRate: '{status}。金額は 1 米ドル = {rate} 人民元で換算',
  creditsColPlan: 'プラン',
  creditsColFullMonth: '1 か月分',
  creditsColPrice: '定価',
  creditsColPlanCredits: 'プランクレジット',
  creditsColUpgradeFee: '今月のアップグレード費用',
  creditsColFee: '日割り料金',
  creditsColDiscount: '初回サブスクリプション割引',
  creditsColDue: '支払見込額',
  creditsColMonthCredits: '今月の獲得クレジット',
  creditsColTrial: 'トライアルクレジット',
  creditsColTotal: '合計',
  creditsColHourlyDrop: '1 時間あたりの減少',
  creditsColCredits: 'クレジット',
  creditsColRenew: '来月の更新',
  creditsRuleProrate:
    '今月の費用とプランクレジットは、どちらも UTC の暦月の残り秒数で日割り計算されます。初回アップグレードの割引も、Pro の月額 {price} を同じ比率で日割りした額です。来月 1 日に 1 か月分の料金で更新され、プランクレジットは毎月リセットされます。',
  creditsRuleTrial:
    '初回アップグレード時に付与される {trial} のトライアルクレジットは別枠で計算され、有効期間は {months} か月で、今月の残り時間による日割りはありません。Kiro はプランクレジットを先に消費し、その後トライアルクレジットを消費します。Free は 50 クレジット固定で、有料アップグレードの特典はありません。',
  creditsRuleHourly:
    '「1 時間あたりの減少」は、アップグレードで得られる今月のプランクレジットと日割り料金が 1 時間ごとに減る量です。付与済みのプランクレジットは次の月次リセットまで実際の使用量に応じて差し引かれます。アカウントの利用可能残高は Kiro のアカウントページでご確認ください。',
  creditsRuleLegacy:
    '11 月 1 日より前にアップグレードしたアカウントは、従来の $20 の特典と未使用のクレジットが維持され、旧ルールで扱われるため、この表の試算は適用されません。指定時刻も 2026-11-01 00:00 UTC 以降のみ選択できます。',
  creditsRuleEstimate:
    '金額とクレジットはいずれも浮動小数点による試算で、クレジットは小数点以下 4 桁まで表示します。リアルタイムモードはローカル時計を使うため、時計がずれていると結果もずれます。税金、適用条件、実際の付与額は Kiro の表示が優先されます。',
  creditsSourceBilling: 'Kiro 料金ドキュメント',
  creditsSourceTrial: '500 トライアルクレジットのお知らせ',
  creditsOverviewTitle: 'Kiro のリアルタイム料金とクレジット',
  creditsOverviewDesc:
    'ソーシャルログイン（GitHub / Google）または AWS Builder ID の個人アカウント向け：Free からアップグレードした場合の、各プランの今月の費用と獲得クレジットの参考値です（公式の価格は米ドル建て）。',
  creditsModeLive: 'リアルタイム',
  creditsModeCustom: '時刻を指定',
  creditsPickedTime: '指定時刻（UTC）',
  creditsNowTime: '現在時刻（UTC）',
  creditsMonthLeft: 'UTC 今月の残り',
  creditsLeftRatio: '残り時間の割合',
  creditsNextRenew: '次回の 1 か月分の更新（UTC）',
  creditsTableTitleCustom: '指定時刻にアップグレードした場合の費用とクレジット',
  creditsTableTitleLive: '今アップグレードした場合の費用とクレジット',
  creditsFirstUpgrade: '初回アップグレード',
  creditsNotFirstUpgrade: '初回以外のアップグレード',
  creditsMenuUsd: '米ドル（USD）',
  creditsMenuCny: '人民元（CNY）',
  creditsNoteFirstTitle: 'Free からの初回アップグレード',
  creditsNoteFirst: '{title}：今月の Pro の日割り料金が割引され、さらに {trial} のトライアルクレジットが付与されます。',
  creditsNoteNotFirst: '{title}：残り時間に応じて正規料金を日割りし、割引やトライアルクレジットはありません。',
  creditsFree: '無料',
  creditsRulesTitle: '2026 年 11 月 1 日からのアップグレードルール',
  creditsSources: '出典：',
  creditsSourceSep: '、',
  creditsRateModalTitle: '人民元の為替レートを設定',
  creditsRateUsd: '1 米ドル =',
  creditsCny: '人民元',
  creditsRateTip:
    '表の米ドル金額をこのレートで人民元に換算します（試算用）。Kiro は Stripe で決済しており、Stripe の決済レートは市場の米ドルレートより高いため、デフォルトでは {rate} で試算します。実際の請求額は、その時点の Stripe または銀行のレートに従います。',
  creditsFillDefault: 'デフォルトを入力',
  creditsLeftText: '{days} 日 {time}'
} satisfies Namespace<'tools'>

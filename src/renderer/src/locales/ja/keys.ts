// 日本語 · keys：API Key 管理页 views/KeysView.vue 与 stores/keys.ts
import type { Namespace } from '../types'

export default {
  // ============ stores/keys.ts ============
  trashFailed: 'ゴミ箱への移動に失敗しました',
  restoreFailed: 'ゴミ箱からの復元に失敗しました',
  addFailed: '追加に失敗しました',
  importFailed: 'インポートに失敗しました',
  saveFailed: '保存に失敗しました',
  setRegionFailed: 'リージョンの変更に失敗しました',
  deleteFailed: '削除に失敗しました',
  setNoteFailed: 'メモの設定に失敗しました',
  saveGroupsFailed: 'グループの保存に失敗しました',
  setGroupFailed: 'グループの設定に失敗しました',
  switchFailed: '切り替えに失敗しました',
  listModelsFailed: 'モデル一覧の取得に失敗しました',
  syncFailed: '同期に失敗しました',
  usageSyncBusy: 'API Key の使用量を同期中です。しばらくお待ちください',
  inspectConflictFailed: '引き継ぎ状態の確認に失敗しました',
  operationFailed: '操作に失敗しました',
  saveConfigFailed: '設定の保存に失敗しました',
  detectFailed: '検出に失敗しました',

  // ============ ゲートウェイカード ============
  takeoverTitle: 'API Key 引き継ぎ',
  statusRunning: '実行中',
  statusStarting: '起動中',
  statusOff: 'オフ',
  endpointsHijackedTip:
    'Kiro IDE が settings.json のエンドポイントを元に戻したため、アプリが自動的にローカルゲートウェイへ書き戻しました。この表示が長く消えない場合は、ファイルが書き込み可能か確認してください。',
  endpointsHijacked: 'エンドポイントが書き戻されたため自動復元しました',
  currentKey: '現在：{name}',
  noKeySelected: 'Key 未選択',
  gatewayHint:
    'API Key は IDE のログインアカウントを置き換えません。有効にすると AI リクエストの上限だけが現在の Key に切り替わります。デフォルトのポートは KRS 19830 / CPS 19831 です。',
  enableGateway: 'ゲートウェイを有効化',
  disableGateway: 'ゲートウェイを無効化',
  configLocked: '引き継ぎを無効にすると変更できます',
  gatewayPorts: 'ローカルゲートウェイのポート',
  autoRetry: 'ゲートウェイエラー時の自動再開',
  autoRetryOn: 'ゲートウェイエラー時の自動再開（有効）',
  autoRetryOff: 'ゲートウェイエラー時の自動再開（無効）',

  // ============ ローカルゲートウェイ非対応のバージョン ============
  unsupportedTitle: '現在の Kiro バージョンはローカルゲートウェイに対応していません',
  unsupportedDetected: 'Kiro {version} を検出しました。このバージョンはローカルゲートウェイに対応していません。',
  unsupportedUpgrade: 'Kiro を 0.12.xxx 以降にアップグレードしてからご利用ください。',
  unsupportedDesc:
    'Kiro {version} を検出しました。このバージョンはローカルゲートウェイに対応していません。Kiro を 0.12.xxx 以降にアップグレードしてからご利用ください。',
  unknownVersion: '(不明なバージョン)',
  goDownload: '新しいバージョンをダウンロード →',
  goDownloadOfficial: 'Kiro 公式サイトで最新版をダウンロード →',
  gotIt: '了解しました',

  // ============ 検索範囲 ============
  scopeAll: 'スマート検索',
  scopeAllPlaceholder: 'API Key / メールアドレス / メモを検索',
  scopeKeyPlaceholder: 'API Key のみ検索',
  scopeEmailPlaceholder: 'メールアドレスのみ検索',
  scopeNotePlaceholder: 'メモのみ検索',

  // ============ ツールバーと集計バー ============
  batchQuery: '一括検索',
  addApiKey: 'API Key を追加',
  totalCount: 'API Key {count} 件',
  normalCount: '正常 {count}',
  errorCount: '異常 {count}',
  filteringCount: 'フィルター {count} 件適用中',
  filterTitle: 'フィルター条件',
  filter: 'フィルター',
  group: 'グループ',
  refreshingCount: '{count} 件の API Key の使用量/クレジットを更新中...',
  refreshing: '使用量/クレジットを更新中...',
  refreshUsage: '使用量/クレジットを更新{suffix}',
  restoreCount: 'ゴミ箱から復元（{count} 件）',
  batchActions: '一括操作（{count} 件）',
  batchTest: '一括疎通テスト',
  batchModels: 'モデルを一括取得',
  batchNote: 'メモを一括設定',
  batchGroup: 'グループを一括設定',
  removePermanentCount: '完全に削除（{count} 件）',
  removeCount: '削除（{count} 件）',
  selectedCount: '{count} 件選択中',

  // ============ 空の状態 ============
  trashNoMatch: 'ゴミ箱に条件に一致する Key はありません',
  trashEmpty: 'ゴミ箱は空です',
  backToList: 'API Key 一覧に戻る',
  noMatch: '一致する Key はありません',
  noKeys: 'API Key がまだありません。先に追加してください',

  // ============ ゴミ箱・メモ・削除 ============
  movedToTrash: '{count} 件の API Key をゴミ箱に移動しました',
  movedOutOfTrash: '{count} 件の API Key をゴミ箱から復元しました',
  batchNoteSet: '{count} 件の Key にメモを設定しました',
  batchNoteCleared: '{count} 件の Key のメモを消去しました',
  noteSaved: 'メモを保存しました',
  editNoteTitle: 'メモを編集',
  notePlaceholder: '空欄の場合はメモなし',
  batchNotePlaceholder: '例：ローカルゲートウェイ / 様子見 / 某チャネル',
  deleted: '削除しました',
  deletePermanentTitle: 'API Key を完全に削除',
  deleteTitle: 'API Key を削除',
  deletePermanentContent: '{name} を完全に削除しますか？削除後は元に戻せません。',
  deleteContent: '{name} を削除しますか？この操作は元に戻せません。先にゴミ箱へ移動することもできます。',
  selectKeyFirst: '先に API Key を選択してください',
  deletedCount: '{count} 件削除しました{failed}',
  deletedFailedSuffix: '（{count} 件失敗）',
  deleteManyPermanentTitle: '{count} 件の API Key を完全に削除',
  deleteManyTitle: '{count} 件の API Key を削除',
  deleteManyPermanentContent: '削除後は元に戻せません。',
  deleteManyContent:
    '削除後は元に戻せません。引き継ぎ中に使用している現在の Key は保護され、削除されません。先にゴミ箱へ移動することもできます。',
  fullKeyCopied: '完全な API Key をコピーしました',
  addKeyFirst: '先に API Key を追加してください',

  // ============ 右クリックメニュー ============
  menuSetNote: 'メモを設定',
  menuSetGroup: 'グループを設定',
  menuListModels: '利用可能なモデルを確認',
  menuTrash: 'ゴミ箱に移動',
  menuRemove: 'この API Key を削除',
  menuRestore: 'ゴミ箱から復元',
  menuRemovePermanent: '完全に削除',
  menuRemoveSelectedPermanent: '選択した API Key を完全に削除（{count} 件）',
  menuRemoveSelected: '選択した API Key を削除（{count} 件）',
  menuWithCount: '{label}（{count} 件）',
  listModelsQueryFailed: '利用可能なモデルの取得に失敗しました',

  // ============ ゲートウェイの切り替え・Key の切り替え ============
  keyWithNote: '{note}（{key}）',
  enableGatewayFailed: 'ゲートウェイの有効化に失敗しました：{error}',
  gatewayNotEnabledTitle: 'API Key ゲートウェイが無効です',
  enableGatewayTitle: 'API Key ゲートウェイを有効にする',
  disableGatewayTitle: 'API Key ゲートウェイを無効にする',
  confirmSelectContent:
    '{name} に切り替えるには、先にゲートウェイを有効にする必要があります。有効にすると、Kiro IDE の AI リクエストのエンドポイントがローカルゲートウェイに切り替わります。',
  confirmEnableContent:
    '有効にすると、Kiro IDE の AI リクエストのエンドポイントがローカルゲートウェイに切り替わり、一覧の先頭にある API Key を使用します：{name}',
  confirmDisableContent:
    '無効にすると Kiro IDE の AI リクエストの引き継ぎを停止し、公式エンドポイントに戻します。',
  enableAndUseKey: 'ゲートウェイを有効にしてこの API Key を使用',

  // ============ 再起動の案内 ============
  takeoverEnabledTitle: 'API Key 引き継ぎを有効にしました',
  takeoverDisabledTitle: 'API Key 引き継ぎを無効にしました',
  keySwitchedTitle: '現在の API Key を切り替えました',
  switchedTo: '{name} に切り替えました。以降のゲートウェイリクエストはすぐにこの Key を使用します。',
  newApiKey: '新しい API Key',
  gatewayDisabledNeedRestart:
    'API Key ゲートウェイを無効にしました。復元した公式エンドポイントを読み込み直すには Kiro IDE の再起動が必要です。',
  gatewayDisabledRestored:
    'API Key ゲートウェイを無効にしました。Kiro IDE の公式エンドポイントは復元済みです。',
  gatewayEnabledWithKey: 'ゲートウェイを有効にし、{name} を現在の API Key に設定しました。',
  gatewayEnabled: 'API Key ゲートウェイを有効にしました。',
  enabledNeedRestart:
    '{text}ローカルゲートウェイのエンドポイントを読み込むには Kiro IDE の再起動が必要です。',
  enabledMayRestart:
    '{text}現在の IDE セッションが再接続されない場合は、再起動してからご利用ください。',
  restartLeadKey: '認証情報の切り替えが完了しました。',
  restartLeadDisabled: 'Kiro IDE の AI リクエストのエンドポイントを公式サービスに戻しました。',
  restartLeadEnabled:
    'Kiro IDE の AI リクエストのエンドポイントをローカルの API Key ゲートウェイに設定しました。',
  restartTipKey:
    'ゲートウェイは現在の Key をリアルタイムで読み込みます。再起動すると IDE の現在のセッションが再接続されます。',
  restartTipGateway:
    '起動中の Kiro IDE は古いエンドポイントをキャッシュしている可能性があります。設定を確実に反映させるため、今すぐ再起動することをおすすめします。',
  restartLater: '後で手動で再起動',
  restartNow: '今すぐ Kiro IDE を再起動',
  restartIdeFailed: 'Kiro IDE の再起動に失敗しました',

  // ============ 他のローカルゲートウェイとの競合 ============
  conflictTitle: 'Kiro IDE は別のローカルゲートウェイに引き継がれています',
  conflictLead:
    'Kiro IDE の AI リクエストのエンドポイントは現在以下のローカルアドレスを指しており、別のゲートウェイまたは類似ツールが引き継いでいます：',
  conflictWarning:
    '強制的に引き継ぐと、これらのポートを使用しているローカルプロセスを終了し、エンドポイントを本アプリのゲートウェイに書き換えます。',
  conflictWarningDesc:
    '他のツールによる引き継ぎはすぐに無効になります。Kiro IDE の拡張機能として動作している場合は拡張機能のプロセスも終了するため、その後 IDE を再起動することをおすすめします。',
  conflictPorts: '競合ポート：{ports}',
  listSeparator: '、',
  unrecognized: '不明',
  appGatewayPorts: '本アプリのゲートウェイポート：KRS {krs} / CPS {cps}',
  forceTakeover: '強制終了して引き継ぐ',
  forceTakeoverFailed: '強制引き継ぎに失敗しました：{error}',
  forceTakeoverDone: 'Kiro IDE の AI リクエストのエンドポイントを強制的に引き継ぎました',

  // ============ 使用量の更新 ============
  syncDone: 'サブスクリプションと上限を同期しました',
  skipInvalidCount: '認証情報が無効な API Key が {count} 件',
  skipExhaustedCount: '上限に達した API Key が {count} 件',
  clauseSeparator: '、',
  allSkipped: '{reasons}のため、すべてスキップしました',
  nothingToRefresh: '更新できる API Key がありません',
  refreshSkippedSuffix: '、スキップ {count}',
  refreshDone: '使用量の更新が完了しました：成功 {success}、失敗 {failed}{skipped}',
  refreshAborted: '使用量の更新を中止しました：成功 {success}、失敗 {failed}{skipped}',

  // ============ ダイアログ：リージョン変更・一括検索・ゲートウェイ設定 ============
  regionTitle: 'リージョンを変更',
  region: 'リージョン',
  regionChangeWarning:
    'リージョンを変更すると、この Key にキャッシュされたサブスクリプション、上限、クレジット履歴は消去され、再同期が必要です。',
  regionRequired: 'リージョンを選択または入力してください',
  regionChanged: 'リージョンを {region} に変更し、上限を再同期しました',
  batchQueryFields: 'API Key、メールアドレス、メモ',
  batchQueryPlaceholder: 'ksk_xxxxxxxx\na@gmail.com\nメモ内のキーワード',
  configTitle: 'ゲートウェイ設定',
  krsPort: 'KRS ポート（生成プレーン）',
  cpsPort: 'CPS ポート（コントロールプレーン）',
  portHint:
    'デフォルトのポートのままにすることをおすすめします。ポートは 1024–65535 の整数で、KRS と CPS は別の値にしてください。',
  configSaved: 'ゲートウェイ設定を保存しました'
} satisfies Namespace<'keys'>

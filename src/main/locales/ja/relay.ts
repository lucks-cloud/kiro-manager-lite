// 日本語 · relay：API反代（第三方模型供应商，经本机转发）：relayProviders / relayServer / proxyClients 的写入
import type { MainNamespace } from '../types'

export default {
  // ---- relayProviders.ts ----
  nameRequired: 'プロバイダー名を入力してください',
  apiKeyRequired: 'API Key を入力してください',
  apiKeyInvalid: 'API Key に改行やタブなどの制御文字は使えません',
  baseUrlRequired: 'リクエスト URL を入力してください',
  baseUrlInvalid: 'リクエスト URL は http:// または https:// で始まる必要があります',
  websiteUrlInvalid: '公式サイトのリンクは http:// または https:// で始まる必要があります',
  defaultModelNotInList: 'デフォルトモデル {model} がモデル一覧にありません',
  providerNotFound: 'このプロバイダーが見つかりません。削除された可能性があります',
  // ---- ワンクリック設定 ----
  noCurrentProvider: 'プロバイダーが選択されていません。先にプロバイダー一覧から選んでください',
  noModels: 'プロバイダー「{name}」にはまだモデルがありません。先にモデル一覧を取得するか入力してください',
  protocolUnsupported: 'プロバイダー「{name}」は {client} に必要なプロトコル（{protocols}）に対応していないため、書き込めません',
  // ---- モデル一覧の取得 ----
  fetchModelsHttp: 'モデル一覧の取得に失敗しました：HTTP {status} {body}',
  fetchModelsNotFound: 'プロバイダーにモデル一覧のエンドポイントがありません（試した URL：{urls}）。モデルを手動で入力してください',
  fetchModelsBadJson: 'プロバイダーが返したモデル一覧は有効な JSON ではありません',
  fetchModelsFailed: 'モデル一覧の取得に失敗しました：{error}',
  requestTimeout: 'リクエストがタイムアウトしました（{seconds} 秒）',
  // ---- relayServer.ts：本机转发服务 ----
  forwardBadKey: 'API プロキシ：ローカル Key が正しくありません。「API プロキシ」ページでこのクライアントを書き込み直してください',
  forwardProviderChanged: '{client} のプロバイダーが変更されました。モデル一覧を更新してから再試行してください。',
  forwardNotConnected: 'API プロキシ：クライアント {client} は API プロキシに接続されていません。「API プロキシ」ページで書き込み直してください',
  forwardProviderGone: 'API プロキシ：このクライアントの接続先プロバイダーは削除されました。「API プロキシ」ページでプロバイダーを選んで書き込み直してください',
  forwardUpstreamFailed: 'API プロキシ：プロバイダー「{name}」に接続できません：{error}',
  forwardClientClosed: 'クライアントが切断しました',
  forwardBodyTooLarge: 'リクエスト本文が {mb} MB を超えています',
  forwardInterrupted: 'アプリ終了時にリクエストが完了していませんでした',
  forwardPortInUse: 'ポート {port} は他のプログラムが使用中です。別のポートを選んでください',
  portInvalid: 'ポートは 1024〜65535 の範囲で指定してください',
  portSameAsProxy: 'ポート {port} はローカルプロキシが使用中です。別のポートにしてください'
} satisfies MainNamespace<'relay'>

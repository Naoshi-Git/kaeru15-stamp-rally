# 第15回 堺よさこいかえる祭り｜デジタルスタンプラリー

2027年2月28日（日）開催「第15回 堺よさこいかえる祭り」（主催：祭りFES実行委員会）の大仙公園会場向けデジタルスタンプラリー Web アプリ（PWA）です。

- **公開URL（GitHub Pages）**: https://naoshi-git.github.io/kaeru15-stamp-rally/

## 主な機能
- **4スポット巡回スタンプ台帳**（縁日／審査員席／よさこいブース／キッチンカー、どこからでもスタートOK）
- **QRカメラ読み取り＋写真読み取り＋4けた番号入力**（iOS Safari 向け Canvas 描画方式で動画プレイヤーUIを回避、オフラインでも `jsqr` がローカル動作）
- **きょうだい・家族切り替え**（スマホ1台で最大5人分のスタンプ帳を個別管理・一括押印対応）
- **ふりがな ON/OFF**（ルビ切替時のレイアウトシフトゼロ設計）
- **会場マップ＆お楽しみガイド**（押印状況が連動する大仙公園SVGマップ＋全3会場アクセス図＋公式CGパース）
- **景品引換証**（先着10名さま：お菓子の詰め合わせ／11名さま以降：うまい棒2本＋スタッフ確認ロック）
- **隠しスタッフ用メニュー**（フッター「スタッフメニュー」またはヘッダー開催日バッジ5回タップ＋パスコードで起動、A4印刷対応QRポスター生成＆在庫ステータス切替）
- **オフライン耐性**（Service Worker + IndexedDB + localStorage による自動保存）

## デザインシステム（DADS v2.18 準拠）
- `src/styles/tokens.css`：カラー（コントラスト比 4.5:1 以上）、8pxスペーシング、角丸、フォーカスリング（黒＋黄二重）を一元管理
- `src/styles/base.css`：タイポグラフィ、ふりがな安定化、`prefers-reduced-motion` 対応
- `src/styles/components.css`：375px〜393px スマホ画面で過密にならない情報設計・ボトムシート統一

## 開発・テストコマンド
```bash
npm ci
npm run dev       # ローカル開発サーバー
npm test          # Vitest ユニットテスト（状態管理・マイグレーション・文言検査）
npm run build     # TypeScript 型チェック＋本番ビルド
npm run test:e2e  # Playwright (Headless Chromium) E2E ＆ レイアウト検証
```

## デプロイ・拡張方針
- `main` ブランチへのプッシュで GitHub Actions（`.github/workflows/deploy-pages.yml`）がテスト・ビルド・GitHub Pages 公開を自動実行します。
- 本アプリは完全静的 PWA として GitHub Pages 単体で本番運用可能です。将来的に全端末共通のリアルタイム先着カウンター等が必要になった場合は、Cloudflare Workers + KV を API として追加接続する構成を想定しています。

## 同期テスト履歴
- 2026-12-07: VM 上で `gh repo clone` による再同期および `README.md` の編集・コミット・プッシュの動作確認を実施。

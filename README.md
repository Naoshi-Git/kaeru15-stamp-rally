# 第15回 堺よさこいかえる祭り｜デジタルスタンプラリー

2027年2月28日（日）開催「第15回 堺よさこいかえる祭り」（主催：祭りFES実行委員会）の大仙公園会場向けデジタルスタンプラリー Web アプリ（PWA）です。

- **公開URL（GitHub Pages）**: https://matsuri-fes.github.io/kaeru-stamp-rally/
- **リポジトリ方針**: スタンプラリーはイベント別に管理します（かえる祭り版: `matsuri-fes/kaeru-stamp-rally`、将来Sailing版を作成する場合は `matsuri-fes/sailing-stamp-rally`）。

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
- 開発段階は Public リポジトリとして管理し、`main` ブランチへのプッシュで GitHub Actions（`.github/workflows/deploy-pages.yml`）がテスト・ビルド・GitHub Pages 公開を自動実行します。
- 最終的な本番運用は **実行委員会公式の Cloudflare アカウント（Cloudflare Pages + Workers + D1）** へ移行し、`matsuri-fes.com` の専用サブドメインで配信する計画です（別アカウントで稼働中の CRM とはアカウント単位で完全分離し、日次クォータの共倒れや設定干渉を防ぎます）。
- 景品残数の排他制御やリアルタイム集計・匿名アンケート収集には、書き込み枠が小さい KV ではなく **Cloudflare D1（SQLite）** を採用します。また、会場（大仙公園）の電波混雑を前提に、`localStorage` / IndexedDB によるオフライン完結を主軸としたまま裏側で非同期同期するハイブリッド設計を採ります。

## 引き継ぎ・参照資料ガイド（開発者・AIエージェント向け）

### リポジトリ内の主要ファイル
- `src/config/eventData.ts`：開催日時・会場アクセス・景品構成・4スポット定義・QRコード識別情報などのイベント定数
- `src/state/store.ts`：参加者（最大5名）のスタンプ状態・景品引換状態・永続化ロジック
- `src/features/scanner.ts`：`jsqr` によるオフラインQR読み取り（カメラ／画像／4けた番号入力）
- `src/components/venueMap.ts`：大仙公園インタラクティブSVGマップおよび全3会場アクセス図
- `src/components/staffConsole.ts`：遅延読み込みされるスタッフ用管理画面（QRポスター生成・在庫切替）
- `src/styles/tokens.css` / `base.css` / `components.css`：DADS v2.18 準拠のデザインシステム
- `tests/e2e/run-e2e.mjs`：Playwright による実機解像度（375×667 / 393×852）E2E・レイアウト検証スクリプト

### Google ドライブ上の公式参照資料（実行委員会権限が必要）
仕様変更や素材差し替え時は、実行委員会の Google ドライブ共有フォルダから以下の最新資料を参照してください（Public リポジトリのため直リンクや内部予算は記載していません）。
- **`かえる27` フォルダ**
  - `イベント担当`（Google ドキュメント）：スタンプラリーの4スポット運用ルール・景品条件
  - `第15回堺よさこいかえる祭り 企画書.pdf`：開催概要・主催表記・公式SNS・問い合わせ先
  - `★Public / Web素材_第15回`：公式マスコット画像・タイトルロゴ・大仙公園CGパース
- **`かえる26` フォルダ**
  - `ガイドブック_かえる26.pdf`：会場アクセス表記・前回開催実績の参照用

### Public リポジトリ運用上の注意
- 開発段階は Public リポジトリのため、Issue・PR・コミットに **スタッフ認証PIN、QR生トークン、内部予算・原価、個人情報、CloudflareアカウントID／APIキー** などの機密情報を記載しないでください。
- 今後のロードマップおよび未着手要件は GitHub Issues に整理しています。作業を引き継ぐ際は最新の Open Issues を確認してください。

# 開発に参加する方へ

設計の全体像は [design/DESIGN.md](design/DESIGN.md) を先に読んでください。

## 1. 準備（初回のみ）

1. Node.js 20 以上をインストール
2. リポジトリを取得して依存をインストール
   ```
   git clone https://github.com/Hayashiyyyyyy/velash.git
   cd velash
   npm ci
   ```
3. エディタは `.editorconfig` に対応したもの（VS Code など）を推奨。改行コードは自動で LF に揃います

## 2. VS Code で作業する

1. VS Code で `velash-site` フォルダを開く（メニュー「ファイル → フォルダーを開く」）
2. 右下に出る「おすすめの拡張機能」をインストール（日本語化・書式の統一）
3. `Ctrl + Shift + B` で **開発サーバー** が起動 → ブラウザで http://localhost:5173/ を開く
4. `src/` のファイルを編集して保存すると自動でビルドされるので、ブラウザを再読み込みして確認
5. 終わったら「ターミナル → タスクの実行 → チェック」で問題がないか確認

- 生成されるファイル（`docs/assets/css/site.css`・`docs/assets/js/*.js`・`docs/products/`）は VS Code 上で**読み取り専用**です。編集は `src/` で
- ページの文章・構成は `docs/*.html`（index / collection / shop / news / contact）を直接編集します
- スマホ表示は、ブラウザの開発者ツール（F12）の「デバイス表示」で確認できます

## 3. 毎回の作業手順

```
git switch main && git pull
git switch -c feature/<内容>      # 例：feature/news-real-articles
npm run dev                        # 手元で表示（http://localhost:5173/）＋ 保存で自動ビルド
（src/ や docs/*.html を編集 → ブラウザを再読み込みして確認）
npm run check                      # セキュリティ・商品データ・容量のチェック
git add -A && git commit
git push -u origin feature/<内容>
（GitHub でプルリクエストを作成 → テンプレートのチェック項目を埋める）
```

- `main` へ直接 push しない。必ずプルリクエスト経由
- CI（自動チェック）が失敗したらマージしない
- 手元の確認は `npm run dev`（http://localhost:5173/）。HTML ファイルを直接ダブルクリックで開くと一部が動きません

## 4. ブランチ名・コミット

| 種類 | ブランチ名 | 例 |
|------|------|------|
| 機能追加 | `feature/...` | `feature/contact-form-send` |
| 修正 | `fix/...` | `fix/ios-rail-flicker` |
| 文言・画像 | `content/...` | `content/news-2026-12` |

コミットメッセージは「何を・なぜ」を日本語で1行目に。例：`ニュース記事を実データに差し替え（ダミー記事を削除）`

## 5. よくある作業

### 商品を追加・変更する
1. `src/data/products.json` を編集（項目の意味は設計書 §4）
2. 写真を `scripts/images.mjs` の対象に追加して `npm run images`（元データはリポジトリ外。担当者に確認）
3. `npm run build` → `npm run check`（画像の不足や価格の形式ミスを検出）

### 写真を追加する
- 必ず `scripts/images.mjs` 経由で書き出す（複数サイズの WebP が作られる）
- 1枚の上限は 400 KB（ルックブックの2000px版のみ 520 KB）

### 文言を変える
- 英語は名前・ラベルのみ、文章は日本語（設計書 §8）

## 6. やってはいけないこと

- `docs/assets/css/site.css`・`docs/assets/js/*.js`・`docs/products/*.html` を直接編集する（ビルドで上書きされる）
- `src/css/02-adjust.css` にスタイルを足す（整理中の調整層。新しいスタイルは内容に合ったファイルへ）
- インラインの `<script>`・`onclick=""`・`style=""` を書く（CSP で動かない／安全性が下がる）
- 外部の CDN・フォント・解析タグを追加する（設計方針として第三者への通信ゼロ。必要なら事前に相談し CSP と設計書を更新）
- API の管理用トークン・パスワードなどの秘密情報をコミットする
- 設計書の「不採用になった演出」を再導入する

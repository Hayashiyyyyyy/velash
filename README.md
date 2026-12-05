# VE:LASH 公式サイト

ストリートブランド VE:LASH の公式サイト（静的サイト、GitHub Pages で公開）。

- 公開URL：https://hayashiyyyyyy.github.io/velash/
- 設計書：[design/DESIGN.md](design/DESIGN.md)
- 開発の進め方：[CONTRIBUTING.md](CONTRIBUTING.md)
- セキュリティ：[SECURITY.md](SECURITY.md)
- Shopify 接続手順（2027年予定）：[SHOPIFY.md](SHOPIFY.md)

## すぐ始める

```
npm ci             # 初回のみ
npm run dev        # 手元で表示（http://localhost:5173/）＋ src/ を保存すると自動ビルド
npm run build      # src/ → docs/assets/ と商品ページを生成
npm run check      # セキュリティ・商品データ・容量の自動チェック
npm run images     # 写真の再書き出し（元データが手元にある人のみ）
```

## フォルダ

| フォルダ | 中身 |
|------|------|
| `src/` | 編集するソース（JS / CSS / 3Dロゴ / 商品データ） |
| `docs/` | 公開されるサイト。`assets/css`・`assets/js`・`products/` は生成物なので直接編集しない |
| `scripts/` | 自動チェック・写真書き出し |
| `design/` | 設計書（公開されない） |
| `.github/` | CI（プルリクエストごとの自動チェック）・PRテンプレート・依存更新 |

`src/` を変えたら、ビルド後の `docs/` も一緒にコミットしてください（CI が一致を確認します）。

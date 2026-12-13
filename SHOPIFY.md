# Shopify 接続手順（2027年予定）

サイトの購入導線は、すべて `src/js/01-commerce.js` の `Commerce` を経由しています。
ページ側（商品ページ・カート・チェックアウト）のコードは変えずに、裏側だけを Shopify に差し替えられます。

## 購入方法の切り替え（`content/shop.json・content/products/*.json` の `checkout`）
- `"base"`（現在）：商品ページの購入ボタン・ヘッダーの STORE は BASE（`base.url` / `baseStore`）へ移動。カート・チェックアウトページとそのスクリプト（14-cart.js）は生成・配信しない
- `"site"`：サイト内のカート → チェックアウト（下記 provider で動作）

## site モード時の動き（provider: 'local'）
- 商品情報：`content/shop.json・content/products/*.json`（ビルド時にサイトへ埋め込み）
- カート：ブラウザ内（localStorage）に保存
- チェックアウト：`checkout.html`（注文内容の確認のみ。決済・個人情報の入力はなし）

## Shopify に切り替える手順
0. `content/shop.json・content/products/*.json` の `checkout` を `"site"` にする
1. Shopify で商品を登録（色 × サイズのバリエーション）
2. Shopify 管理画面 → アプリ → Headless（または Storefront API）で **公開用 Storefront アクセストークン**を発行
3. `content/shop.json・content/products/*.json` の各商品 `shopify.variants` に、バリエーションIDを記入
   ```json
   "shopify": { "productId": "gid://shopify/Product/123", "variants": { "Black / M": "gid://shopify/ProductVariant/456" } }
   ```
4. `src/js/01-commerce.js` の `SHOP_CONFIG` を設定
   ```js
   provider: 'shopify',
   shopify: { domain: 'velash.myshopify.com', storefrontToken: '（公開トークン）', apiVersion: '2025-01' }
   ```
5. 各ページの Content-Security-Policy の `connect-src` に `https://velash.myshopify.com` を追加
   （`docs/*.html` と、`build.mjs` が読み込む `docs/shop.html`）
6. `npm run build` → 公開

カートの「Checkout」を押すと、Shopify のチェックアウト（決済ページ）へ移動します。
カード情報などの決済データは Shopify 側だけで処理され、このサイトには一切渡りません。

## 注意
- Storefront トークンは「公開用」です。管理用（Admin API）のトークンは絶対にサイトに入れないこと。
- 価格・在庫は Shopify 側を正とし、`content/products/*.json` は表示用データとして同期させる運用を想定しています。
- `ShopifyAdapter` はまだ実際のストアでは動作確認していません。接続時に必ずテストしてください。

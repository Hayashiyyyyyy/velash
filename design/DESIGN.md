# VE:LASH 公式サイト 設計書

最終更新：2026-12-05（CSS・JS整理、CSP強化を反映）　／　対象リポジトリ：`Hayashiyyyyyy/velash`（`main` ブランチ）

---

## 1. 概要

| 項目 | 内容 |
|------|------|
| 目的 | ストリートブランド VE:LASH の公式サイト。ブランドの世界観を伝え、購入（現在は BASE）へ案内する |
| 公開URL | https://hayashiyyyyyy.github.io/velash/ |
| ホスティング | GitHub Pages（`main` ブランチの `docs/` フォルダをそのまま公開） |
| 構成 | 静的サイト（HTML / CSS / JavaScript）＋ビルドスクリプト。サーバー処理・データベースはなし |
| 購入 | 現在は BASE（外部ストア）へ移動。2027年に Shopify でのサイト内購入へ切り替え予定（[SHOPIFY.md](../SHOPIFY.md)） |

> **ポイント**：`docs/` は「公開物」です。設計書などの社内資料は `docs/` に置かないこと（ネットに公開されます）。この設計書は `design/` に置いています。

---

## 2. 全体構成

### 2.1 ディレクトリ

```
velash-site/
├─ src/                    ← 編集するのはここ
│   （商品・ニュースは content/ — content/README.md 参照）
│   ├─ js/NN-*.js          サイト共通スクリプト（番号順に結合）
│   ├─ css/NN-*.css        スタイル（番号順に結合、後のファイルが優先）
│   └─ hero/hero3d.js      トップの3Dロゴ（Three.js）
├─ build.mjs               ビルド：src → docs/assets ＋ 商品ページ生成
├─ scripts/
│   ├─ check.mjs           自動チェック（セキュリティ・商品データ・容量）
│   └─ images.mjs          写真の再書き出し（元画像はリポジトリ外）
├─ docs/                   公開物（手書きHTML ＋ ビルド生成物）
│   ├─ index / collection / shop / news / contact .html  ← 手書き
│   ├─ products/*.html     ← 生成（編集禁止）
│   └─ assets/             ← css・js は生成（編集禁止）、img・fonts は素材
├─ design/                 設計書（非公開）
└─ .github/                CI・PRテンプレート・依存更新の設定
```

### 2.2 ビルドの流れ

```
src/css/*.css ──結合→ 未使用ルールの削除 → 圧縮 ──────────→ docs/assets/css/site.css
src/js/*.js   ──結合（BASEモードでは 15-cart.js を除外）→ 圧縮 → docs/assets/js/site.js
                 └ 先頭に const CATALOG（content/products の公開分）を埋め込み
src/hero/hero3d.js ── Three.js と束ねる（使う部品だけ）→ docs/assets/js/hero.js
content/products/*.json ── 商品ごとのページを生成 ──→ docs/products/<handle>.html
content/news/*.md ───── 一覧・トップ最新3件・記事ページ ─→ docs/news.html / docs/index.html（印の間）/ docs/news/<slug>.html
```

- 生成物（`site.css` / `site.js` / `hero.js` / `products/*.html`）は**手で編集しない**。必ず `src/` を直して `npm run build`。
- CSS は「どのページ・スクリプトにも出てこないクラス／ID」のルールを自動で削除するため、使わなくなったスタイルは配信されない。

---

## 3. ページ構成

| ページ | ファイル | 主な中身 |
|------|------|------|
| トップ | `docs/index.html` | 3Dロゴ（ヒーロー）→ New Drop（商品の横スクロール棚）→ 製品ストーリー（スウェット）→ ルックブック（固定して写真が切り替わる）→ 製品ストーリー（パーカー）→ ニュース |
| コレクション | `docs/collection.html` | シーン（横スクロールの写真列）→ 項目ジャンプバー → ルックブック（写真をタップで商品ページへ） |
| ショップ | `docs/shop.html` | 今買える商品（一覧）→ Coming Soon（3Dビュー） |
| 商品ページ | `docs/products/*.html` | 生成。写真ギャラリー・色・サイズ表・購入ボタン（BASEへ） |
| ニュース | `docs/news.html` | 写真付き記事カード＋カテゴリ絞り込み（記事は現在ダミー） |
| コンタクト | `docs/contact.html` | 問い合わせ先カード＋フォーム（**送信先未接続の試作**） |
| カート／注文確認 | `docs/cart.html` ほか | サイト内購入モード（`checkout: "site"`）のときだけ生成 |

ヘッダー・フッター・メニュー・背景は `src/js/03-core.js` が全ページ共通で描画します。

---

## 4. データ設計（`content/products/*.json`・`content/news/*.md`、書き方は content/README.md）

| キー | 型 | 説明 |
|------|------|------|
| `checkout` | `"base"` / `"site"` | 購入方式。`base`＝BASEへ移動、`site`＝サイト内カート |
| `baseStore` | URL（https） | BASE ストアのトップ |
| `currency` | 文字列 | `JPY` |
| `cutoutImages` | 配列 | 白背景の切り抜き商品写真のID（一覧で余白付き表示にする） |
| `products[]` | 配列 | 商品（下表） |

**商品（`products[]` の1件）**

| キー | 型 | 説明 |
|------|------|------|
| `handle` | 英小文字・数字・ハイフン | URL になる（`products/<handle>.html`）。重複不可 |
| `title` | 文字列 | 商品名 |
| `status` | `active` / `coming_soon` / `archived` | 販売状態 |
| `price` | 整数（円）または `null` | `active` は必須 |
| `description` | 文字列 | 商品説明（日本語） |
| `colors[]` | 配列 | `{ name, swatch, images[] }`。images は `docs/assets/img/` のID |
| `sizes` / `sizeChart` | 配列 / 表 | サイズ展開と実寸 |
| `card` | オブジェクト | 一覧カードの表示（メイン画像・ホバー画像 など） |
| `base.url` | URL（https） | BASE の商品ページ（BASEモードの `active` は必須） |
| `shopify` | オブジェクト | Shopify 接続用のID（未接続） |

形式の誤り・画像の不足は `npm run check` が検出します。

---

## 5. フロントエンド設計

### 5.1 スクリプト（`src/js/`）

番号順に1ファイル（`site.js`）へ結合されます。各ファイルは即時関数で囲み、グローバルに出すのは下の共通部品だけです。

| ファイル | 役割 | 動くページ |
|------|------|------|
| `00-guard.js` | 他サイトの枠内表示を拒否（クリックジャッキング対策）。最初に実行 | 全ページ |
| `01-commerce.js` | 商品データの参照・価格表示・画像サイズ・`esc()`（エスケープ）・カート処理（`Commerce`） | 全ページ |
| `02-frame.js` | **スクロール処理の共通基盤**（`Frame`）と、変化時だけ書き込む `setStyle` / `setClass` | 全ページ |
| `03-core.js` | ヘッダー・メニュー・フッター・背景・商品一覧・ショップの3Dビュー・ニュース絞り込み | 全ページ |
| `04-new-drop.js` | New Drop の棚（カード・矢印・進行バー） | トップ |
| `05-reveal.js` | ページ切替の幕（View Transition 非対応ブラウザ用）・見出しの文字分割・写真の出現・スクロール進行線 | 全ページ |
| `06-film-strip.js` | コレクションのシーン列（PCは縦スクロールで横移動） | コレクション |
| `07-rail-dots.js` | 横スワイプ列の位置ドット・軽い振動 | スマホ |
| `08-clock.js` | フッターの東京時刻 | 全ページ |
| `09-intro.js` | 初回のオープニング演出（1セッション1回） | トップ |
| `10-image-load.js` | 商品画像の読み込み完了後フェードイン | 全ページ |
| `11-fit-type.js` | スマホで大見出しを画面幅に収める | 全ページ |
| `12-reel.js` | ルックブック（固定して写真が切り替わる） | トップ |
| `13-product.js` | 商品ページ（色・サイズ・ギャラリー・下部購入バー） | 商品ページ |
| `14-cart.js` | カート・注文確認（サイト内購入モードのみ配信） | カート |
| `15-story.js` | 製品ストーリー（写真固定＋説明の切替） | トップ |
| `16-interaction.js` | リンク先の先読み・棚のドラッグ・色の丸・見出しのタップ・タブ名 | 全ページ |
| `17-look-nav.js` | コレクションの項目ジャンプバー | コレクション |
| `18-teaser.js` | Collection 02 のティーザー動画（画面に入ったら読み込み・音なし自動再生・一時停止ボタン・画面外で停止。動きを減らす設定／データセーバーでは自動再生しない） | トップ |
| `19-prefetch.js` | 指がリンクに触れた瞬間（PCはマウスを乗せて約0.08秒）に次のページを先読みし、タップ後の切り替えを速くする。データセーバー・低速回線では行わない | 全ページ |
| `20-card-slides.js` | 商品カードの写真スライダー（スマホはスワイプ、PCはカードに乗せると出る矢印で写真送り・最後から最初へ戻る）。下の細い線が今の写真を示す。カードを開かずに別アングル・着用写真が見られる | ショップ・商品ページ |
| `21-shop-filter.js` | ショップのカテゴリ絞り込み（URLに #cat= で残る）と並び替え（新着順・価格順、価格未定は最後）。カードは表示切り替えと並べ替えのみで再描画しない | ショップ |

実行順＝番号順。`04-new-drop.js` が描いたカードに `05-reveal.js` が出現演出を付けるなど、順番に依存する箇所があるため、番号を入れ替える時は動作を確認すること。

**実装ルール（滑らかさ・安全のため必須）**

- スクロールに反応する処理は `Frame.onScroll(fn)` に登録する（独自に `scroll` イベントを増やさない）。スクロール位置は `Frame.y` を使う。
- 1フレーム内では「位置を読む → まとめて書く」の順。読みと書きを交互にしない（毎回レイアウト計算が走りカクつく）。
- スタイル・クラスの更新は `setStyle` / `setClass`（値が変わった時だけ書き込む）。
- 常に動き続けるループは作らない。必要な間だけ動き、止まったら眠る（`Frame.loop`）。
- 動きは `transform` / `opacity` / `translate` / `scale` で作る（GPUで処理される）。`clip-path`・`filter: blur` のアニメーションや `:has()` セレクタは使わない（重い）。
- スマホの横スワイプ列の中で3D回転を使わない（iPhone Safari でちらつく）。
- `innerHTML` に商品データなどの文字を入れる時は必ず `esc()` を通す。

### 5.2 スタイル（`src/css/`）

| ファイル | 役割 |
|------|------|
| `00-fonts.css` | 自前配信フォント（Unbounded / JetBrains Mono） |
| `01-base.css` | 土台：変数・リセット・全ページ共通のレイアウトと部品の基本形 |
| `02-adjust.css` | 調整層：過去の改修で重ねたスマホ／PC別の見た目調整（**新規追加禁止**・将来 01 へ統合） |
| `03-motion.css` | トップのルックブック・見出しの線・小物クラス |
| `04-shop.css` | 商品ページ・カート・注文確認 |
| `05-home.css` | New Drop の棚・背景の軽量化・製品ストーリー |
| `06-interaction.css` | ページ遷移・スクロール連動・触った時の反応・写真の出現 |
| `07-responsive.css` | スマホ／PCの最終レイアウト（見出し・カード・コレクション・ショップ） |
| `08-news.css` / `09-tone.css` / `10-contact.css` | ニュース・トーン調整・コンタクト |
| `11-keyframes.css` | アニメーションの動き定義（雪・メニューの帯・グリッチ見出し・写真のクロスフェード・ページ遷移など）。`npm run check` が「使っているのに定義がない動き」を検出する |
| `12-winter.css` / `13-refine.css` | 冬の背景（雪・夜空）／仕上げ層：小さな文字は本文書体（等幅フォント廃止）、テキストリンクは白＋細い下線、見出し上の小見出しは控えめなグレー、発光・グリッチなし、トップの特集ブロック（.spot） |

ファイルは番号順に結合され、**後ろのファイルほど優先**されます（同じ強さの指定なら後勝ち）。2026-12-05 に、どのページでも使われていないルール・後ろで必ず上書きされて効いていない指定・未使用のアニメーションを削除しました（ソース 170KB → 126KB、見た目は画素比較で完全一致を確認）。

- 新しいスタイルは**内容に合った番号付きファイルを新設するか、該当ファイルに追記**する。`01-base.css` には足さない。
- インラインの `style=""` は CSP で無効になるため禁止。動的な値は JS から `setStyle()`（CSSOM）で入れる。

### 5.3 3Dロゴ（`src/hero/hero3d.js`）

| 項目 | 内容 |
|------|------|
| 描画 | Three.js（r170）。ロゴ画像を薄い板の重ね（PC 36枚／スマホ 22枚）で立体化し、正面はダイヤのパヴェ、側面は鏡面メタルのシェーダー |
| 季節演出 | リース（Hの右の縦棒）・雪。季節が終わったら外す想定 |
| 負荷対策 | 描画解像度に上限（PC 約230万画素）・画面外では停止・スクロール中のスマホは描画を間引く・シェーダーは裏でコンパイルしてから描画開始・きらめき位置は固定値 |
| 見た目 | PC とスマホで同じ設定（スマホは画面幅に収まる大きさで配置） |

---

## 6. セキュリティ設計

| 対策 | 内容 |
|------|------|
| CSP（読み込み許可ルール） | 全ページに同一のポリシー：`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; require-trusted-types-for 'script'; trusted-types default; upgrade-insecure-requests` |
| Trusted Types | HTML を文字列で書き込む全箇所（innerHTML など）が `src/js/00-guard.js` の関所（default ポリシー）を通る。`<script>`・`onerror=` などのイベント属性・`javascript:` リンク・iframe 等を含む HTML は書き込み自体を拒否（esc() の取りこぼしがあっても実行されない）。新しいテンプレートでこれらを使うとページが表示されなくなるので使わない |
| GitHub Actions | 外部のアクションはタグではなくコミットID（40桁）で固定（タグの付け替えによる乗っ取りを防ぐ）。CI は `npm ci --ignore-scripts`（パッケージのインストール時スクリプトを実行しない）と `npm audit signatures`（npmレジストリの署名検証）を実行。固定漏れは `npm run check` が検出。更新は Dependabot がコミットIDごと提案する |
| npm の公開直後バージョン拒否 | `.npmrc` の `min-release-age=7`：公開から7日未満のバージョンはインストールしない（乗っ取られたパッケージの多くは数日以内に発見・削除されるため）。`ignore-scripts=true`：手元でもインストール時スクリプトを実行しない |
| Dependabot の待機期間 | `cooldown`：新バージョンの提案は公開7日後（メジャー更新は14日後）。セキュリティ修正は待たずにすぐ届く |
| ワークフローの静的解析 | `.github/workflows/zizmor.yml`（Trail of Bits の zizmor）：権限の付けすぎ・コマンド注入・認証情報の漏れ・キャッシュ汚染・固定コミットの偽装（impostor commit）を検出し、見つかれば失敗 |
| 公開前のレビュー | main への反映はプルリクエストでオーナー（CODEOWNERS）の承認が必須。承認後に追加の変更があれば承認は取り消し。会話の未解決があればマージ不可 |
| 商品・ニュースの入力チェック | content/ のファイルは信頼しない前提：HTMLタグ禁止・リンクは https か自サイトのみ（外部は noopener）・購入リンクは公式 BASE ストアのみ・画像は存在する名前のみ・鍵やトークンの混入を検出。表示時はすべてエスケープ（scripts/content.mjs） |
| リポジトリ側の強制 | GitHub の設定で「コミットID固定でないアクションは実行不可」「使えるアクションは GitHub 公式＋zizmor のみ」「ワークフローの既定権限は読み取りのみ」 |
| ストレージの安全な利用 | sessionStorage / localStorage は直接触らず 00-guard.js の SESSION / LOCAL を使う（アプリ内ブラウザや制限モードではアクセスだけで例外になり、以降のスクリプトが全停止するため）。npm run check が直接利用を検出 |
| スマホ向けメタ | 全ページに format-detection（数字・日付の自動リンク無効）・theme-color、ズームを禁止しない viewport。npm run check が欠落を検出 |
| 写真・動画のメタデータ | 公開する写真・動画にカメラ情報・撮影位置（GPS）を残さない。写真は npm run images:add（自動で除去）、動画は ffmpeg に -map_metadata -1 を付けて書き出す。npm run check が残っていれば止める |
| 供給網の安全性スコア | OpenSSF Scorecard（.github/workflows/scorecard.yml）を毎週実行し、結果は Security → Code scanning に表示。CodeQL は security-extended（より深い検査セット） |
| 404ページ | docs/404.html（同じCSP・スマホ用メタ、どの階層のURLでも表示が崩れないよう base を固定） |
| インライン禁止 | `<script>` の中身・`onclick` などのイベント属性・`style=""` を使わない（CSPで動作しない＝XSSの入口を塞ぐ） |
| 外部依存なし | フォント・ライブラリを含め全て自サイトから配信。第三者への通信ゼロ |
| エスケープ | HTMLに文字列を埋め込む箇所は `esc()`（JS）／`h()`（build.mjs）を通す |
| 外部リンク | `target="_blank"` には `rel="noopener noreferrer"` |
| 枠内表示の拒否 | `00-guard.js`（GitHub Pages ではヘッダーで `frame-ancestors` を送れないため） |
| フォーム | 入力文字数に上限。現在はどこにも送信しない試作 |
| カート | ブラウザ保存データは読み込み時に形式・数量を検証してから使う |
| 秘密情報 | Shopify の**管理用トークンは絶対にコミットしない**（公開用 Storefront トークンのみ可）。`npm run check` が典型的な形式を検出 |
| 依存関係 | Dependabot が毎週更新PR、CI で `npm audit`（high 以上で失敗） |
| 脆弱性の検知 | GitHub の Dependabot アラート・自動修正PR・シークレットスキャン（秘密情報を含む push を拒否）を有効化。CodeQL がコードを毎週＋PRごとに静的解析 |
| 脆弱性の報告窓口 | GitHub の非公開報告（Security → Report a vulnerability）。`docs/.well-known/security.txt`（RFC 9116）で案内。期限切れは `npm run check` が検出 |
| 公開フォルダの検査 | `docs/` にソースマップ・設定ファイル・鍵などが入ると `npm run check` が失敗 |
| CI の権限 | 読み取りのみ（`contents: read`）、チェックアウトに認証情報を残さない（`persist-credentials: false`） |

**GitHub Pages の制約**：HTTPヘッダー（HSTS・`frame-ancestors` など）を設定できません。これらが必要になったら Cloudflare Pages / Netlify 等への移行を検討します。

現在は通信・フォーム送信・マニフェストを `'none'`（禁止）、動画は自サイトのファイルのみ（`media-src 'self'`）にしています。新しい外部サービス（フォーム送信先・Shopify など）を使う時は、CSP の該当項目（`connect-src` / `form-action` など）に**そのドメインだけ**を追加し、`scripts/check.mjs` の `CSP` も同時に更新します。

---

## 7. パフォーマンス設計

| 項目 | 上限（`npm run check` で検査） |
|------|------|
| `site.js` | 60 KB（現在 約37 KB） |
| `site.css` | 130 KB（現在 約93 KB） |
| `hero.js` | 600 KB（現在 約562 KB・通信時は圧縮で約145 KB） |
| 写真 1枚 | 400 KB（ルックブックの2000px版のみ 520 KB） |
| 動画 1本 | 3 MB（音声なし・720px幅・30fps の H.264 MP4。素材は ffmpeg で書き出す） |

- 写真は端末に合ったサイズを自動選択（`srcset` / `sizes`）。商品写真 640/1000/1600px、撮影写真 800/1200/2000px。
- 画面外の写真は遅延読み込み（`loading="lazy"`）。製品ストーリーの写真は近づいてから読み込む。
- 新しい写真は `scripts/images.mjs` で書き出す（元データから高品質に縮小し WebP 化）。

---

## 8. 文言・デザインのルール

**言葉**

- 英語は**商品名・ラベル**（Shop / News / Lookbook など）だけ。説明文・呼びかけは日本語。
- 定番の英語スローガン（「BREAK THE ORDINARY」「Stay in the loop」など）は使わない。
- 意味のない数値・記号（信号強度・座標などの「それっぽい」表示）は使わない。

**過去に不採用になった演出（再提案しない）**

| 分類 | 内容 |
|------|------|
| 装飾 | ピル型ボタン・グロー・グラデーション文字・カプセル型の赤ラベル・全画像に同じ走査線 |
| 動き | 流れる帯（マーキー）・ブラインド状の写真出現・スクロールでロゴへズーム・1語ずつ点灯する長文・タップの波紋・小枠から全画面に広がる写真 |
| UI | カスタムカーソル・下部ドックナビ・浮遊する購入／トップへ戻るボタン |
| 3D | 服の写真を膨らませた3D・スマホの横スワイプ列の3D回転 |
| 構成 | 主役級の演出の詰め込み（各セクションが主張しすぎない） |

**残すもの**：3Dロゴ（側面メタル＋正面ダイヤ＋Hのリース）、季節のクリスマス要素（季節終了後に外す）。

---

## 9. 開発フロー

詳細な手順は [CONTRIBUTING.md](../CONTRIBUTING.md)。

```
ブランチ作成 → src/ を編集 → npm run build → npm run check → PC/スマホで確認
→ コミット（src と docs を一緒に）→ プルリクエスト → CI（ビルド一致・チェック・脆弱性）
→ レビュー（CODEOWNERS）→ main にマージ → GitHub Pages に自動公開
```

---

## 10. 今後の課題

- [x] CSS の整理（第1段階）：未使用・上書きされて効かない指定を削除し、20ファイルを11ファイルに統合（2026-12-05）
- [ ] CSS の整理（第2段階）：`02-adjust.css` の調整を `01-base.css` に統合し、`!important` を減らす（画素比較テストで確認しながら）
- [ ] コンタクトフォーム・ニュースレターの送信先を接続（CSP に送信先ドメインを追加）
- [ ] ニュース記事の実データ化（記事ページの生成を build.mjs に追加）
- [ ] Shopify 接続（[SHOPIFY.md](../SHOPIFY.md)）
- [ ] 表示テストの自動化（主要ページのスクリーンショット比較を CI に追加）
- [ ] 季節要素（リース・雪）の切り替えを設定ファイル化

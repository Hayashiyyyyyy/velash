# 商品・ニュースの追加方法（開発チーム向け）

商品とニュースは、このフォルダ `content/` のファイルを**手で書く**だけで追加・更新できます。
ファイルを保存して `npm run build` すると、ショップ・商品ページ・ニュース一覧・トップの最新ニュース・記事ページが自動で作られます。
公開前には `npm run check` が、書き間違いや危険な内容（スクリプト・怪しいリンクなど）を自動で止めます。

```
content/
  shop.json               ショップ全体の設定（BASEのURLなど。普段は触らない）
  products/<id>.json      商品 1つ = ファイル 1つ
  news/<日付>-<名前>.md    ニュース 1本 = ファイル 1つ
```

---

## ニュースを出す

### 1. ひな形を作る（手で新しいファイルを作ってもOK）

```
npm run new:news -- --slug holiday-popup --title "HOLIDAY POP UP 開催のお知らせ" --category "POP UP"
```

`content/news/2026-12-24-holiday-popup.md` のようなファイルができます。

### 2. 中身を書く

```
---
title: HOLIDAY POP UP 開催のお知らせ
date: 2026-12-24
category: POP UP
image: shoot2/dsc08903
focus: 50% 40%
summary: 12月24日、東京で1日限りのポップアップを開催します。
draft: false
---

本文はここに書きます。空行で段落が分かれます。

## 開催概要

- 日時：12月24日（木）12:00〜19:00
- 場所：東京

詳しくは[ショップ](shop.html)と[Instagram](https://www.instagram.com/)で。
```

| 項目 | 内容 |
|------|------|
| title | タイトル（80文字まで） |
| date | 日付 `YYYY-MM-DD`。**ファイル名の先頭と同じ日付**にする |
| category | `RELEASE` / `LOOKBOOK` / `POP UP` / `INFO` のどれか |
| image | 一覧と記事の上に出る写真の名前（`docs/assets/img` 内の名前。サイズ・拡張子は付けない） |
| focus | 写真を切り抜く時に残す位置（`横% 縦%`。省略可） |
| summary | 記事の冒頭に出る一文（160文字まで。省略可） |
| draft | `true` の間は公開されない。公開する時に `false` |

**本文で使える書き方**（これ以外はそのまま文字として表示されます）

| 書き方 | 表示 |
|--------|------|
| 空行 | 段落の区切り |
| `## 見出し` / `### 小見出し` | 見出し |
| `- 項目` | 箇条書き |
| `**太字**` | 太字 |
| `[文字](shop.html)` / `[文字](https://…)` | リンク（サイト内のページか `https://` のみ。外部リンクは新しいタブで開く） |

HTMLタグ（`<div>` など）は使えません。書くと `npm run check` が止めます。

---

## 商品を追加する

### 1. ひな形を作る

```
npm run new:product -- --handle winter-beanie --title "Winter Beanie" --category Accessories --price 5500
```

`content/products/winter-beanie.json` ができます。最初は `"status": "draft"`（非公開）です。

### 2. 写真を追加する

```
npm run images:add -- 写真1.jpg 写真2.jpg --name winter-beanie
```

写真がサイト用のサイズ（640 / 1000 / 1600px）と形式（WebP・AVIF）に変換され、`winter-beanie-1`、`winter-beanie-2` という名前で使えるようになります。
フォルダを指定するとフォルダ内の写真をまとめて変換します。元の写真の位置情報などは引き継がれません。

### 3. 中身を書く

| 項目 | 内容 |
|------|------|
| order | ショップでの並び順（小さいほど先頭） |
| handle | 商品ID（英小文字・数字・`-`）。**ファイル名と同じ**にする |
| title | 商品名 |
| category | `Outerwear` / `Hoodies` / `Sweatshirts` / `T-Shirts` / `Accessories` |
| status | `draft`（非公開）/ `coming_soon`（COMING SOON）/ `active`（AVAILABLE NOW＝販売中）/ `sold_out`（SOLD OUT）/ `archived`（ARCHIVE＝販売終了） |
| isNew | `true` で「New」表示 |
| price | 価格（円・整数）。未定なら `null` |
| description | 商品説明（300文字まで） |
| colors | 色ごとに `name`（色名）・`swatch`（色の丸 `#111111`）・`images`（写真の名前のリスト） |
| sizes | サイズのリスト。未定なら `[]` |
| sizeChart | サイズ表（既存の商品を参考に。なければ `null`） |
| card | 一覧カードの写真（`image`：最初の写真、`hover`：PCでマウスを乗せた時の写真、`photo`：`true`＝写真をタイルいっぱいに、`false`＝白背景の商品写真として小さめに） |
| base.url | BASE の商品ページURL（`https://velash.base.shop/` のページのみ）。販売中（active）は必須 |

### 4. 公開する

`status` を `coming_soon` か `active` にして、`npm run build` → `npm run check`。

---

## 販売状況を変える（売り切れ・再販・販売終了）

販売状況は **商品ファイルの `"status"` 1か所だけ** で決まります。カード・商品ページ・ボタン・トップ／ショップの「Coming soon」表記・構造化データはすべて自動で切り替わります（同じ商品を複数ファイルで直す必要はありません）。

| status | サイトの表示 | 必要な項目 |
|---|---|---|
| `active` | AVAILABLE NOW・価格・「BUY NOW ↗」（BASEの商品ページへ）・スマホは下部に購入バー。一覧の先頭に並ぶ | `price`、`base.url` |
| `coming_soon` | COMING SOON。価格・購入ボタンは出ない | — |
| `sold_out` | SOLD OUT・価格。購入ボタンは出ず、「再入荷のお知らせを受け取る（BASE）↗」を表示 | `base.url`（あれば再入荷通知リンクを表示） |
| `archived` | ARCHIVE。価格・購入ボタンは出ない（ページ・写真は閲覧できる） | — |

**更新の手順**：BASE の管理画面で在庫を確認 → `content/products/<商品>.json` の `status` を書き換え → `npm run build` → `npm run check` → 公開。
在庫はサイトに自動では連動しません（BASE の管理用APIキーをサイトに置かないため）。BASE で売り切れ・再販にしたら、同じ日にこちらも更新してください。`memo` 欄は社内メモで、サイトには公開されません。

## 公開までの流れ（共通）

1. ブランチを切る：`git switch -c news/holiday-popup`
2. ファイルを書く → `npm run dev` で見た目を確認（http://localhost:5173、保存すると自動で作り直し）
3. `npm run build` → `npm run check`（`ok` と出ればOK。`FAIL` の行に直す場所が書いてある）
4. コミットしてプルリクエストを出す → 自動チェック（CI）が通り、レビューでOKならマージ → 数分で公開

## 注意（セキュリティ）

- 鍵・トークン・パスワードは**絶対に**ファイルに書かない（`npm run check` も検出します）
- 購入リンクは公式 BASE ストアのページのみ（ほかのURLは `npm run check` が止めます）
- 外部サイトへのリンクは `https://` のみ。リンク先が信頼できるかはレビューで確認する
- 写真は自分たちが権利を持つものだけを使う

## プライバシーポリシー（草案）

草案は `content/drafts/privacy.html`（非公開）。【要確認】の箇所（事業者名・所在地の扱い・保存期間・制定日）をすべて埋めてから `docs/privacy.html` に移し、`npm run build` → `npm run check`。移すとフッターのリンク・サイトマップ・OGPが自動で付きます。【要確認】が残っていると check が公開を止めます。

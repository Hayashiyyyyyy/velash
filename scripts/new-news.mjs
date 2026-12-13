// Make a new news post file from the template.
//   npm run new:news -- --slug holiday-popup --title "HOLIDAY POP UP 開催" --category "POP UP" --image shoot2/dsc08903
// Every option is optional; anything left out is filled with a placeholder you then edit by hand.
// The post is created as a draft (draft: true) — change it to false when it is ready to publish.
import { writeFileSync, mkdirSync } from 'node:fs';
import { NEWS_CATEGORIES } from './content.mjs';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split(/\s*--/).filter(Boolean).map((a) => {
  const i = a.indexOf(' '); return i < 0 ? [a, 'true'] : [a.slice(0, i), a.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')];
}));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // Japan date
const date = args.date || today;
const slug = (args.slug || 'post').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'post';
const category = NEWS_CATEGORIES.includes((args.category || '').toUpperCase()) ? args.category.toUpperCase() : 'INFO';
const file = `content/news/${date}-${slug}.md`;
mkdirSync('content/news', { recursive: true });
const create = (body) => {
  try { writeFileSync(file, body, { flag: 'wx' }); }   // "wx": create only — never overwrite an existing post
  catch (e) { if (e.code === 'EEXIST') { console.error(`${file} already exists — choose another --slug`); process.exit(1); } throw e; }
};
create(`---
title: ${args.title || 'ここにタイトル'}
date: ${date}
category: ${category}
# photo shown on the list and at the top of the post (a name from docs/assets/img, without the size / extension)
image: ${args.image || 'shoot/dsc08707'}
# which part of the photo to keep in the cropped thumbnails (horizontal% vertical%)
focus: 50% 40%
summary: ${args.summary || ''}
# true = not published yet. Change to false when the post is ready.
draft: true
---

ここに本文を書きます。空行で段落が分かれます。

## 見出し

- 箇条書き
- **太字** や [リンク](shop.html) も使えます
`);
console.log(`created ${file}\nnext: edit it, set "draft: false", then npm run build && npm run check`);

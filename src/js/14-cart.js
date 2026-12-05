/* VE:LASH cart page + checkout preview.
   Everything rendered here comes from the catalogue (looked up by variant id), never from raw storage text. */
(() => {
  const cartRoot = document.getElementById('cart-root');
  const coRoot = document.getElementById('checkout-root');
  if (!cartRoot && !coRoot) return;

  const thumb = (v) => imgSet(v.color.images[0]);
  const lineInfo = (l) => `
    <a class="cl-img" href="${productUrl(l.variant.product, l.variant.color.name)}"><img src="${thumb(l.variant).small}" alt="${esc(l.variant.product.title)}" loading="lazy" decoding="async"></a>
    <div class="cl-info">
      <a class="cl-name" href="${productUrl(l.variant.product, l.variant.color.name)}">${esc(l.variant.product.title)}</a>
      <p class="cl-var">${esc(l.variant.color.name)} / ${esc(l.variant.size)}</p>
      <p class="cl-unit">${money(l.variant.price)}</p>`;

  const summary = (cart, cta) => `
    <aside class="cart-sum">
      <dl>
        <div><dt>小計</dt><dd>${money(cart.subtotal)}</dd></div>
        <div><dt>送料</dt><dd>決済時に計算</dd></div>
        <div class="sum-total"><dt>合計</dt><dd>${money(cart.subtotal)}</dd></div>
      </dl>
      ${cta}
    </aside>`;

  function renderCart(cart) {
    if (!cart.lines.length) {
      cartRoot.innerHTML = '<div class="cart-empty"><p>カートは空です。</p><a class="add-btn" href="shop.html">Shop now</a></div>';
      return;
    }
    cartRoot.innerHTML = `
      <ul class="cart-lines">${cart.lines.map((l) => `
        <li class="cart-line" data-id="${esc(l.id)}">${lineInfo(l)}
            <div class="qty" role="group" aria-label="数量">
              <button type="button" data-step="-1" aria-label="1つ減らす">−</button><span>${l.qty}</span><button type="button" data-step="1" aria-label="1つ増やす">+</button>
            </div>
            <button type="button" class="cl-remove" data-remove>削除</button>
          </div>
          <p class="cl-total">${money(l.total)}</p>
        </li>`).join('')}
      </ul>
      ${summary(cart, '<button type="button" class="add-btn" id="go-checkout">Checkout</button><a class="section-link" href="shop.html">Continue shopping</a>')}`;
  }

  if (cartRoot) {
    const draw = () => Commerce.getCart().then(renderCart);
    cartRoot.addEventListener('click', async (e) => {
      const line = e.target.closest('[data-id]');
      if (e.target.closest('#go-checkout')) { location.href = await Commerce.checkoutUrl(); return; }
      if (!line) return;
      const id = line.dataset.id;
      const cart = await Commerce.getCart();
      const cur = cart.lines.find((l) => l.id === id);
      if (!cur) return;
      if (e.target.closest('[data-remove]')) await Commerce.update(id, 0);
      const step = e.target.closest('[data-step]');
      if (step) await Commerce.update(id, cur.qty + Number(step.dataset.step));
    });
    addEventListener('cart:change', (e) => renderCart(e.detail));
    draw();
  }

  if (coRoot) {
    Commerce.getCart().then((cart) => {
      if (!cart.lines.length) { coRoot.innerHTML = '<div class="cart-empty"><p>カートは空です。</p><a class="add-btn" href="shop.html">Shop now</a></div>'; return; }
      coRoot.innerHTML = `
        <ul class="cart-lines is-review">${cart.lines.map((l) => `
          <li class="cart-line">${lineInfo(l)}<p class="cl-var">数量 ${l.qty}</p></div><p class="cl-total">${money(l.total)}</p></li>`).join('')}
        </ul>
        ${summary(cart, `
          <p class="co-note">オンライン決済は現在準備中です。<br>2027年にShopifyでの決済（クレジットカード・各種ペイ）に対応予定です。ご購入のご相談はお問い合わせください。</p>
          <button type="button" class="add-btn" disabled aria-disabled="true">お支払いへ進む（準備中）</button>
          <a class="section-link" href="contact.html">お問い合わせ</a>
          <a class="section-link" href="cart.html">カートに戻る</a>`)}`;
    });
  }
})();

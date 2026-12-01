/* Shopping cart stored in the browser (localStorage).
   Only ids + quantities are stored; prices always come from the server. */
(function () {
  const KEY = 'seven_cart_v1';

  const Cart = {
    items() {
      try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
    },
    save(items) {
      localStorage.setItem(KEY, JSON.stringify(items));
      Cart.updateBadge();
    },
    addProduct(productId, qty = 1) {
      const items = Cart.items();
      const found = items.find((i) => i.type === 'product' && i.productId === productId);
      if (found) found.qty = Math.min(50, found.qty + qty);
      else items.push({ type: 'product', productId, qty });
      Cart.save(items);
    },
    addCake(design, preview) {
      const items = Cart.items();
      items.push({ type: 'cake', design, preview, qty: 1 });
      Cart.save(items);
    },
    setQty(index, qty) {
      const items = Cart.items();
      if (!items[index]) return;
      items[index].qty = Math.max(1, Math.min(50, qty));
      Cart.save(items);
    },
    remove(index) {
      const items = Cart.items();
      items.splice(index, 1);
      Cart.save(items);
    },
    clear() { Cart.save([]); },
    count() { return Cart.items().reduce((s, i) => s + i.qty, 0); },
    // What we send to the server
    payload() {
      return Cart.items().map((i) => (i.type === 'product'
        ? { type: 'product', productId: i.productId, qty: i.qty }
        : { type: 'cake', design: i.design, qty: i.qty }));
    },
    async quote() {
      const res = await fetch('/api/cart/quote', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: Cart.payload() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gabim');
      return data;
    },
    updateBadge() {
      document.querySelectorAll('[data-cart-count]').forEach((el) => {
        const n = Cart.count();
        el.textContent = n || '';
        el.dataset.n = n;
      });
    },
  };

  window.lek = (n) => `${Math.round(Number(n) || 0).toLocaleString('de-DE')} L`;

  window.toast = function (html) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = html;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 3200);
  };

  window.Cart = Cart;

  document.addEventListener('DOMContentLoaded', () => {
    Cart.updateBadge();
    const toggle = document.querySelector('.nav-toggle');
    if (toggle) toggle.addEventListener('click', () => {
      const open = document.querySelector('.nav').classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });

    // Quantity steppers (+ / −) anywhere on the page
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-step]');
      if (!btn) return;
      const input = btn.parentElement.querySelector('input');
      input.value = Math.max(1, Math.min(50, (parseInt(input.value, 10) || 1) + Number(btn.dataset.step)));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // "Add to cart" buttons on the menu
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-product]');
      if (!btn) return;
      const card = btn.closest('[data-product]');
      const qty = parseInt(card.querySelector('input')?.value, 10) || 1;
      Cart.addProduct(Number(btn.dataset.addProduct), qty);
      toast(`✓ ${btn.dataset.name} u shtua në shportë <a href="/shporta">Shiko shportën →</a>`);
    });
  });
})();

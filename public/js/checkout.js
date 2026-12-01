/* Cart page + checkout page */
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const show = (id, on) => document.getElementById(id)?.classList.toggle('hidden', !on);

  // ---------- Cart page ----------
  async function renderCart() {
    const box = document.getElementById('cart-lines');
    if (!box) return;
    const items = Cart.items();
    if (!items.length) { show('cart-empty', true); show('cart-full', false); return; }
    show('cart-empty', false); show('cart-full', true);

    let quote;
    try { quote = await Cart.quote(); show('cart-error', false); }
    catch (err) {
      const el = document.getElementById('cart-error');
      el.textContent = `${err.message}. Hiqni artikullin që nuk është më i disponueshëm.`;
      show('cart-error', true);
      quote = { lines: [], subtotal: 0 };
    }

    box.innerHTML = items.map((item, i) => {
      const line = quote.lines.find((l) => l.index === i);
      let thumb = '🍰';
      if (item.type === 'cake' && item.preview && window.CakeRender) thumb = CakeRender.renderCake(item.preview);
      else if (line && line.image && /^\/(img|uploads)\//.test(line.image)) thumb = `<img src="${esc(line.image)}" alt="" loading="lazy">`;
      return `<div class="cart-item">
        <div class="cart-thumb">${thumb}</div>
        <div>
          <h4>${esc(line ? line.name : 'Artikull i padisponueshëm')}</h4>
          ${line ? `<span class="small muted">${lek(line.unitPrice)} / ${esc(line.unit)}</span>` : ''}
          ${line && line.details.length ? `<ul>${line.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
        </div>
        <div class="right">
          <b>${line ? lek(line.lineTotal) : '–'}</b>
          <div class="qty"><button type="button" data-step="-1" aria-label="Më pak">−</button>
            <input type="number" min="1" max="50" value="${item.qty}" data-index="${i}" aria-label="Sasia">
            <button type="button" data-step="1" aria-label="Më shumë">+</button></div>
          <button class="link-btn" data-remove="${i}">Hiq</button>
        </div>
      </div>`;
    }).join('');
    document.getElementById('subtotal').textContent = lek(quote.subtotal);
  }

  document.addEventListener('change', (e) => {
    if (e.target.matches('#cart-lines input[data-index]')) {
      Cart.setQty(Number(e.target.dataset.index), parseInt(e.target.value, 10) || 1);
      renderCart();
    }
  });
  document.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) { Cart.remove(Number(rm.dataset.remove)); renderCart(); }
  });

  // ---------- Checkout page ----------
  const form = document.getElementById('checkout');
  let currentQuote = null;

  function updateTotals() {
    if (!form || !currentQuote) return;
    const delivery = form.elements.fulfillment.value === 'delivery';
    const fee = delivery && currentQuote.subtotal < Number(form.dataset.freeFrom) ? Number(form.dataset.fee) : 0;
    document.getElementById('subtotal').textContent = lek(currentQuote.subtotal);
    document.getElementById('fee').textContent = delivery ? (fee ? lek(fee) : 'Falas') : '—';
    document.getElementById('grand').textContent = lek(currentQuote.subtotal + fee);
    show('address-field', delivery);
  }

  async function initCheckout() {
    if (!form) return;
    if (!Cart.items().length) { show('cart-empty', true); return; }
    show('checkout', true);
    try { currentQuote = await Cart.quote(); }
    catch (err) { showError(err.message); return; }

    document.getElementById('mini-lines').innerHTML = currentQuote.lines.map((l) =>
      `<div style="display:flex;justify-content:space-between;gap:1rem;padding:.4rem 0;border-bottom:1px dashed var(--line)">
        <span>${l.qty} × ${esc(l.name)}</span><b>${lek(l.lineTotal)}</b></div>`).join('');

    const minDate = currentQuote.hasCake ? form.dataset.cakeMinDate : form.dataset.minDate;
    form.elements.wantedDate.min = minDate;
    if (!form.elements.wantedDate.value || form.elements.wantedDate.value < minDate) form.elements.wantedDate.value = minDate;
    show('cake-note', currentQuote.hasCake);

    // remember the customer for next time
    try {
      const saved = JSON.parse(localStorage.getItem('seven_customer') || '{}');
      ['name', 'phone', 'email', 'address'].forEach((k) => { if (saved[k]) form.elements[k].value = saved[k]; });
    } catch { /* ignore */ }
    updateTotals();
  }

  function showError(msg) {
    const el = document.getElementById('form-error');
    el.textContent = msg; show('form-error', true);
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  if (form) {
    form.addEventListener('change', updateTotals);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      show('form-error', false);
      if (!form.elements.name.value.trim() || !form.elements.phone.value.trim()) return showError('Ju lutem plotësoni emrin dhe telefonin.');
      if (form.elements.fulfillment.value === 'delivery' && form.elements.address.value.trim().length < 5) return showError('Ju lutem shkruani adresën e dërgesës.');

      const btn = document.getElementById('submit-btn');
      btn.disabled = true; btn.textContent = 'Duke dërguar…';
      const customer = {
        name: form.elements.name.value, phone: form.elements.phone.value, email: form.elements.email.value,
        fulfillment: form.elements.fulfillment.value, address: form.elements.address.value,
        wantedDate: form.elements.wantedDate.value, wantedTime: form.elements.wantedTime.value, notes: form.elements.notes.value,
      };
      try {
        const res = await fetch('/api/orders', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: Cart.payload(), customer }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Porosia nuk u dërgua');
        localStorage.setItem('seven_customer', JSON.stringify({ name: customer.name, phone: customer.phone, email: customer.email, address: customer.address }));
        Cart.clear();
        window.location.href = `/porosia/${encodeURIComponent(data.code)}`;
      } catch (err) {
        showError(err.message);
        btn.disabled = false; btn.textContent = 'Dërgo porosinë';
      }
    });
  }

  renderCart();
  initCheckout();
})();

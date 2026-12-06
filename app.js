/* Laku · Kasir UMKM — vanilla JS, IndexedDB, offline-first */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rp = n => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');
const num = v => +String(v ?? '').replace(/[^\d]/g, '') || 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const hm = d => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const longDate = d => new Date(d).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- storage (IndexedDB with in-memory cache) ---------- */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('laku-kasir', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('products', { keyPath: 'id' });
        d.createObjectStore('trx', { keyPath: 'id' }).createIndex('day', 'day');
        d.createObjectStore('meta', { keyPath: 'k' });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode = 'readonly') { return this.db.transaction(store, mode).objectStore(store); },
  all(store) { return new Promise((res, rej) => { const r = this.tx(store).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  put(store, v) { return new Promise((res, rej) => { const r = this.tx(store, 'readwrite').put(v); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  del(store, k) { return new Promise((res, rej) => { const r = this.tx(store, 'readwrite').delete(k); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  clear(store) { return new Promise((res, rej) => { const r = this.tx(store, 'readwrite').clear(); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  async putMany(store, arr) {
    await new Promise((res, rej) => { const t = this.db.transaction(store, 'readwrite'); const s = t.objectStore(store); arr.forEach(v => s.put(v)); t.oncomplete = res; t.onerror = () => rej(t.error); });
  }
};

const S = { products: [], trx: [], shop: { name: '', addr: '', note: 'Terima kasih, sampai jumpa lagi!', low: 5 }, cart: new Map(), cat: 'Semua', method: 'tunai', range: 1 };

/* ---------- demo data ---------- */
const DEMO = [
  ['☕', 'Kopi Susu Gula Aren', 'Kopi', 18000, 7000, 40], ['☕', 'Americano', 'Kopi', 15000, 5000, 35], ['🥛', 'Cappuccino', 'Kopi', 20000, 8000, 30],
  ['🧋', 'Es Kopi Pandan', 'Kopi', 22000, 9000, 4], ['🍵', 'Matcha Latte', 'Non-kopi', 23000, 10000, 25], ['🍫', 'Cokelat Panas', 'Non-kopi', 19000, 7500, 20],
  ['🍋', 'Es Teh Lemon', 'Non-kopi', 12000, 3500, 50], ['🥤', 'Air Mineral', 'Non-kopi', 6000, 3000, 60], ['🥐', 'Croissant Mentega', 'Makanan', 17000, 8000, 3],
  ['🍞', 'Roti Bakar Cokelat', 'Makanan', 16000, 6000, 18], ['🍟', 'Kentang Goreng', 'Makanan', 15000, 6000, 22], ['🍜', 'Mie Goreng Spesial', 'Makanan', 20000, 9000, 15],
  ['🍌', 'Pisang Goreng Keju', 'Camilan', 13000, 5000, 0], ['🍪', 'Cookies Cokelat', 'Camilan', 9000, 3500, 30], ['🥟', 'Dimsum Ayam (3 pcs)', 'Camilan', 14000, 6500, 24], ['🍩', 'Donat Gula', 'Camilan', 8000, 3000, 12]
];
function demoProducts() { return DEMO.map(([icon, name, cat, price, cost, stock]) => ({ id: uid(), icon, name, cat, price, cost, stock, created: Date.now() })); }
function demoTrx(products) {
  const out = [], now = new Date(), weights = products.map((p, i) => 1 + ((i * 7) % 5));
  for (let d = 29; d >= 0; d--) {
    const day = new Date(now); day.setDate(now.getDate() - d);
    const n = d === 0 ? 9 : 14 + Math.round(Math.sin(d * 0.7) * 5 + ((d * 13) % 9)) + (day.getDay() % 6 === 0 ? 8 : 0);
    for (let i = 0; i < n; i++) {
      const at = new Date(day); at.setHours(8 + Math.floor((i / n) * 12), (i * 17) % 60, (i * 31) % 60, 0);
      if (d === 0 && at > now) continue;
      const items = [], k = 1 + ((i + d) % 3);
      for (let j = 0; j < k; j++) {
        let r = ((i * 31 + j * 17 + d * 7) % weights.reduce((a, b) => a + b, 0)), idx = 0;
        while (r >= weights[idx]) { r -= weights[idx]; idx++; }
        const p = products[idx], ex = items.find(x => x.id === p.id);
        ex ? ex.qty++ : items.push({ id: p.id, icon: p.icon, name: p.name, price: p.price, cost: p.cost, qty: 1 + ((i + j) % 4 === 0 ? 1 : 0) });
      }
      const sub = items.reduce((a, b) => a + b.price * b.qty, 0), method = ['tunai', 'tunai', 'qris', 'tunai', 'transfer'][(i + d) % 5];
      const cash = method === 'tunai' ? Math.ceil(sub / 10000) * 10000 + (i % 3 === 0 ? 10000 : 0) : sub;
      out.push({ id: '', day: dayKey(at), at: at.toISOString(), items, sub, disc: 0, total: sub, method, cash, change: cash - sub, void: false, demo: true });
    }
  }
  numberTrx(out);
  return out;
}
function numberTrx(list) {
  const per = {};
  list.sort((a, b) => a.at.localeCompare(b.at)).forEach(t => { per[t.day] = (per[t.day] || 0) + 1; t.id = `TRX-${t.day.slice(2).replace(/-/g, '')}-${String(per[t.day]).padStart(3, '0')}`; });
}
async function seedDemo() {
  const ps = demoProducts(), ts = demoTrx(ps);
  await DB.clear('products'); await DB.clear('trx');
  await DB.putMany('products', ps); await DB.putMany('trx', ts);
  S.products = ps; S.trx = ts; S.cart.clear();
}

/* ---------- toast ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); }

/* ---------- navigation ---------- */
function show(view) {
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.view === view));
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + view));
  closeSheet();
  ({ kasir: renderPOS, produk: renderProducts, riwayat: renderHistory, laporan: renderReport, setelan: renderSettings })[view]();
  try { history.replaceState(null, '', '#' + view); } catch (_) {}
}
$('#nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.view); });

/* ---------- POS ---------- */
const cats = () => ['Semua', ...new Set(S.products.map(p => p.cat))];
function renderCats() {
  if (!cats().includes(S.cat)) S.cat = 'Semua';
  $('#cats').innerHTML = cats().map(c => `<button type="button" class="${c === S.cat ? 'on' : ''}" data-c="${esc(c)}" aria-pressed="${c === S.cat}">${esc(c)}</button>`).join('');
}
$('#cats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.cat = b.dataset.c; renderCats(); renderGrid(); });
function renderGrid() {
  const q = $('#q').value.trim().toLowerCase();
  const list = S.products.filter(p => (S.cat === 'Semua' || p.cat === S.cat) && (!q || p.name.toLowerCase().includes(q))).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
  $('#grid').innerHTML = list.length ? list.map(p => {
    const inCart = S.cart.get(p.id) || 0, out = p.stock <= 0, low = !out && p.stock <= S.shop.low;
    return `<button type="button" class="item" data-id="${p.id}" ${out ? 'disabled' : ''} aria-label="${esc(p.name)}, ${rp(p.price)}${out ? ', stok habis' : ''}">
      ${inCart ? `<span class="badge">${inCart}</span>` : ''}<span class="ic" aria-hidden="true">${esc(p.icon || '📦')}</span><b>${esc(p.name)}</b>
      <span class="st ${out || low ? 'low' : ''}">${out ? 'Stok habis' : `Stok ${p.stock}`}</span><span class="pr">${rp(p.price)}</span></button>`;
  }).join('') : S.products.length ? `<div class="empty"><b>Produk tidak ditemukan</b>Coba kata kunci lain.</div>` : `<div class="empty"><b>Belum ada produk</b>Tambahkan produk pertamamu, lalu mulai mencatat penjualan.<br><button class="btn" type="button" onclick="show('produk');openProd()">+ Tambah produk</button></div>`;
}
$('#q').addEventListener('input', renderGrid);
$('#grid').addEventListener('click', e => { const b = e.target.closest('.item'); if (b && !b.disabled) addToCart(b.dataset.id); });

function addToCart(id, d = 1) {
  const p = S.products.find(x => x.id === id); if (!p) return;
  const q = (S.cart.get(id) || 0) + d;
  if (q > p.stock) { toast(`Stok ${p.name} tinggal ${p.stock}`); return; }
  q <= 0 ? S.cart.delete(id) : S.cart.set(id, q);
  renderCart(); renderGrid();
}
function totals() {
  let sub = 0;
  S.cart.forEach((q, id) => { const p = S.products.find(x => x.id === id); if (p) sub += p.price * q; });
  const dv = num($('#disc').value), disc = Math.min(sub, $('#discType').value === 'pct' ? Math.round(sub * Math.min(100, dv) / 100) : dv);
  return { sub, disc, total: sub - disc };
}
function renderCart() {
  const ul = $('#lines');
  if (!S.cart.size) ul.innerHTML = `<li class="none"><svg viewBox="0 0 24 24"><path d="M3 7h18M5 7l1 12h12l1-12M9 7V5a3 3 0 0 1 6 0v2"/></svg>Belum ada pesanan.<br>Ketuk produk untuk menambahkan.</li>`;
  else ul.innerHTML = [...S.cart].map(([id, q]) => {
    const p = S.products.find(x => x.id === id); if (!p) return '';
    return `<li><div><div class="nm">${esc(p.icon)} ${esc(p.name)}</div><div class="each">${rp(p.price)} × ${q}</div></div>
      <div class="lt">${rp(p.price * q)}</div><span></span>
      <div class="qty"><button type="button" data-d="-1" data-id="${id}" aria-label="Kurangi ${esc(p.name)}">−</button><span>${q}</span><button type="button" data-d="1" data-id="${id}" aria-label="Tambah ${esc(p.name)}">+</button></div></li>`;
  }).join('');
  const t = totals(), n = [...S.cart.values()].reduce((a, b) => a + b, 0);
  $('#sub').textContent = rp(t.sub); $('#tot').textContent = rp(t.total);
  $('#payBtn').disabled = !S.cart.size;
  $('#fabCount').textContent = n; $('#fabTot').textContent = rp(t.total);
  $('#cartFab').classList.toggle('hide', !S.cart.size);
}
$('#lines').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) addToCart(b.dataset.id, +b.dataset.d); });
$('#clearCart').addEventListener('click', () => { if (!S.cart.size) return; S.cart.clear(); $('#disc').value = ''; renderCart(); renderGrid(); });
['input', 'change'].forEach(ev => { $('#disc').addEventListener(ev, () => { moneyInput($('#disc'), $('#discType').value === 'rp'); renderCart(); }); $('#discType').addEventListener(ev, renderCart); });
function renderPOS() { renderCats(); renderGrid(); renderCart(); $('#today').textContent = longDate(new Date()); }

/* mobile sheet */
let scrim;
function openSheet() { if (!scrim) { scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.onclick = closeSheet; document.body.appendChild(scrim); } $('#cart').classList.add('open'); scrim.classList.add('on'); }
function closeSheet() { $('#cart').classList.remove('open'); scrim && scrim.classList.remove('on'); }
$('#cartFab').addEventListener('click', openSheet);
$('#sheetX').addEventListener('click', closeSheet);
$('.cart-h').addEventListener('click', e => { if (e.target === e.currentTarget && matchMedia('(max-width:860px)').matches) closeSheet(); });

/* money inputs */
function moneyInput(el, fmt = true) { if (!fmt) return; const pos = el.value.length - el.selectionStart, v = num(el.value); el.value = v ? v.toLocaleString('id-ID') : ''; try { const p = Math.max(0, el.value.length - pos); el.setSelectionRange(p, p); } catch (_) {} }

/* ---------- payment ---------- */
const payDlg = $('#payDlg');
function openPay() {
  if (!S.cart.size) return;
  const t = totals(); $('#payTot').textContent = rp(t.total);
  S.method = 'tunai'; setMethod('tunai');
  const notes = [...new Set([t.total, ...[2000, 5000, 10000, 20000, 50000, 100000].map(u => Math.ceil(t.total / u) * u)])].filter(v => v >= t.total).sort((a, b) => a - b).slice(0, 6);
  $('#quick').innerHTML = notes.map((v, i) => `<button type="button" data-v="${v}">${i === 0 ? 'Uang pas' : rp(v)}</button>`).join('');
  $('#cash').value = ''; updChange();
  closeSheet(); payDlg.showModal(); setTimeout(() => $('#cash').focus(), 50);
}
function setMethod(m) { S.method = m; $$('#method button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); $('#cashBox').hidden = m !== 'tunai'; $('#nonCash').hidden = m === 'tunai'; updChange(); }
function updChange() {
  const t = totals().total, c = num($('#cash').value), ch = c - t, ok = S.method !== 'tunai' || c >= t;
  $('#change').textContent = c ? (ch < 0 ? `Kurang ${rp(-ch)}` : rp(ch)) : 'Rp0';
  $('.change').classList.toggle('neg', c > 0 && ch < 0);
  $('#confirmPay').disabled = !ok;
}
$('#payBtn').addEventListener('click', openPay);
$('#method').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMethod(b.dataset.m); });
$('#cash').addEventListener('input', () => { moneyInput($('#cash')); updChange(); });
$('#quick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('#cash').value = (+b.dataset.v).toLocaleString('id-ID'); updChange(); });
$('#payForm').addEventListener('submit', e => { if (e.submitter && e.submitter.value === 'cancel') return; e.preventDefault(); checkout(); });

async function checkout() {
  const t = totals(); if (!t.total && !t.sub) return;
  const at = new Date(), day = dayKey(at), n = S.trx.filter(x => x.day === day).length + 1;
  const items = [...S.cart].map(([id, qty]) => { const p = S.products.find(x => x.id === id); return { id, icon: p.icon, name: p.name, price: p.price, cost: p.cost || 0, qty }; });
  const cash = S.method === 'tunai' ? num($('#cash').value) : t.total;
  const trx = { id: `TRX-${day.slice(2).replace(/-/g, '')}-${String(n).padStart(3, '0')}`, day, at: at.toISOString(), items, sub: t.sub, disc: t.disc, total: t.total, method: S.method, cash, change: cash - t.total, void: false };
  for (const it of items) { const p = S.products.find(x => x.id === it.id); p.stock = Math.max(0, p.stock - it.qty); await DB.put('products', p); }
  await DB.put('trx', trx); S.trx.push(trx);
  S.cart.clear(); $('#disc').value = '';
  payDlg.close(); renderPOS();
  $('#receipt').innerHTML = receiptHTML(trx); $('#rcptDlg').showModal(); S.lastTrx = trx;
  const lows = items.map(i => S.products.find(p => p.id === i.id)).filter(p => p.stock <= S.shop.low);
  if (lows.length) setTimeout(() => toast(`Stok menipis: ${lows.map(p => p.name).join(', ')}`), 600);
}
function receiptHTML(t) {
  const m = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' }[t.method];
  return `${t.void ? '<div class="vd">DIBATALKAN</div>' : ''}<div class="c h">${esc(S.shop.name)}</div>${S.shop.addr ? `<div class="c">${esc(S.shop.addr)}</div>` : ''}<hr>
  <div class="ln"><span>${esc(t.id)}</span><span>${new Date(t.at).toLocaleDateString('id-ID')} ${hm(t.at)}</span></div><hr>
  ${t.items.map(i => `<div>${esc(i.name)}</div><div class="ln"><span>&nbsp;&nbsp;${i.qty} × ${rp(i.price)}</span><span>${rp(i.qty * i.price)}</span></div>`).join('')}<hr>
  <div class="ln"><span>Subtotal</span><span>${rp(t.sub)}</span></div>${t.disc ? `<div class="ln"><span>Diskon</span><span>-${rp(t.disc)}</span></div>` : ''}
  <div class="ln tt"><span>TOTAL</span><span>${rp(t.total)}</span></div>
  <div class="ln"><span>${m}</span><span>${rp(t.cash)}</span></div>${t.method === 'tunai' ? `<div class="ln"><span>Kembali</span><span>${rp(t.change)}</span></div>` : ''}<hr>
  ${S.shop.note ? `<div class="c">${esc(S.shop.note)}</div>` : ''}`;
}
function printReceipt(t) { $('#printArea').innerHTML = `<div class="receipt">${receiptHTML(t)}</div>`; window.print(); }
function receiptText(t) {
  const L = [S.shop.name, t.id + ' · ' + new Date(t.at).toLocaleString('id-ID'), '', ...t.items.map(i => `${i.qty}x ${i.name}  ${rp(i.qty * i.price)}`), '', (t.disc ? `Diskon -${rp(t.disc)}\n` : '') + `TOTAL ${rp(t.total)}`, S.shop.note];
  return L.filter(x => x != null).join('\n');
}
$('#printBtn').addEventListener('click', () => printReceipt(S.lastTrx));
$('#shareBtn').addEventListener('click', async () => {
  const text = receiptText(S.lastTrx);
  try { if (navigator.share) await navigator.share({ title: 'Struk ' + S.lastTrx.id, text }); else { await navigator.clipboard.writeText(text); toast('Struk disalin, tinggal tempel di WhatsApp'); } } catch (_) {}
});
document.addEventListener('click', e => { const b = e.target.closest('[data-close]'); if (b) b.closest('dialog').close(); });
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

/* ---------- products ---------- */
function renderProducts() {
  const q = $('#pq').value.trim().toLowerCase(), low = $('#lowOnly').checked;
  const list = S.products.filter(p => (!q || (p.name + ' ' + p.cat).toLowerCase().includes(q)) && (!low || p.stock <= S.shop.low)).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
  const lowN = S.products.filter(p => p.stock <= S.shop.low).length;
  $('#prodInfo').textContent = `${S.products.length} produk · ${lowN} perlu restok`;
  $('#prodRows').innerHTML = list.length ? list.map(p => `<tr data-id="${p.id}" tabindex="0"><td><span class="pn"><i aria-hidden="true">${esc(p.icon || '📦')}</i>${esc(p.name)}</span></td><td>${esc(p.cat)}</td>
    <td class="r">${rp(p.price)}</td><td class="r">${rp(p.cost)}</td><td class="r"><span class="pill ${p.stock <= 0 ? 'out' : p.stock <= S.shop.low ? 'low' : ''}">${p.stock <= 0 ? 'Habis' : p.stock}</span></td><td class="r" style="color:var(--mute)">Ubah ›</td></tr>`).join('')
    : `<tr><td colspan="6" class="empty" style="cursor:default">Tidak ada produk yang cocok.</td></tr>`;
}
$('#pq').addEventListener('input', renderProducts); $('#lowOnly').addEventListener('change', renderProducts);
$('#prodRows').addEventListener('click', e => { const r = e.target.closest('tr[data-id]'); if (r) openProd(r.dataset.id); });
$('#prodRows').addEventListener('keydown', e => { const r = e.target.closest('tr[data-id]'); if (r && e.key === 'Enter') openProd(r.dataset.id); });
$('#addProd').addEventListener('click', () => openProd());
let editing = null;
function openProd(id) {
  editing = id ? S.products.find(p => p.id === id) : null; const p = editing || { icon: '', name: '', cat: S.cat !== 'Semua' ? S.cat : '', price: '', cost: '', stock: '' };
  $('#prodTitle').textContent = editing ? 'Ubah produk' : 'Tambah produk';
  $('#pIcon').value = p.icon; $('#pName').value = p.name; $('#pCat').value = p.cat;
  $('#pPrice').value = p.price ? (+p.price).toLocaleString('id-ID') : ''; $('#pCost').value = p.cost ? (+p.cost).toLocaleString('id-ID') : ''; $('#pStock').value = p.stock;
  $('#catList').innerHTML = cats().slice(1).map(c => `<option value="${esc(c)}">`).join('');
  $('#delProd').hidden = !editing; updMargin(); $('#prodDlg').showModal(); setTimeout(() => $('#pName').focus(), 50);
}
function updMargin() { const pr = num($('#pPrice').value), c = num($('#pCost').value); $('#margin').textContent = pr && c ? `Untung ${rp(pr - c)} per item (${Math.round((pr - c) / pr * 100)}%)` : ''; }
['#pPrice', '#pCost'].forEach(s => $(s).addEventListener('input', () => { moneyInput($(s)); updMargin(); }));
$('#prodForm').addEventListener('submit', async e => {
  if (e.submitter && e.submitter.value === 'cancel') return; e.preventDefault();
  const price = num($('#pPrice').value); if (!price) { toast('Harga jual belum diisi'); return; }
  const p = editing || { id: uid(), created: Date.now() };
  Object.assign(p, { icon: $('#pIcon').value.trim() || '📦', name: $('#pName').value.trim(), cat: $('#pCat').value.trim() || 'Lainnya', price, cost: num($('#pCost').value), stock: Math.max(0, parseInt($('#pStock').value, 10) || 0) });
  await DB.put('products', p); if (!editing) S.products.push(p);
  $('#prodDlg').close(); toast(editing ? 'Produk diperbarui' : 'Produk ditambahkan'); renderProducts();
});
$('#delProd').addEventListener('click', async () => {
  if (!editing || !confirm(`Hapus "${editing.name}"? Riwayat transaksi tetap tersimpan.`)) return;
  await DB.del('products', editing.id); S.products = S.products.filter(p => p !== editing); S.cart.delete(editing.id);
  $('#prodDlg').close(); toast('Produk dihapus'); renderProducts();
});

/* ---------- history ---------- */
function renderHistory() {
  const dEl = $('#trxDate'); if (!dEl.value) dEl.value = dayKey(new Date()); dEl.max = dayKey(new Date());
  const list = S.trx.filter(t => t.day === dEl.value).sort((a, b) => b.at.localeCompare(a.at)), ok = list.filter(t => !t.void);
  $('#trxInfo').textContent = longDate(dEl.value + 'T00:00');
  $('#trxList').innerHTML = (list.length ? `<div class="day-sum"><span><b>${ok.length}</b> transaksi</span><span>Omzet <b>${rp(ok.reduce((a, b) => a + b.total, 0))}</b></span></div>` : '') +
    (list.length ? list.map(t => `<button type="button" class="trx ${t.void ? 'void' : ''}" data-id="${t.id}"><span class="t">${hm(t.at)}</span>
      <span class="d"><b style="color:var(--ink)">${t.id}</b> · ${t.items.map(i => `${i.qty}× ${esc(i.name)}`).join(', ')}</span>
      <span class="a">${rp(t.total)}<span class="m">${t.void ? 'Dibatalkan' : { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' }[t.method]}</span></span></button>`).join('')
      : `<div class="empty"><b>Belum ada transaksi</b>Tidak ada penjualan di tanggal ini.</div>`);
}
$('#trxDate').addEventListener('change', renderHistory);
let viewing = null;
$('#trxList').addEventListener('click', e => {
  const b = e.target.closest('.trx'); if (!b) return; viewing = S.trx.find(t => t.id === b.dataset.id);
  $('#trxReceipt').innerHTML = receiptHTML(viewing); $('#voidBtn').hidden = viewing.void; $('#trxDlg').showModal();
});
$('#reprintBtn').addEventListener('click', () => printReceipt(viewing));
$('#voidBtn').addEventListener('click', async () => {
  if (!viewing || viewing.void || !confirm(`Batalkan ${viewing.id}? Stok produk akan dikembalikan.`)) return;
  viewing.void = true; await DB.put('trx', viewing);
  for (const it of viewing.items) { const p = S.products.find(x => x.id === it.id); if (p) { p.stock += it.qty; await DB.put('products', p); } }
  $('#trxDlg').close(); toast('Transaksi dibatalkan, stok dikembalikan'); renderHistory();
});

/* ---------- report ---------- */
function stats(from, to) {
  const list = S.trx.filter(t => !t.void && t.at >= from.toISOString() && t.at < to.toISOString());
  const omzet = list.reduce((a, b) => a + b.total, 0), cost = list.reduce((a, t) => a + t.items.reduce((x, i) => x + (i.cost || 0) * i.qty, 0), 0);
  return { list, omzet, n: list.length, avg: list.length ? omzet / list.length : 0, profit: omzet - cost };
}
function renderReport() {
  const R = S.range, end = new Date(); end.setHours(24, 0, 0, 0);
  const start = new Date(end); start.setDate(end.getDate() - R);
  const pStart = new Date(start); pStart.setDate(start.getDate() - R);
  const cur = stats(start, end), prev = stats(pStart, start);
  const delta = (a, b) => { if (!b) return '<small>—</small>'; const d = (a - b) / b * 100; return `<small class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}% dari ${R === 1 ? 'kemarin' : `${R} hari sebelumnya`}</small>`; };
  $('#kpis').innerHTML = [['Omzet', rp(cur.omzet), delta(cur.omzet, prev.omzet)], ['Transaksi', cur.n, delta(cur.n, prev.n)], ['Rata-rata per transaksi', rp(cur.avg), delta(cur.avg, prev.avg)], ['Laba kotor', rp(cur.profit), delta(cur.profit, prev.profit)]]
    .map(([k, v, d]) => `<div class="kpi"><span>${k}</span><b>${v}</b>${d}</div>`).join('');
  // chart
  let bins;
  if (R === 1) { bins = Array.from({ length: 15 }, (_, i) => ({ l: String(7 + i).padStart(2, '0'), v: 0 })); cur.list.forEach(t => { const h = new Date(t.at).getHours() - 7; if (bins[h]) bins[h].v += t.total; }); }
  else { bins = Array.from({ length: R }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return { k: dayKey(d), l: R === 7 ? d.toLocaleDateString('id-ID', { weekday: 'short' }) : String(d.getDate()), v: 0 }; }); cur.list.forEach(t => { const b = bins.find(x => x.k === t.day); if (b) b.v += t.total; }); }
  const W = 600, H = 220, P = 34, max = Math.max(1, ...bins.map(b => b.v)), step = niceStep(max), top = Math.ceil(max / step) * step, bw = (W - P) / bins.length;
  const grid = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => { const y = H - 20 - (i * step / top) * (H - 30); return `<line class="gl" x1="${P}" x2="${W}" y1="${y}" y2="${y}"/><text x="${P - 6}" y="${y + 4}" text-anchor="end">${short(i * step)}</text>`; }).join('');
  const bars = bins.map((b, i) => { const h = (b.v / top) * (H - 30), x = P + i * bw + bw * .18; return `<rect class="bar-r" x="${x}" y="${H - 20 - h}" width="${bw * .64}" height="${Math.max(0, h)}" rx="3"><title>${b.l}: ${rp(b.v)}</title></rect>${(bins.length <= 15 || i % 3 === 0) ? `<text x="${x + bw * .32}" y="${H - 4}" text-anchor="middle">${b.l}</text>` : ''}`; }).join('');
  $('#chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik penjualan">${grid}${bars}</svg>`;
  // best sellers
  const agg = {}; cur.list.forEach(t => t.items.forEach(i => { agg[i.name] = agg[i.name] || { icon: i.icon, q: 0, v: 0 }; agg[i.name].q += i.qty; agg[i.name].v += i.qty * i.price; }));
  const best = Object.entries(agg).sort((a, b) => b[1].q - a[1].q).slice(0, 6), bmax = best[0] ? best[0][1].q : 1;
  $('#best').innerHTML = best.length ? best.map(([n, o]) => `<li><span class="n" aria-hidden="true">${esc(o.icon)}</span><div><div class="bn">${esc(n)}</div><div class="bb"><i style="width:${o.q / bmax * 100}%"></i></div></div><span class="q">${o.q}×</span></li>`).join('') : '<li class="muted">Belum ada penjualan.</li>';
  const low = S.products.filter(p => p.stock <= S.shop.low).sort((a, b) => a.stock - b.stock);
  $('#restock').innerHTML = low.length ? low.map(p => `<span class="pill ${p.stock <= 0 ? 'out' : 'low'}">${esc(p.icon)} ${esc(p.name)} · ${p.stock <= 0 ? 'habis' : 'sisa ' + p.stock}</span>`).join('') : '<p class="muted">Semua stok aman.</p>';
}
const niceStep = m => { const e = Math.pow(10, Math.floor(Math.log10(m / 4))), f = m / 4 / e; return (f < 1.5 ? 1 : f < 3.5 ? 2.5 : f < 7.5 ? 5 : 10) * e; };
const short = v => v >= 1e6 ? (v / 1e6).toFixed(v % 1e6 ? 1 : 0).replace('.', ',') + 'jt' : v >= 1e3 ? Math.round(v / 1e3) + 'rb' : String(v);
$('#range').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.range = +b.dataset.r; $$('#range button').forEach(x => x.classList.toggle('on', x === b)); renderReport(); });

/* ---------- settings ---------- */
function renderSettings() { $('#sName').value = S.shop.name; $('#sAddr').value = S.shop.addr; $('#sNote').value = S.shop.note; $('#sLow').value = S.shop.low; }
function applyShop() { $('#shopName').textContent = S.shop.name || 'Kasir UMKM'; }
$('#shopForm').addEventListener('submit', async e => {
  e.preventDefault(); S.shop = { name: $('#sName').value.trim(), addr: $('#sAddr').value.trim(), note: $('#sNote').value.trim(), low: Math.max(0, +$('#sLow').value || 0) };
  await DB.put('meta', { k: 'shop', v: S.shop }); applyShop(); toast('Setelan disimpan');
});
$('#exportBtn').addEventListener('click', () => {
  const data = JSON.stringify({ app: 'laku-kasir', version: 1, exported: new Date().toISOString(), shop: S.shop, products: S.products, trx: S.trx }, null, 1);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = `laku-cadangan-${dayKey(new Date())}.json`; document.body.appendChild(a); a.click(); a.remove(); toast('Cadangan diunduh');
});
$('#importFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (d.app !== 'laku-kasir' || !Array.isArray(d.products) || !Array.isArray(d.trx)) throw 0;
    if (!confirm(`Pulihkan ${d.products.length} produk dan ${d.trx.length} transaksi? Data sekarang akan diganti.`)) return;
    await DB.clear('products'); await DB.clear('trx'); await DB.putMany('products', d.products); await DB.putMany('trx', d.trx);
    if (d.shop) { S.shop = d.shop; await DB.put('meta', { k: 'shop', v: S.shop }); }
    S.products = d.products; S.trx = d.trx; S.cart.clear(); applyShop(); renderSettings(); toast('Data berhasil dipulihkan');
  } catch (_) { toast('File cadangan tidak valid'); }
});
$('#demoBtn').addEventListener('click', async () => { if (!confirm('Ganti semua produk dan transaksi dengan data contoh?')) return; await seedDemo(); toast('Data contoh dimuat'); });
$('#wipeBtn').addEventListener('click', async () => {
  if (!confirm('Hapus semua produk dan transaksi? Tindakan ini tidak bisa dibatalkan.')) return;
  await DB.clear('products'); await DB.clear('trx'); S.products = []; S.trx = []; S.cart.clear(); toast('Semua data dihapus');
});

/* ---------- PWA, network, keyboard ---------- */
function net() { const on = navigator.onLine; $('#net').classList.toggle('off', !on); $('#net span').textContent = on ? 'Online' : 'Offline · data tetap aman'; }
addEventListener('online', () => { net(); toast('Kembali online'); }); addEventListener('offline', () => { net(); toast('Offline. Kasir tetap bisa dipakai.'); });
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installPanel').hidden = false; });
$('#installBtn').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#installPanel').hidden = true; });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
addEventListener('keydown', e => {
  if ($$('dialog[open]').length) return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (e.key === '/' && !typing) { e.preventDefault(); show('kasir'); $('#q').focus(); }
  else if (e.key === 'F2') { e.preventDefault(); if ($('#v-kasir').classList.contains('on')) openPay(); }
  else if (e.key === 'Escape' && typing && document.activeElement.id === 'q') { $('#q').value = ''; renderGrid(); }
});

/* ---------- boot ---------- */
let firstRun = false;
(async function boot() {
  try {
    await DB.open();
    const [ps, ts, meta] = await Promise.all([DB.all('products'), DB.all('trx'), DB.all('meta')]);
    const shop = meta.find(m => m.k === 'shop'), seeded = meta.find(m => m.k === 'seeded');
    if (shop) S.shop = shop.v;
    S.products = ps; S.trx = ts;
    if (!seeded) firstRun = true;
  } catch (err) { console.error(err); toast('Penyimpanan tidak tersedia, data tidak akan tersimpan'); S.products = demoProducts(); S.trx = demoTrx(S.products); }
  applyShop(); net();
  const v = location.hash.slice(1); show(['kasir', 'produk', 'riwayat', 'laporan', 'setelan'].includes(v) ? v : 'kasir');
  if (firstRun) $('#welcome').showModal();
})();

/* ---------- onboarding ---------- */
async function finishWelcome(demo) {
  const name = $('#wName').value.trim();
  if (!demo && !name) { $('#wName').focus(); return; }
  S.shop = { ...S.shop, name: name || 'Kedai Kopi Senja (contoh)', addr: $('#wAddr').value.trim() || (demo ? 'Jl. Kaliurang Km 5, Yogyakarta' : '') };
  await DB.put('meta', { k: 'shop', v: S.shop }); await DB.put('meta', { k: 'seeded', v: true });
  if (demo) await seedDemo();
  $('#welcome').close(); applyShop(); show(demo ? 'kasir' : 'produk');
  if (!demo) { toast('Toko siap. Tambahkan produk pertamamu.'); setTimeout(() => openProd(), 400); }
  else toast('Data contoh dimuat. Hapus kapan saja di Setelan.');
}
$('#welcomeForm').addEventListener('submit', e => { e.preventDefault(); finishWelcome(false); });
$('#wDemo').addEventListener('click', () => finishWelcome(true));
$('#welcome').addEventListener('cancel', e => e.preventDefault());

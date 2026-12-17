const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let user, products = [], orders = [], timer;
function say(t) { $('#msg').textContent = t; $('#msg').hidden = false; clearTimeout(timer); timer = setTimeout(() => $('#msg').hidden = true, 4000); }
async function api(url, method = 'GET', body) {
  const r = await fetch('/api/' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) { say(d.error); throw new Error(d.error); }
  return d;
}
const buttons = (type, id) => `<button data-edit="${type}" data-id="${id}">แก้ไข</button> <button data-del="${type}" data-id="${id}">ลบ</button>`;
const pics = { '🥤': 'img/straw.svg', '👜': 'img/bag.svg', '🧼': 'img/soap.svg' };
const art = v => pics[v] || /^(https?:|img\/)/.test(v) ? `<img src="${esc(pics[v] || v)}" alt="">` : esc(v);
async function load() {
  user = await api('me');
  products = await api('products');
  orders = user ? await api('orders') : [];
  const isAdmin = user?.role === 'admin';
  $('#authForm').hidden = !!user; $('#member').hidden = !user; $('#admin').hidden = !isAdmin;
  if (user) $('#who').textContent = `สวัสดี ${user.name} (${user.role})`;
  $('#products').innerHTML = products.map(p => `<div class="card"><div class="art">${art(p.img)}</div><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><p class="eco">🌿 ${esc(p.saved)}</p><p><b>${p.price} บาท</b></p><button data-buy="${p.id}">สั่งซื้อ</button> ${isAdmin ? buttons('products', p.id) : ''}</div>`).join('');
  $('#orderForm').product_id.innerHTML = products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  $('#orders').innerHTML = orders.map(o => `<div class="card"><b>${esc(o.product)}</b> × ${o.qty}<p>${esc(o.name)} · ${esc(o.phone)}<br>${esc(o.address)}</p>${buttons('orders', o.id)}</div>`).join('') || 'ยังไม่มีคำสั่งซื้อ';
}
for (const [form, type, ok] of [['#orderForm', 'orders', 'บันทึกคำสั่งซื้อสำเร็จ ขอบคุณที่ช่วยลดขยะ'], ['#productForm', 'products', 'บันทึกสินค้าแล้ว']]) {
  $(form).onsubmit = async e => {
    e.preventDefault();
    const f = e.target, data = Object.fromEntries(new FormData(f));
    await api(type + (data.id ? '/' + data.id : ''), data.id ? 'PUT' : 'POST', data);
    f.reset(); f.elements.id.value = ''; say(ok); load();
  };
}
$('#authForm').onsubmit = async e => {
  e.preventDefault();
  await api(e.submitter.value, 'POST', Object.fromEntries(new FormData(e.target)));
  e.target.reset(); say('เข้าสู่ระบบสำเร็จ'); load();
};
$('#logout').onclick = async () => { await api('logout', 'POST'); $('#orderForm').reset(); $('#orderForm').elements.id.value = ''; load(); };
$('#burger').onclick = () => $('#menu').classList.toggle('open');
$('#menu').onclick = e => { if (e.target.tagName === 'A') $('#menu').classList.remove('open'); };
document.addEventListener('click', async e => {
  const { buy, edit, del, id } = e.target.dataset;
  if (buy) { $('#orderForm').product_id.value = buy; location.hash = 'order'; }
  if (del && confirm('ยืนยันการลบ?')) { await api(`${del}/${id}`, 'DELETE'); load(); }
  if (edit) {
    const item = (edit === 'orders' ? orders : products).find(x => x.id == id);
    const f = $(edit === 'orders' ? '#orderForm' : '#productForm');
    for (const el of f.elements) if (el.name) el.value = item[el.name] ?? '';
    f.scrollIntoView();
  }
});
if (location.protocol === 'file:') $('#fileWarn').hidden = false;
else load();

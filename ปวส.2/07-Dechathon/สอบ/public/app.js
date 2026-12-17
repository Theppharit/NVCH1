const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(url, method = 'GET', body) {
  const r = await fetch('/api' + url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'เกิดข้อผิดพลาด');
  return d;
}
let me = null, products = [], editId = null;
const fmt = n => Number(n).toLocaleString('th-TH');

// ---------- Navbar ----------
$('#burger').onclick = () => { const o = $('#menu').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); };
$('#menu').onclick = e => { if (e.target.tagName === 'A') $('#menu').classList.remove('open'); };
function renderAuth() {
  $('#authArea').innerHTML = me
    ? `<span>สวัสดี ${esc(me.name)}${me.role === 'admin' ? ' (แอดมิน)' : ''}</span> <a href="#account">บัญชี</a> <a href="#" id="logout">ออกจากระบบ</a>`
    : `<a href="#" id="loginBtn">เข้าสู่ระบบ</a>`;
  $('#loginBtn') && ($('#loginBtn').onclick = e => { e.preventDefault(); openAuth(false); });
  $('#logout') && ($('#logout').onclick = async e => { e.preventDefault(); await api('/logout', 'POST'); me = null; init(); });
}

// ---------- Login / Register ----------
let reg = false;
function openAuth(r) {
  reg = r; $('#authTitle').textContent = r ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  $('#authBtn').textContent = r ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  $('#authSwitch').textContent = r ? 'มีบัญชีแล้ว? เข้าสู่ระบบ' : 'ยังไม่มีบัญชี? สมัครสมาชิก';
  $('#nameRow').hidden = !r; $('#authMsg').textContent = '';
  if (!$('#authDlg').open) $('#authDlg').showModal();
}
$('#authSwitch').onclick = () => openAuth(!reg);
$('#authClose').onclick = () => $('#authDlg').close();
$('#authForm').onsubmit = async e => {
  e.preventDefault();
  try {
    me = await api(reg ? '/register' : '/login', 'POST', Object.fromEntries(new FormData(e.target)));
    $('#authDlg').close(); e.target.reset(); init();
  } catch (err) { $('#authMsg').textContent = err.message; }
};

// ---------- สินค้า + สถิติ ----------
function countUp(el, to) {
  const t0 = performance.now(), run = t => { const k = Math.min((t - t0) / 1200, 1); el.textContent = fmt(Math.round(to * k)); if (k < 1) requestAnimationFrame(run); };
  matchMedia('(prefers-reduced-motion:reduce)').matches ? (el.textContent = fmt(to)) : requestAnimationFrame(run);
}
async function loadProducts() {
  products = await api('/products');
  $('#products').innerHTML = products.map(p => `<article class="card">
    <div class="pic">${/^https?:/.test(p.image) ? `<img src="${esc(p.image)}" alt="${esc(p.name)}">` : esc(p.image)}</div>
    <div class="body"><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p>
      <span class="tag">ช่วยลดพลาสติกได้ ${fmt(p.waste_g)} กรัม/ชิ้น</span>
      <span class="price">฿${fmt(p.price)}</span>
      <button class="btn" data-buy="${p.id}">สั่งซื้อ</button></div></article>`).join('') || '<p>ยังไม่มีสินค้า</p>';
  $('[name=product_id]').innerHTML = products.map(p => `<option value="${p.id}">${esc(p.name)} - ฿${fmt(p.price)}</option>`).join('');
}
$('#products').onclick = e => {
  const id = e.target.dataset.buy; if (!id) return;
  $('[name=product_id]').value = id; location.hash = '#order'; $('[name=qty]').focus();
};
async function loadStats() {
  const s = await api('/stats');
  countUp($('#kg'), Math.round(s.waste_g / 1000)); $('#sOrders').textContent = fmt(s.orders);
  $('#sMembers').textContent = fmt(s.members); $('#sBottles').textContent = fmt(Math.round(s.waste_g / 20));
}

// ---------- ฟอร์มสั่งซื้อ (Validation ฝั่งหน้าเว็บ + ฝั่งเซิร์ฟเวอร์) ----------
const rules = {
  name: v => v.trim().length >= 2 || 'กรุณากรอกชื่อ-นามสกุล',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'รูปแบบอีเมลไม่ถูกต้อง',
  phone: v => /^0\d{8,9}$/.test(v) || 'เบอร์โทรต้องเป็นตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0',
  qty: v => (v >= 1 && v <= 99) || 'จำนวนต้องอยู่ระหว่าง 1-99',
  address: v => v.trim().length >= 10 || 'กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน'
};
$('#orderForm').onsubmit = async e => {
  e.preventDefault(); const f = e.target, msg = $('#orderMsg'); msg.className = 'msg full';
  for (const k in rules) {
    const ok = rules[k](f[k].value); f[k].classList.toggle('bad', ok !== true);
    if (ok !== true) { msg.textContent = ok; f[k].focus(); return; }
  }
  try {
    const r = await api('/orders', 'POST', Object.fromEntries(new FormData(f)));
    msg.className = 'msg ok full';
    msg.textContent = `สั่งซื้อสำเร็จ! เลขที่ออเดอร์ #${r.id} ยอดรวม ฿${fmt(r.total)} คุณช่วยลดพลาสติกได้ ${fmt(r.waste_g)} กรัม`;
    f.reset(); f.qty.value = 1; me && fillMe(); loadStats(); me && renderAccount();
  } catch (err) { msg.textContent = err.message; }
};
const fillMe = () => { $('[name=name]').value = me.name; $('#orderForm [name=email]').value = me.email; };

// ---------- บัญชี / แอดมิน (เพิ่ม ลบ แก้ไขข้อมูล) ----------
async function renderAccount() {
  const sec = $('#account'); sec.hidden = !me; if (!me) return;
  const orders = await api('/orders'), admin = me.role === 'admin';
  let h = `<h2>${admin ? 'ระบบจัดการหลังบ้าน (แอดมิน)' : 'ประวัติการสั่งซื้อของฉัน'}</h2>`;
  if (admin) {
    h += `<h3>จัดการสินค้า</h3><form id="pForm" class="full"><input name="name" placeholder="ชื่อสินค้า" required>
      <input name="description" placeholder="คำอธิบาย"><input name="price" type="number" min="0" placeholder="ราคา (บาท)" required>
      <input name="image" placeholder="อีโมจิ หรือ URL รูปภาพ"><input name="waste_g" type="number" min="0" placeholder="กรัมพลาสติกที่ลดได้ต่อชิ้น">
      <button class="btn" id="pBtn">เพิ่มสินค้า</button><p class="msg full" id="pMsg"></p></form>
      <div class="tw"><table><tr><th>ชื่อ</th><th>ราคา</th><th>ลดขยะ (g)</th><th></th></tr>${products.map(p => `<tr><td>${esc(p.name)}</td><td>${fmt(p.price)}</td><td>${p.waste_g}</td>
      <td><button class="row-btn" data-ep="${p.id}">แก้ไข</button><button class="row-btn del" data-dp="${p.id}">ลบ</button></td></tr>`).join('')}</table></div>`;
  }
  h += `<h3>${admin ? 'คำสั่งซื้อทั้งหมด' : 'คำสั่งซื้อ'}</h3><div class="tw"><table><tr><th>#</th><th>สินค้า</th><th>จำนวน</th>${admin ? '<th>ผู้สั่ง</th><th></th>' : ''}<th>วันที่</th></tr>
    ${orders.map(o => `<tr><td>${o.id}</td><td>${esc(o.product_name)}</td><td>${o.qty}</td>${admin ? `<td>${esc(o.name)} (${esc(o.phone)})</td><td><button class="row-btn del" data-do="${o.id}">ลบ</button></td>` : ''}<td>${esc(o.created)}</td></tr>`).join('') || '<tr><td colspan="6">ยังไม่มีคำสั่งซื้อ</td></tr>'}</table></div>`;
  if (admin) {
    const users = await api('/users');
    h += `<h3>สมาชิก</h3><div class="tw"><table><tr><th>ชื่อ</th><th>อีเมล</th><th>สิทธิ์</th><th></th></tr>${users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role}</td>
      <td>${u.id !== me.id ? `<button class="row-btn del" data-du="${u.id}">ลบ</button>` : ''}</td></tr>`).join('')}</table></div>`;
  }
  sec.innerHTML = h;
  if (admin) $('#pForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api(editId ? '/products/' + editId : '/products', editId ? 'PUT' : 'POST', Object.fromEntries(new FormData(e.target)));
      editId = null; await loadProducts(); renderAccount();
    } catch (err) { $('#pMsg').textContent = err.message; }
  };
}
$('#account').onclick = async e => {
  const d = e.target.dataset, ask = m => confirm(m);
  try {
    if (d.dp && ask('ลบสินค้านี้?')) { await api('/products/' + d.dp, 'DELETE'); await loadProducts(); }
    else if (d.do && ask('ลบคำสั่งซื้อนี้?')) { await api('/orders/' + d.do, 'DELETE'); loadStats(); }
    else if (d.du && ask('ลบสมาชิกนี้?')) await api('/users/' + d.du, 'DELETE');
    else if (d.ep) {
      const p = products.find(x => x.id == d.ep), f = $('#pForm'); editId = p.id;
      ['name', 'description', 'price', 'image', 'waste_g'].forEach(k => f[k].value = p[k]);
      $('#pBtn').textContent = 'บันทึกการแก้ไข'; f.name.focus(); return;
    } else return;
    renderAccount();
  } catch (err) { alert(err.message); }
};

async function init() {
  try { me = await api('/me'); } catch { me = null; }
  renderAuth(); if (me) fillMe();
  await loadProducts(); loadStats(); renderAccount();
}
init();

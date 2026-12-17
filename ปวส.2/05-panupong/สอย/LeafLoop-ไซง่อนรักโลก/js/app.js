/* LeafLoop — เว็บหน้าเดียว (SPA) ใช้ localStorage เป็นฐานข้อมูลจำลอง
   ข้อมูลเก็บในเบราว์เซอร์ของเครื่องนี้ ไม่ต้องมีเซิร์ฟเวอร์ */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => '฿' + Number(n).toLocaleString('th-TH', {maximumFractionDigits: 0});
const STATUS = {pending:'รอดำเนินการ', paid:'ชำระแล้ว', shipped:'จัดส่งแล้ว', done:'สำเร็จ', cancelled:'ยกเลิก'};

// ------------------------------------------------------------ "ฐานข้อมูล"
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { flash('บันทึกข้อมูลไม่ได้ (เบราว์เซอร์บล็อกการเก็บข้อมูล)', 'error'); } };
const hash = s => { // แฮชแบบง่าย (cyrb53) สำหรับงานสาธิต
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57; s = 'leafloop:' + s;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};
const now = () => new Date().toISOString();
const nextId = a => a.reduce((m, x) => Math.max(m, x.id), 0) + 1;

function seed() {
  save('ll_users', [
    {id:1, name:'ผู้ดูแลระบบ', email:'admin@leafloop.com', phone:'0812345678', pw:hash('admin1234'), role:'admin', createdAt:now()},
    {id:2, name:'สมชาย ใจดี', email:'user@leafloop.com', phone:'0898765432', pw:hash('user1234'), role:'user', createdAt:now()}]);
  const P = (id, name, description, price, image, waste, stock) => ({id, name, description, price, image, waste, stock, active:true});
  save('ll_products', [
    P(1,'แปรงสีฟันไม้ไผ่ (แพ็ก 4)','ด้ามไม้ไผ่ย่อยสลายได้ ขนแปรงนุ่ม ทดแทนแปรงพลาสติกใช้ครั้งเดียว',129,'img/toothbrush.svg',80,120),
    P(2,'ถุงผ้าออร์แกนิก','ผ้าฝ้ายออร์แกนิก 100% ทนทาน ซักได้ ใช้แทนถุงพลาสติกได้นับร้อยครั้ง',99,'img/bag.svg',500,80),
    P(3,'ชุดหลอดสแตนเลส + แปรงล้าง','หลอดสแตนเลส 4 หลอด พร้อมแปรงล้างและถุงเก็บ พกพาสะดวก',149,'img/straw.svg',300,60),
    P(4,'ผ้าห่ออาหารขี้ผึ้ง (3 ผืน)','ทดแทนฟิล์มห่ออาหาร ใช้ซ้ำได้ ล้างน้ำเย็นแล้วใช้ต่อได้ทันที',199,'img/wrap.svg',250,45),
    P(5,'แชมพูก้อนสมุนไพร','ไม่มีขวดพลาสติก สูตรอ่อนโยน ใช้ได้นานกว่าแชมพูขวด 2 เท่า',169,'img/shampoo.svg',200,70),
    P(6,'น้ำยาล้างจานแบบรีฟิล 1 ลิตร','นำขวดมาเติมได้ที่ร้าน สูตรชีวภาพ ย่อยสลายง่าย',79,'img/refill.svg',120,100)]);
  const O = (id, userId, name, email, phone, address, productId, qty, status) => ({id, userId, name, email, phone, address, productId, qty, note:'', status, createdAt:now()});
  save('ll_orders', [
    O(1,2,'สมชาย ใจดี','user@leafloop.com','0898765432','12 ถ.สุขุมวิท กรุงเทพฯ 10110',1,3,'done'),
    O(2,null,'มาลี รักโลก','malee@example.com','0855551234','99 ม.3 เชียงใหม่ 50000',2,5,'shipped'),
    O(3,null,'วิชัย สีเขียว','wichai@example.com','0866667777','5 ซ.ลาดพร้าว 71 กรุงเทพฯ',3,2,'paid')]);
}
if (!load('ll_users', null)) seed();
const U = () => load('ll_users', []), P = () => load('ll_products', []), O = () => load('ll_orders', []);
const me = () => { const id = load('ll_session', null); return id ? U().find(u => u.id === id) || null : null; };
const pimg = p => /^(https?:|data:)/.test(p.image) ? p.image : p.image;

function impact() {
  const ps = P(), os = O().filter(o => o.status !== 'cancelled');
  const g = os.reduce((s, o) => s + o.qty * (ps.find(p => p.id === o.productId)?.waste || 0), 0);
  return {kg: Math.round(g / 100) / 10, pieces: os.reduce((s, o) => s + o.qty, 0), orders: os.length, members: U().length};
}

// ------------------------------------------------------------ UI helpers
function flash(msg, type = 'success') {
  const d = document.createElement('div'); d.className = 'flash ' + type; d.textContent = msg;
  $('#flashes').appendChild(d); setTimeout(() => d.remove(), 5000);
}
function field(name, label, o = {}) {
  const {type = 'text', value = '', required = true, ph = '', hint = '', mode = '', auto = ''} = o;
  return `<div class="field"><label for="${name}">${label}${required ? ' <span class="req">*</span>' : ''}</label>
  <input id="${name}" name="${name}" type="${type}" value="${esc(type === 'password' ? '' : value)}" ${required ? 'required' : ''}
   placeholder="${esc(ph)}" ${mode ? `inputmode="${mode}"` : ''} autocomplete="${auto}">
  ${hint ? `<div class="hint">${hint}</div>` : ''}<div class="err" aria-live="polite"></div></div>`;
}
const rules = {
  name: v => v.trim().length >= 2 || 'กรุณากรอกชื่อ-นามสกุล',
  email: v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) || 'รูปแบบอีเมลไม่ถูกต้อง (เช่น name@example.com)',
  phone: v => /^0\d{8,9}$/.test(v.trim()) || 'เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0',
  address: v => v.trim().length >= 10 || 'กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน',
  product_id: v => !!v || 'กรุณาเลือกสินค้า',
  qty: v => (Number.isInteger(+v) && +v >= 1 && +v <= 99) || 'จำนวนต้องอยู่ระหว่าง 1–99',
  password: v => v.length >= 6 || 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร',
  price: v => (v !== '' && +v >= 0) || 'ราคาไม่ถูกต้อง',
  stock: v => (v !== '' && Number.isInteger(+v) && +v >= 0) || 'จำนวนไม่ถูกต้อง',
  waste: v => (v !== '' && Number.isInteger(+v) && +v >= 0) || 'ตัวเลขไม่ถูกต้อง'
};
function check(input, form) {
  const box = input.closest('.field'); if (!box) return true;
  let res = true;
  if (input.name === 'confirm') res = input.value === form.password.value || 'รหัสผ่านไม่ตรงกัน';
  else if (!input.required && !input.value) res = true;
  else if (rules[input.name]) res = rules[input.name](input.value);
  box.classList.toggle('invalid', res !== true);
  box.classList.toggle('valid', res === true && !!input.value);
  const m = $('.err', box); if (m) m.textContent = res === true ? '' : res;
  input.setAttribute('aria-invalid', res !== true);
  return res === true;
}
const inputsOf = f => $$('input[name],select[name],textarea[name]', f).filter(i => i.type !== 'hidden' && i.type !== 'checkbox' && !i.disabled);
document.addEventListener('focusout', e => { const f = e.target.form; if (f?.hasAttribute('data-validate') && e.target.value) check(e.target, f); });
document.addEventListener('input', e => { const f = e.target.form; if (f?.hasAttribute('data-validate') && e.target.closest('.field.invalid')) check(e.target, f); });
document.addEventListener('submit', e => {
  const f = e.target; e.preventDefault();
  if (f.hasAttribute('data-validate')) {
    const bad = inputsOf(f).filter(i => !check(i, f));
    if (bad.length) { bad[0].focus(); return; }
  }
  const h = submits[f.dataset.form]; if (h) h(f, Object.fromEntries(new FormData(f)));
});

// ------------------------------------------------------------ navbar
function navbar() {
  const u = me();
  $('#menu').innerHTML = `
    <li><a href="#/" data-scroll="home">หน้าแรก</a></li>
    <li><a href="#/" data-scroll="products">สินค้า</a></li>
    <li><a href="#/" data-scroll="impact">ผลกระทบ</a></li>
    <li><a href="#/" data-scroll="order">สั่งซื้อ</a></li>
    ${u ? `${u.role === 'admin' ? '<li><a href="#/admin">⚙️ จัดการระบบ</a></li>' : ''}
      <li><a href="#/account">👤 ${esc(u.name.split(' ')[0])}</a></li>
      <li><a href="#/" data-act="logout">ออกจากระบบ</a></li>`
    : '<li><a href="#/login">เข้าสู่ระบบ</a></li>'}
    <li><a class="btn btn-primary btn-sm" href="#/" data-scroll="order">สั่งซื้อเลย</a></li>`;
}
$('.burger').addEventListener('click', () => {
  const open = $('#menu').classList.toggle('open'); $('.burger').setAttribute('aria-expanded', open);
});
let pendingScroll = null;
function scrollToSec(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({behavior: 'smooth'}); }

// ------------------------------------------------------------ views
const view = {};
view.home = () => {
  const u = me(), s = impact(), ps = P().filter(p => p.active);
  return `
<section class="hero" id="home"><div class="container hero-in">
  <div>
    <span class="eyebrow">🌱 Zero Waste Shop</span>
    <h1>เปลี่ยนของใช้ประจำวัน<br>ให้เป็น <em>พลังช่วยโลก</em></h1>
    <p class="lead">LeafLoop รวมสินค้ารักษ์โลกที่ใช้ได้จริง แทนพลาสติกใช้ครั้งเดียวทุกชิ้น — ซื้อ 1 ชิ้น ลดขยะได้ทันที พร้อมส่งถึงบ้านทั่วประเทศ</p>
    <div class="cta-row"><a class="btn btn-accent" href="#/" data-scroll="products">เลือกซื้อสินค้า →</a>
      <a class="btn btn-ghost" href="#/" data-scroll="impact">ดูผลลัพธ์ที่เราช่วยโลก</a></div>
    <ul class="hero-badges"><li>✅ ย่อยสลายได้ / ใช้ซ้ำได้</li><li>🚚 ส่งฟรีเมื่อซื้อครบ 500.-</li><li>♻️ รับคืนบรรจุภัณฑ์</li></ul>
  </div>
  <div class="hero-art" aria-hidden="true"><svg viewBox="0 0 400 400">
    <circle cx="200" cy="200" r="170" fill="#cdebd2"/><circle cx="200" cy="200" r="130" fill="#2a8a54"/>
    <path d="M120 170c30-40 70-30 85-5s-15 45-40 40-20 35-55 25-20-40 10-60z" fill="#7fd08a"/>
    <path d="M230 230c25-15 55-5 60 25s-30 45-55 35-25-45-5-60z" fill="#7fd08a"/>
    <path d="M235 120c18-12 40-5 45 15s-20 30-38 22-17-28-7-37z" fill="#7fd08a"/>
    <g class="float"><path d="M300 90c-40 0-70 25-70 65 40 0 70-25 70-65z" fill="#f2b134"/><path d="M296 94c-20 15-45 35-62 58" stroke="#c98a10" stroke-width="3" fill="none" stroke-linecap="round"/></g>
    <g class="float d2"><path d="M90 290c35 0 60-22 60-55-35 0-60 22-60 55z" fill="#1f6f43"/><path d="M94 286c15-12 32-28 52-48" stroke="#7fd08a" stroke-width="3" fill="none" stroke-linecap="round"/></g>
    <circle cx="330" cy="290" r="14" fill="#fff" opacity=".8"/><circle cx="62" cy="130" r="9" fill="#fff" opacity=".8"/></svg></div>
</div></section>

<section id="products"><div class="container">
  <div class="section-head"><span class="eyebrow">สินค้าของเรา</span><h2>เลือกสิ่งที่ใช่ แล้วช่วยโลกไปด้วยกัน</h2>
    <p>ทุกชิ้นช่วยลดพลาสติกจริง — ดูตัวเลขขยะที่ลดได้ในแต่ละสินค้าได้ที่การ์ดด้านล่าง</p></div>
  <div class="grid">${ps.map(p => `
    <article class="card"><img src="${esc(pimg(p))}" alt="${esc(p.name)}" loading="lazy">
      <div class="card-body"><span class="tag">♻️ ลดขยะได้ ~${p.waste} กรัม/ชิ้น</span>
        <h3>${esc(p.name)}</h3><p>${esc(p.description)}</p>
        <div class="price-row"><span class="price">${money(p.price)}</span>
          ${p.stock > 0 ? `<a class="btn btn-primary btn-sm" href="#/" data-scroll="order" data-pick="${p.id}">สั่งซื้อ</a>` : '<span class="tag warn">สินค้าหมด</span>'}
        </div></div></article>`).join('') || '<p>ยังไม่มีสินค้าในขณะนี้</p>'}</div>
</div></section>

<section class="impact" id="impact"><div class="container">
  <div class="section-head"><span class="eyebrow">Impact</span><h2>ผลลัพธ์จริง จากลูกค้าทุกคนของเรา</h2>
    <p>คำนวณสดจากคำสั่งซื้อในระบบ (ไม่รวมที่ยกเลิก) ทุกครั้งที่มีออเดอร์ใหม่ ตัวเลขนี้จะเพิ่มขึ้น</p></div>
  <div class="stats">
    <div class="stat"><b data-count="${s.kg}">${s.kg}</b><span>กิโลกรัม ขยะที่ช่วยลดได้</span></div>
    <div class="stat"><b data-count="${s.pieces}">${s.pieces}</b><span>ชิ้น สินค้าที่แทนพลาสติก</span></div>
    <div class="stat"><b data-count="${s.orders}">${s.orders}</b><span>คำสั่งซื้อทั้งหมด</span></div>
    <div class="stat"><b data-count="${s.members}">${s.members}</b><span>สมาชิก LeafLoop</span></div>
  </div>
</div></section>

<section id="order"><div class="container form-wrap">
  <div><span class="eyebrow">สั่งซื้อ</span><h2>สั่งซื้อง่าย ๆ ใน 1 นาที</h2>
    <p style="color:var(--muted)">กรอกข้อมูลให้ครบ ทีมงานจะติดต่อกลับเพื่อยืนยันและแจ้งช่องทางชำระเงินภายใน 24 ชั่วโมง</p>
    <ul class="checks"><li>ไม่ต้องสมัครสมาชิกก็สั่งได้</li><li>สมาชิกดูประวัติและยกเลิกออเดอร์ได้เอง</li><li>ข้อมูลของคุณถูกเก็บอย่างปลอดภัย</li></ul>
    ${u ? '' : '<p style="margin-top:1.2rem"><a class="btn btn-ghost btn-sm" href="#/register">สมัครสมาชิกฟรี</a></p>'}</div>
  <form class="panel" id="order-form" data-form="order" data-validate novalidate>
    <div class="row2">${field('name', 'ชื่อ-นามสกุล', {value: u?.name, auto: 'name', ph: 'สมชาย ใจดี'})}
      ${field('phone', 'เบอร์โทรศัพท์', {type: 'tel', value: u?.phone, mode: 'numeric', auto: 'tel', ph: '0812345678'})}</div>
    ${field('email', 'อีเมล', {type: 'email', value: u?.email, auto: 'email', ph: 'name@example.com'})}
    <div class="row2">
      <div class="field"><label for="product_id">สินค้า <span class="req">*</span></label>
        <select id="product_id" name="product_id" required><option value="">— เลือกสินค้า —</option>
          ${ps.filter(p => p.stock > 0).map(p => `<option value="${p.id}" data-price="${p.price}" data-waste="${p.waste}">${esc(p.name)} — ${money(p.price)}</option>`).join('')}
        </select><div class="err"></div></div>
      ${field('qty', 'จำนวน', {type: 'number', value: 1, mode: 'numeric'})}
    </div>
    <div class="field"><label for="address">ที่อยู่จัดส่ง <span class="req">*</span></label>
      <textarea id="address" name="address" rows="3" required autocomplete="street-address" placeholder="บ้านเลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"></textarea><div class="err"></div></div>
    <div class="field"><label for="note">หมายเหตุ (ถ้ามี)</label><input id="note" name="note"></div>
    <div class="summary" id="order-summary" hidden></div>
    <button class="btn btn-primary" style="width:100%" type="submit">ยืนยันการสั่งซื้อ</button>
  </form>
</div></section>`;
};

view.done = id => {
  const o = O().find(x => x.id === +id), p = o && P().find(x => x.id === o.productId);
  if (!o) return view.notfound();
  return `<div class="page"><div class="container narrow center"><div class="big-ok">🎉</div><h1>สั่งซื้อสำเร็จ!</h1>
  <p>ขอบคุณคุณ ${esc(o.name)} — หมายเลขคำสั่งซื้อ <b>#${String(o.id).padStart(5, '0')}</b></p>
  <div class="panel" style="text-align:left"><p><b>${esc(p?.name || '(สินค้าถูกลบ)')}</b> × ${o.qty}<br>ยอดรวม <b>${money((p?.price || 0) * o.qty)}</b></p>
  <p>จัดส่งที่: ${esc(o.address)}</p><p class="hint">เราจะส่งรายละเอียดการชำระเงินไปที่ ${esc(o.email)} ภายใน 24 ชั่วโมง</p>
  <div class="summary">🌍 การสั่งซื้อครั้งนี้ช่วยลดขยะได้ประมาณ <b>${((p?.waste || 0) * o.qty).toLocaleString('th-TH')} กรัม</b></div></div>
  <p style="margin-top:1.5rem"><a class="btn btn-primary" href="#/">กลับหน้าแรก</a></p></div></div>`;
};

view.login = () => `<div class="page"><div class="container narrow"><h1 class="center">เข้าสู่ระบบ</h1>
  <form class="panel" data-form="login" data-validate novalidate>
    ${field('email', 'อีเมล', {type: 'email', auto: 'email'})}${field('password', 'รหัสผ่าน', {type: 'password', auto: 'current-password'})}
    <button class="btn btn-primary" style="width:100%">เข้าสู่ระบบ</button>
    <p class="center hint" style="margin-top:1rem">ยังไม่มีบัญชี? <a href="#/register">สมัครสมาชิก</a></p></form>
  <p class="center hint" style="margin-top:1rem">ทดสอบ → แอดมิน: admin@leafloop.com / admin1234<br>ผู้ใช้: user@leafloop.com / user1234</p></div></div>`;

view.register = () => `<div class="page"><div class="container narrow"><h1 class="center">สมัครสมาชิก</h1>
  <form class="panel" data-form="register" data-validate novalidate>
    ${field('name', 'ชื่อ-นามสกุล', {auto: 'name'})}${field('email', 'อีเมล', {type: 'email', auto: 'email'})}
    ${field('phone', 'เบอร์โทรศัพท์', {type: 'tel', mode: 'numeric', auto: 'tel'})}
    ${field('password', 'รหัสผ่าน', {type: 'password', auto: 'new-password', hint: 'อย่างน้อย 6 ตัวอักษร'})}
    ${field('confirm', 'ยืนยันรหัสผ่าน', {type: 'password', auto: 'new-password'})}
    <button class="btn btn-primary" style="width:100%">สมัครสมาชิก</button>
    <p class="center hint" style="margin-top:1rem">มีบัญชีแล้ว? <a href="#/login">เข้าสู่ระบบ</a></p></form></div></div>`;

view.account = () => {
  const u = me(), ps = P(), os = O().filter(o => o.userId === u.id).sort((a, b) => b.id - a.id);
  return `<div class="page"><div class="container"><h1>บัญชีของฉัน</h1><div class="form-wrap">
  <form class="panel" data-form="profile" data-validate novalidate><h3>ข้อมูลส่วนตัว</h3>
    ${field('name', 'ชื่อ-นามสกุล', {value: u.name})}
    <div class="field"><label>อีเมล</label><input value="${esc(u.email)}" disabled></div>
    ${field('phone', 'เบอร์โทรศัพท์', {type: 'tel', value: u.phone, mode: 'numeric'})}
    ${field('password', 'เปลี่ยนรหัสผ่าน (เว้นว่างถ้าไม่เปลี่ยน)', {type: 'password', required: false})}
    <button class="btn btn-primary">บันทึก</button></form>
  <div><h3>ประวัติการสั่งซื้อ</h3><div class="table-wrap"><table>
    <tr><th>#</th><th>สินค้า</th><th>จำนวน</th><th>ยอดรวม</th><th>สถานะ</th><th></th></tr>
    ${os.map(o => { const p = ps.find(x => x.id === o.productId); return `<tr><td>${String(o.id).padStart(5, '0')}</td><td>${esc(p?.name)}</td><td>${o.qty}</td>
      <td>${money((p?.price || 0) * o.qty)}</td><td><span class="badge ${o.status}">${STATUS[o.status]}</span></td>
      <td>${o.status === 'pending' ? `<button class="btn btn-danger btn-sm" data-act="cancel" data-id="${o.id}">ยกเลิก</button>` : ''}</td></tr>`; }).join('')
      || '<tr><td colspan="6" class="center hint">ยังไม่มีคำสั่งซื้อ — <a href="#/" data-scroll="products">เลือกซื้อสินค้า</a></td></tr>'}
  </table></div></div></div></div></div>`;
};

const adminTabs = on => `<h1>⚙️ จัดการระบบ</h1><nav class="admin-tabs">
  ${[['', 'ภาพรวม'], ['products', 'สินค้า'], ['orders', 'คำสั่งซื้อ'], ['users', 'สมาชิก']].map(([k, t]) => `<a href="#/admin${k ? '/' + k : ''}" class="${on === k ? 'on' : ''}">${t}</a>`).join('')}</nav>`;

view.admin = (sub, arg) => {
  const ps = P(), os = O(), us = U(), s = impact();
  if (!sub) {
    const rev = os.filter(o => o.status !== 'cancelled').reduce((t, o) => t + o.qty * (ps.find(p => p.id === o.productId)?.price || 0), 0);
    const low = ps.filter(p => p.active && p.stock <= 10);
    return `<div class="page"><div class="container">${adminTabs('')}
    <div class="kpis"><div class="kpi"><b>${money(rev)}</b>รายได้รวม</div>
      <div class="kpi"><b>${s.orders}</b>คำสั่งซื้อ (${os.filter(o => o.status === 'pending').length} รอดำเนินการ)</div>
      <div class="kpi"><b>${s.members}</b>สมาชิก</div><div class="kpi"><b>${s.kg} กก.</b>ขยะที่ช่วยลด</div></div>
    <h3>⚠️ สินค้าใกล้หมด (≤ 10 ชิ้น)</h3>
    ${low.length ? `<ul>${low.map(p => `<li>${esc(p.name)} — เหลือ ${p.stock} <a href="#/admin/products/${p.id}">เติมสต็อก</a></li>`).join('')}</ul>` : '<p class="hint">สต็อกปกติทุกรายการ</p>'}
    <p style="margin-top:2rem"><button class="btn btn-danger btn-sm" data-act="reset">รีเซ็ตข้อมูลกลับเป็นค่าตัวอย่าง</button></p></div></div>`;
  }
  if (sub === 'products' && !arg) return `<div class="page"><div class="container">${adminTabs('products')}
    <div class="toolbar"><h3 style="margin:0">สินค้า (${ps.length})</h3><a class="btn btn-primary btn-sm" href="#/admin/products/new">+ เพิ่มสินค้า</a></div>
    <div class="table-wrap"><table><tr><th></th><th>ชื่อ</th><th>ราคา</th><th>สต็อก</th><th>ลดขยะ (ก.)</th><th>แสดง</th><th></th></tr>
    ${[...ps].reverse().map(p => `<tr><td><img class="thumb" src="${esc(pimg(p))}" alt=""></td><td>${esc(p.name)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td>${p.waste}</td><td>${p.active ? '✅' : '—'}</td>
      <td style="white-space:nowrap"><a class="btn btn-ghost btn-sm" href="#/admin/products/${p.id}">แก้ไข</a>
      <button class="btn btn-danger btn-sm" data-act="del-product" data-id="${p.id}">ลบ</button></td></tr>`).join('')}</table></div></div></div>`;
  if (sub === 'products') {
    const p = arg === 'new' ? {name: '', description: '', price: '', stock: '', waste: '', image: '', active: true} : ps.find(x => x.id === +arg);
    if (!p) return view.notfound();
    return `<div class="page"><div class="container">${adminTabs('products')}
    <form class="panel" style="max-width:640px" data-form="product" data-id="${arg}" data-validate novalidate>
      <h3>${arg === 'new' ? 'เพิ่มสินค้าใหม่' : 'แก้ไขสินค้า'}</h3>
      ${field('name', 'ชื่อสินค้า', {value: p.name})}
      <div class="field"><label for="description">รายละเอียด</label><textarea id="description" name="description" rows="3">${esc(p.description)}</textarea></div>
      <div class="row2">${field('price', 'ราคา (บาท)', {type: 'number', value: p.price, mode: 'decimal'})}${field('stock', 'สต็อก', {type: 'number', value: p.stock, mode: 'numeric'})}</div>
      ${field('waste', 'ขยะที่ลดได้ต่อชิ้น (กรัม)', {type: 'number', value: p.waste, mode: 'numeric'})}
      <div class="field"><label for="image">รูปภาพ (ชื่อไฟล์ใน img/ หรือ URL)</label><input id="image" name="image" value="${esc(p.image)}" list="imgs" placeholder="img/bag.svg">
        <datalist id="imgs">${['toothbrush', 'bag', 'straw', 'wrap', 'shampoo', 'refill'].map(i => `<option value="img/${i}.svg">`).join('')}</datalist></div>
      <label style="display:flex;gap:.5rem;align-items:center;margin-bottom:1rem"><input type="checkbox" name="active" ${p.active ? 'checked' : ''} style="width:20px;height:20px"> แสดงบนหน้าเว็บ</label>
      <button class="btn btn-primary">บันทึก</button> <a class="btn btn-ghost" href="#/admin/products">ยกเลิก</a></form></div></div>`;
  }
  if (sub === 'orders') return `<div class="page"><div class="container">${adminTabs('orders')}<h3>คำสั่งซื้อ (${os.length})</h3>
    <div class="table-wrap"><table><tr><th>#</th><th>ลูกค้า</th><th>ติดต่อ</th><th>สินค้า</th><th>ยอดรวม</th><th>สถานะ</th><th></th></tr>
    ${[...os].reverse().map(o => { const p = ps.find(x => x.id === o.productId); return `<tr>
      <td>${String(o.id).padStart(5, '0')}<br><span class="hint">${esc(o.createdAt.slice(0, 10))}</span></td>
      <td>${esc(o.name)}<br><span class="hint">${esc(o.address)}</span></td><td>${esc(o.phone)}<br><span class="hint">${esc(o.email)}</span></td>
      <td>${esc(p?.name)} × ${o.qty}</td><td>${money((p?.price || 0) * o.qty)}</td>
      <td><select data-act="status" data-id="${o.id}" aria-label="สถานะ">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
      <td><button class="btn btn-danger btn-sm" data-act="del-order" data-id="${o.id}">ลบ</button></td></tr>`; }).join('')
      || '<tr><td colspan="7" class="center hint">ยังไม่มีคำสั่งซื้อ</td></tr>'}</table></div></div></div>`;
  if (sub === 'users') { const m = me(); return `<div class="page"><div class="container">${adminTabs('users')}<h3>สมาชิก (${us.length})</h3>
    <div class="table-wrap"><table><tr><th>ชื่อ</th><th>อีเมล</th><th>โทร</th><th>สิทธิ์</th><th>สมัครเมื่อ</th><th></th></tr>
    ${us.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.phone)}</td>
      <td>${u.id === m.id ? '<span class="badge admin">admin (คุณ)</span>' : `<select data-act="role" data-id="${u.id}" aria-label="สิทธิ์"><option value="user" ${u.role === 'user' ? 'selected' : ''}>user</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>admin</option></select>`}</td>
      <td>${esc(u.createdAt.slice(0, 10))}</td><td>${u.id !== m.id ? `<button class="btn btn-danger btn-sm" data-act="del-user" data-id="${u.id}">ลบ</button>` : ''}</td></tr>`).join('')}</table></div></div></div>`; }
  return view.notfound();
};
view.notfound = (code = 404, msg = 'ไม่พบหน้าที่คุณต้องการ') => `<div class="page"><div class="container narrow center"><div class="big-ok">🍂</div><h1>${code}</h1><p>${msg}</p><a class="btn btn-primary" href="#/">กลับหน้าแรก</a></div></div>`;

// ------------------------------------------------------------ router
function render() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean), u = me();
  let html;
  const r = parts[0] || 'home';
  if (r === 'home') html = view.home();
  else if (r === 'login' || r === 'register') html = u ? (location.hash = '#/', '') : view[r]();
  else if (r === 'done') html = view.done(parts[1]);
  else if (r === 'account') { if (!u) { flash('กรุณาเข้าสู่ระบบก่อน', 'error'); location.hash = '#/login'; return; } html = view.account(); }
  else if (r === 'admin') {
    if (!u) { flash('กรุณาเข้าสู่ระบบก่อน', 'error'); location.hash = '#/login'; return; }
    html = u.role === 'admin' ? view.admin(parts[1], parts[2]) : view.notfound(403, 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้');
  } else html = view.notfound();
  $('#app').innerHTML = html; navbar();
  $('#menu').classList.remove('open'); $('.burger').setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0);
  if (pendingScroll) { const id = pendingScroll; pendingScroll = null; setTimeout(() => scrollToSec(id), 50); }
  bindPage();
}
window.addEventListener('hashchange', render);

function bindPage() {
  // count-up
  $$('[data-count]').forEach(el => {
    const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
    const run = () => { const t0 = performance.now(); const tick = t => { const p = Math.min((t - t0) / 1200, 1), v = end * (1 - Math.pow(1 - p, 3));
      el.textContent = v.toLocaleString('th-TH', {minimumFractionDigits: dec, maximumFractionDigits: dec}); if (p < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { run(); io.disconnect(); } }, {threshold: .4}); io.observe(el); }
  });
  // order summary
  const f = $('#order-form'); if (!f) return;
  const sum = $('#order-summary'), upd = () => {
    const o = f.product_id.selectedOptions[0]; if (!o || !o.value) { sum.hidden = true; return; }
    const q = Math.max(1, +f.qty.value || 1); sum.hidden = false;
    sum.innerHTML = `ยอดรวม <b>${(o.dataset.price * q).toLocaleString('th-TH')} บาท</b> · ช่วยลดขยะประมาณ <b>${(o.dataset.waste * q).toLocaleString('th-TH')} กรัม</b> 🌍`;
  };
  f.product_id.addEventListener('change', upd); f.qty.addEventListener('input', upd);
}

// ------------------------------------------------------------ actions (click / change)
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-scroll]');
  if (a) {
    const id = a.dataset.scroll;
    if (a.dataset.pick) pendingPick = a.dataset.pick;
    if (location.hash === '#/' || location.hash === '' || location.hash === '#') { e.preventDefault(); scrollToSec(id); applyPick(); $('#menu').classList.remove('open'); $('.burger').setAttribute('aria-expanded', 'false'); }
    else { pendingScroll = id; setTimeout(applyPick, 120); }
    return;
  }
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return;
  const id = +b.dataset.id, act = b.dataset.act;
  if (act === 'logout') { save('ll_session', null); flash('ออกจากระบบแล้ว'); if (location.hash === '#/') render(); return; }
  const admin = me()?.role === 'admin';
  if (act === 'cancel') {
    const os = O(), o = os.find(x => x.id === id && x.userId === me()?.id);
    if (o?.status === 'pending' && confirm('ยืนยันยกเลิกคำสั่งซื้อนี้?')) {
      o.status = 'cancelled'; const ps = P(), p = ps.find(x => x.id === o.productId); if (p) p.stock += o.qty;
      save('ll_orders', os); save('ll_products', ps); flash('ยกเลิกคำสั่งซื้อแล้ว'); render();
    }
  } else if (!admin) return;
  else if (act === 'del-product' && confirm('ลบสินค้านี้? คำสั่งซื้อที่เกี่ยวข้องจะถูกลบด้วย')) {
    save('ll_products', P().filter(p => p.id !== id)); save('ll_orders', O().filter(o => o.productId !== id)); flash('ลบสินค้าแล้ว'); render();
  } else if (act === 'del-order' && confirm('ลบคำสั่งซื้อนี้?')) { save('ll_orders', O().filter(o => o.id !== id)); flash('ลบคำสั่งซื้อแล้ว'); render(); }
  else if (act === 'del-user' && id !== me().id && confirm('ลบสมาชิกนี้?')) {
    save('ll_users', U().filter(u => u.id !== id)); save('ll_orders', O().map(o => o.userId === id ? {...o, userId: null} : o)); flash('ลบสมาชิกแล้ว'); render();
  } else if (act === 'reset' && confirm('ล้างข้อมูลทั้งหมดและกลับเป็นค่าตัวอย่าง?')) { seed(); save('ll_session', 1); flash('รีเซ็ตข้อมูลแล้ว'); render(); }
});
document.addEventListener('change', e => {
  const s = e.target.closest('select[data-act]'); if (!s || me()?.role !== 'admin') return;
  const id = +s.dataset.id;
  if (s.dataset.act === 'status') { const os = O(); os.find(o => o.id === id).status = s.value; save('ll_orders', os); flash('อัปเดตสถานะแล้ว'); }
  if (s.dataset.act === 'role' && id !== me().id) { const us = U(); us.find(u => u.id === id).role = s.value; save('ll_users', us); flash('เปลี่ยนสิทธิ์แล้ว'); }
});
let pendingPick = null;
function applyPick() {
  if (!pendingPick) return; const f = $('#order-form'); if (!f) return;
  f.product_id.value = pendingPick; f.product_id.dispatchEvent(new Event('change')); pendingPick = null;
}

// ------------------------------------------------------------ form submit handlers
const submits = {
  order(form, d) {
    const ps = P(), p = ps.find(x => x.id === +d.product_id && x.active), qty = +d.qty;
    if (!p) return flash('ไม่พบสินค้า', 'error');
    if (qty > p.stock) { form.qty.closest('.field').classList.add('invalid'); $('.err', form.qty.closest('.field')).textContent = `สินค้าคงเหลือ ${p.stock} ชิ้น`; return; }
    const os = O(), o = {id: nextId(os), userId: me()?.id ?? null, name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(),
      address: d.address.trim(), productId: p.id, qty, note: (d.note || '').trim(), status: 'pending', createdAt: now()};
    p.stock -= qty; os.push(o); save('ll_orders', os); save('ll_products', ps);
    location.hash = '#/done/' + o.id;
  },
  login(form, d) {
    const u = U().find(x => x.email === d.email.trim().toLowerCase());
    if (!u || u.pw !== hash(d.password)) return flash('อีเมลหรือรหัสผ่านไม่ถูกต้อง', 'error');
    save('ll_session', u.id); flash('สวัสดี ' + u.name); location.hash = u.role === 'admin' ? '#/admin' : '#/';
  },
  register(form, d) {
    const us = U(), email = d.email.trim().toLowerCase();
    if (us.some(x => x.email === email)) { const b = form.email.closest('.field'); b.classList.add('invalid'); $('.err', b).textContent = 'อีเมลนี้ถูกใช้งานแล้ว'; return; }
    const u = {id: nextId(us), name: d.name.trim(), email, phone: d.phone.trim(), pw: hash(d.password), role: 'user', createdAt: now()};
    us.push(u); save('ll_users', us); save('ll_session', u.id); flash('สมัครสมาชิกสำเร็จ ยินดีต้อนรับสู่ LeafLoop 🌱'); location.hash = '#/';
  },
  profile(form, d) {
    const us = U(), u = us.find(x => x.id === me().id); u.name = d.name.trim(); u.phone = d.phone.trim();
    if (d.password) u.pw = hash(d.password);
    save('ll_users', us); flash('บันทึกข้อมูลแล้ว'); render();
  },
  product(form, d) {
    if (me()?.role !== 'admin') return;
    const ps = P(), v = {name: d.name.trim(), description: (d.description || '').trim(), price: +d.price, stock: +d.stock, waste: +d.waste,
      image: (d.image || '').trim() || 'img/refill.svg', active: form.active.checked};
    if (form.dataset.id === 'new') ps.push({id: nextId(ps), ...v}); else Object.assign(ps.find(p => p.id === +form.dataset.id), v);
    save('ll_products', ps); flash('บันทึกสินค้าแล้ว'); location.hash = '#/admin/products';
  }
};

navbar(); render();

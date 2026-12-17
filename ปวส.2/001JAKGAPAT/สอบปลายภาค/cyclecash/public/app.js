const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('th-TH');
async function api(url, method = 'GET', body) {
  const r = await fetch('/api' + url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'เกิดข้อผิดพลาด');
  return d;
}
let me = null, items = [], editId = null;
const types = () => items.filter(i => i.kind === 'type'), rewards = () => items.filter(i => i.kind === 'reward');

// ---------- Navbar ----------
$('#burger').onclick = () => { const o = $('#menu').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); };
$('#menu').onclick = e => { if (e.target.tagName === 'A') $('#menu').classList.remove('open'); };
function renderAuth() {
  $('#authArea').innerHTML = me
    ? `<span>${esc(me.name)} · <b>${fmt(me.points)}</b> แต้ม</span> <a href="#account">บัญชี</a> <a href="#" id="logout">ออกจากระบบ</a>`
    : `<a href="#" id="loginBtn">เข้าสู่ระบบ</a>`;
  $('#loginBtn') && ($('#loginBtn').onclick = e => { e.preventDefault(); openAuth(false); });
  $('#logout') && ($('#logout').onclick = async e => { e.preventDefault(); await api('/logout', 'POST'); me = null; init(); });
}
let reg = false;
function openAuth(r) {
  reg = r; $('#authTitle').textContent = r ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'; $('#authBtn').textContent = r ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ';
  $('#authSwitch').textContent = r ? 'มีบัญชีแล้ว? เข้าสู่ระบบ' : 'ยังไม่มีบัญชี? สมัครสมาชิก';
  $('#nameRow').hidden = !r; $('#authMsg').textContent = ''; if (!$('#authDlg').open) $('#authDlg').showModal();
}
$('#authSwitch').onclick = () => openAuth(!reg);
$('#authClose').onclick = () => $('#authDlg').close();
$('#authForm').onsubmit = async e => {
  e.preventDefault();
  try { me = await api(reg ? '/register' : '/login', 'POST', Object.fromEntries(new FormData(e.target))); $('#authDlg').close(); e.target.reset(); init(); }
  catch (err) { $('#authMsg').textContent = err.message; }
};

// ---------- การ์ด + เครื่องคำนวณแต้ม ----------
const pic = i => /^https?:/.test(i.image) ? `<img src="${esc(i.image)}" alt="${esc(i.name)}">` : esc(i.image);
function card(i, btn) {
  return `<article class="card"><div class="pic">${pic(i)}</div><div class="body"><h3>${esc(i.name)}</h3><p>${esc(i.description)}</p>
    <span class="pts">${fmt(i.value)} ${i.kind === 'type' ? 'แต้ม/กก.' : 'แต้ม'}</span>${btn}</div></article>`;
}
function calc() {
  const t = items.find(i => i.id == $('#calcType').value), kg = Math.max(0, Number($('#calcKg').value) || 0);
  $('#calcPts').textContent = t ? fmt(Math.round(kg * t.value)) : 0;
  $('#calcCo2').textContent = t ? `ช่วยลดก๊าซเรือนกระจกได้ราว ${fmt(Math.round(kg * t.impact / 1000 * 10) / 10)} กก. CO₂` : '';
}
$('#calcType').onchange = $('#calcKg').oninput = calc;
async function loadItems() {
  items = await api('/items');
  $('#typeGrid').innerHTML = types().map(i => card(i, `<span class="tag">ลด CO₂ ได้ ${fmt(i.impact / 1000)} กก. ต่อ กก.</span><button class="btn alt" data-pick="${i.id}">นัดรับขยะชนิดนี้</button>`)).join('') || '<p>ยังไม่มีข้อมูล</p>';
  $('#rewardGrid').innerHTML = rewards().map(i => card(i, `<button class="btn" data-redeem="${i.id}">แลกด้วยแต้ม</button>`)).join('') || '<p>ยังไม่มีของรางวัล</p>';
  const opts = types().map(i => `<option value="${i.id}">${esc(i.name)} (${i.value} แต้ม/กก.)</option>`).join('');
  $('#calcType').innerHTML = opts; $('[name=type_id]').innerHTML = opts; calc();
}
$('#typeGrid').onclick = e => { const id = e.target.dataset.pick; if (id) { $('[name=type_id]').value = id; location.hash = '#pickup'; $('[name=kg]').focus(); } };
$('#rewardGrid').onclick = async e => {
  const id = e.target.dataset.redeem; if (!id) return;
  if (!me) return openAuth(false);
  const m = $('#rewardMsg'); m.className = 'msg';
  try { const r = await api('/redeem', 'POST', { item_id: id }); m.className = 'msg ok'; m.textContent = `แลก "${r.item}" สำเร็จ! เหลือ ${fmt(r.points)} แต้ม ทีมงานจะติดต่อเพื่อจัดส่ง`; me.points = r.points; renderAuth(); }
  catch (err) { m.textContent = err.message; }
};
async function loadStats() {
  const s = await api('/stats');
  $('#sKg').textContent = fmt(Math.round(s.kg * 10) / 10); $('#sCo2').textContent = fmt(Math.round(s.co2_g / 1000)); $('#sMembers').textContent = fmt(s.members);
}

// ---------- ฟอร์มนัดรับ (Validation) ----------
const rules = {
  name: v => v.trim().length >= 2 || 'กรุณากรอกชื่อ-นามสกุล',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'รูปแบบอีเมลไม่ถูกต้อง',
  phone: v => /^0\d{8,9}$/.test(v) || 'เบอร์โทรต้องเป็นตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0',
  kg: v => (v >= 1 && v <= 500) || 'น้ำหนักต้องอยู่ระหว่าง 1-500 กก.',
  address: v => v.trim().length >= 10 || 'กรุณากรอกที่อยู่ให้ครบถ้วน'
};
const fillMe = () => { const f = $('#pickupForm'); f.name.value = me.name; f.email.value = me.email; };
$('#pickupForm').onsubmit = async e => {
  e.preventDefault(); const f = e.target, msg = $('#pickupMsg'); msg.className = 'msg full';
  for (const k in rules) { const ok = rules[k](f[k].value); f[k].classList.toggle('bad', ok !== true); if (ok !== true) { msg.textContent = ok; f[k].focus(); return; } }
  try {
    const r = await api('/pickups', 'POST', Object.fromEntries(new FormData(f)));
    msg.className = 'msg ok full'; msg.textContent = `รับเรื่องแล้ว! เลขที่นัดรับ #${r.id} คาดว่าจะได้ราว ${fmt(r.est_points)} แต้ม (คิดตามน้ำหนักจริงที่ชั่ง)`;
    f.reset(); f.kg.value = 5; me && fillMe(); me && renderAccount();
  } catch (err) { msg.textContent = err.message; }
};

// ---------- บัญชี / แอดมิน (เพิ่ม ลบ แก้ไข) ----------
const st = s => `<span class="status ${s}">${s === 'done' ? 'เติมแต้มแล้ว' : 'รอรับขยะ'}</span>`;
async function renderAccount() {
  const sec = $('#account'); sec.hidden = !me; if (!me) return;
  const list = await api('/pickups'), admin = me.role === 'admin';
  let h = `<h2>${admin ? 'ระบบจัดการหลังบ้าน (แอดมิน)' : `บัญชีของฉัน: ${fmt(me.points)} แต้ม`}</h2>`;
  if (admin) {
    h += `<h3>จัดการขยะที่รับ / ของรางวัล</h3><form id="iForm"><select name="kind"><option value="type">ขยะที่รับ</option><option value="reward">ของรางวัล</option></select>
      <input name="name" placeholder="ชื่อ" required><input name="description" placeholder="คำอธิบาย"><input name="value" type="number" min="0" placeholder="แต้ม (ต่อ กก. / ที่ใช้แลก)" required>
      <input name="image" placeholder="อีโมจิ หรือ URL รูป"><input name="impact" type="number" min="0" placeholder="กรัม CO₂ ที่ลดได้ต่อ กก. (เฉพาะขยะ)">
      <button class="btn" id="iBtn">เพิ่มรายการ</button><p class="msg full" id="iMsg"></p></form>
      <div class="tw"><table><tr><th>ประเภท</th><th>ชื่อ</th><th>แต้ม</th><th></th></tr>${items.map(i => `<tr><td>${i.kind === 'type' ? 'ขยะ' : 'รางวัล'}</td><td>${esc(i.name)}</td><td>${i.value}</td>
      <td><button class="row-btn" data-ei="${i.id}">แก้ไข</button><button class="row-btn del" data-di="${i.id}">ลบ</button></td></tr>`).join('')}</table></div>`;
  }
  h += `<h3>${admin ? 'รายการนัดรับขยะทั้งหมด' : 'ประวัตินัดรับขยะ'}</h3><div class="tw"><table><tr><th>#</th><th>ขยะ</th><th>กก.</th><th>แต้ม</th>${admin ? '<th>ผู้นัด</th><th></th>' : ''}<th>สถานะ</th></tr>
    ${list.map(p => `<tr><td>${p.id}</td><td>${esc(p.type_name)}</td><td>${p.kg}</td><td>${p.points}</td>${admin ? `<td>${esc(p.name)} (${esc(p.phone)})</td>
      <td>${p.status !== 'done' ? `<button class="row-btn" data-ap="${p.id}" data-kg="${p.kg}">ชั่งแล้ว/เติมแต้ม</button>` : ''}<button class="row-btn del" data-dp="${p.id}">ลบ</button></td>` : ''}<td>${st(p.status)}</td></tr>`).join('') || '<tr><td colspan="7">ยังไม่มีรายการ</td></tr>'}</table></div>`;
  if (admin) {
    const users = await api('/users');
    h += `<h3>สมาชิก</h3><div class="tw"><table><tr><th>ชื่อ</th><th>อีเมล</th><th>สิทธิ์</th><th>แต้ม</th><th></th></tr>${users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role}</td><td>${u.points}</td>
      <td>${u.id !== me.id ? `<button class="row-btn del" data-du="${u.id}">ลบ</button>` : ''}</td></tr>`).join('')}</table></div>`;
  }
  sec.innerHTML = h;
  if (admin) $('#iForm').onsubmit = async e => {
    e.preventDefault();
    try { await api(editId ? '/items/' + editId : '/items', editId ? 'PUT' : 'POST', Object.fromEntries(new FormData(e.target))); editId = null; await loadItems(); renderAccount(); }
    catch (err) { $('#iMsg').textContent = err.message; }
  };
}
$('#account').onclick = async e => {
  const d = e.target.dataset;
  try {
    if (d.di && confirm('ลบรายการนี้?')) { await api('/items/' + d.di, 'DELETE'); await loadItems(); }
    else if (d.dp && confirm('ลบรายการนัดรับนี้?')) { await api('/pickups/' + d.dp, 'DELETE'); loadStats(); }
    else if (d.du && confirm('ลบสมาชิกนี้?')) await api('/users/' + d.du, 'DELETE');
    else if (d.ap) { const kg = prompt('น้ำหนักจริงที่ชั่งได้ (กก.)', d.kg); if (kg === null) return; const r = await api(`/pickups/${d.ap}/approve`, 'PUT', { kg }); alert(`เติมแต้มให้สมาชิกแล้ว ${r.points} แต้ม`); loadStats(); }
    else if (d.ei) { const i = items.find(x => x.id == d.ei), f = $('#iForm'); editId = i.id; ['kind', 'name', 'description', 'value', 'image', 'impact'].forEach(k => f[k].value = i[k]); $('#iBtn').textContent = 'บันทึกการแก้ไข'; f.name.focus(); return; }
    else return;
    renderAccount();
  } catch (err) { alert(err.message); }
};

async function init() {
  try { me = await api('/me'); } catch { me = null; }
  renderAuth(); await loadItems(); me && fillMe(); loadStats(); renderAccount();
}
init();

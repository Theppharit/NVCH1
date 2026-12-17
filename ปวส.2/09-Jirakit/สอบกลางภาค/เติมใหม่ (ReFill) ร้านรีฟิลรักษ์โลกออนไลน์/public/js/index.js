// หน้าแรก: โหลดสินค้า/สถิติจากฐานข้อมูล และจัดการฟอร์มสั่งซื้อ
const $ = id => document.getElementById(id);
const fmt = n => Number(n).toLocaleString('th-TH');
let products = [];

async function loadStats() {
  try {
    const s = await api('/api/stats');
    $('heroPlastic').textContent = fmt(s.plasticSaved);
    $('statPlastic').textContent = fmt(s.plasticSaved);
    $('statOrders').textContent = fmt(s.orders);
    $('statMembers').textContent = fmt(s.members);
  } catch { /* แสดงค่าตั้งต้นใน HTML */ }
}

function stockTag(p) {
  if (p.stock <= 0) return '<span class="tag out">สินค้าหมด</span>';
  if (p.stock <= 10) return `<span class="tag low">เหลือ ${p.stock} ชิ้น</span>`;
  return `<span class="tag">ลดพลาสติก ${p.plastic_saved} ชิ้น/หน่วย</span>`;
}

async function loadProducts() {
  try { products = await api('/api/products'); }
  catch { $('productGrid').innerHTML = '<p class="alert">โหลดสินค้าไม่สำเร็จ กรุณารีเฟรชหน้า</p>'; return; }
  $('productGrid').innerHTML = products.length ? products.map(p => `
    <article class="card">
      <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
      <div class="card-body">
        ${stockTag(p)}
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.description)}</p>
        <div class="card-foot">
          <span class="price">${baht(p.price)}</span>
          <button class="btn btn-sm" data-buy="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>สั่งซื้อ</button>
        </div>
      </div>
    </article>`).join('') : '<p>ยังไม่มีสินค้าในร้าน</p>';
  $('product_id').innerHTML = '<option value="">เลือกสินค้า</option>' +
    products.filter(p => p.stock > 0).map(p => `<option value="${p.id}">${esc(p.name)} (${baht(p.price)})</option>`).join('');
  updateTotal();
}

$('productGrid').addEventListener('click', e => {
  const id = e.target.dataset.buy;
  if (!id) return;
  $('product_id').value = id;
  updateTotal();
  $('order').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => $('quantity').focus({ preventScroll: true }), 500);
});

function updateTotal() {
  const p = products.find(x => x.id == $('product_id').value);
  const q = Math.max(1, Number($('quantity').value) || 1);
  $('totalPrice').textContent = baht(p ? p.price * q : 0);
}
$('product_id').addEventListener('change', updateTotal);
$('quantity').addEventListener('input', updateTotal);

// ----- Validation ฝั่งหน้าเว็บ (เซิร์ฟเวอร์ตรวจซ้ำอีกชั้น) -----
const rules = {
  product_id: v => v ? '' : 'กรุณาเลือกสินค้า',
  quantity: v => (Number.isInteger(+v) && +v >= 1 && +v <= 20) ? '' : 'จำนวนต้องอยู่ระหว่าง 1-20',
  name: v => v.trim() ? '' : 'กรุณากรอกชื่อ-นามสกุล',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@example.com',
  phone: v => /^0\d{8,9}$/.test(v.replace(/[-\s]/g, '')) ? '' : 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9-10 หลัก',
  address: v => v.trim().length >= 10 ? '' : 'กรุณากรอกที่อยู่ให้ครบถ้วน (อย่างน้อย 10 ตัวอักษร)'
};
function showErr(name, msg) {
  const el = $(name); if (!el) return;
  el.closest('.field').classList.toggle('invalid', !!msg);
  el.setAttribute('aria-invalid', !!msg);
  document.querySelector(`[data-for="${name}"]`).textContent = msg || '';
}
Object.keys(rules).forEach(n => $(n).addEventListener('blur', () => showErr(n, rules[n]($(n).value))));

$('orderForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('formError').hidden = true;
  let firstBad = null;
  for (const n of Object.keys(rules)) {
    const msg = rules[n]($(n).value); showErr(n, msg);
    if (msg && !firstBad) firstBad = n;
  }
  if (firstBad) return $(firstBad).focus();

  const body = Object.fromEntries(Object.keys(rules).map(n => [n, $(n).value]));
  $('submitBtn').disabled = true; $('submitBtn').textContent = 'กำลังส่ง...';
  try {
    const r = await api('/api/orders', 'POST', body);
    $('formBox').hidden = true;
    $('successBox').hidden = false;
    $('successBox').innerHTML = `
      <h3>สั่งซื้อสำเร็จ ขอบคุณที่เติมแทนทิ้ง</h3>
      <p>หมายเลขออเดอร์ <b>#${r.id}</b><br>${esc(r.product)} รวม <b>${baht(r.total)}</b></p>
      <p>เราจะติดต่อกลับทางอีเมล ${esc(body.email)} เพื่อแจ้งวิธีชำระเงิน${r.earned ? `<br>คุณได้รับ <b>${r.earned} แต้ม</b> เข้าบัญชีสมาชิกแล้ว` : ''}</p>
      <button class="btn btn-sm" id="againBtn">สั่งซื้ออีกครั้ง</button>`;
    $('againBtn').onclick = () => {
      $('orderForm').reset(); $('quantity').value = 1; updateTotal();
      $('successBox').hidden = true; $('formBox').hidden = false;
    };
    loadProducts(); loadStats();
  } catch (err) {
    if (err.fields) Object.entries(err.fields).forEach(([n, m]) => showErr(n, m));
    $('formError').textContent = err.message; $('formError').hidden = false;
  } finally { $('submitBtn').disabled = false; $('submitBtn').textContent = 'ยืนยันการสั่งซื้อ'; }
});

// กรอกข้อมูลสมาชิกให้อัตโนมัติ
loadUser().then(u => {
  if (!u) return;
  $('name').value = u.name; $('email').value = u.email;
  $('memberNote').textContent = `สวัสดีคุณ ${u.name} ทุกออเดอร์จะได้แต้มสะสมเข้าบัญชีของคุณอัตโนมัติ (ตอนนี้ ${u.points} แต้ม)`;
});
loadProducts(); loadStats();

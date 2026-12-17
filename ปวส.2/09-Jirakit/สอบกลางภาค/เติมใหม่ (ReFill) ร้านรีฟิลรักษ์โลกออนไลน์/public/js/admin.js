const $ = id => document.getElementById(id);
const STATUS = { pending: 'รอชำระเงิน', paid: 'ชำระแล้ว', shipped: 'กำลังจัดส่ง', done: 'สำเร็จ', cancelled: 'ยกเลิก' };
let me = null, products = [];

async function init() {
  me = await loadUser();
  if (!me || me.role !== 'admin') return (location.href = 'login.html');
  loadProducts(); loadOrders(); loadUsers();
}

// ----- แท็บ -----
document.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b === btn));
  ['products', 'orders', 'users'].forEach(t => $('tab-' + t).hidden = t !== btn.dataset.tab);
}));

// ----- สินค้า (เพิ่ม / แก้ไข / ลบ) -----
async function loadProducts() {
  products = await api('/api/products');
  $('productRows').innerHTML = products.map(p => `<tr>
    <td><img class="thumb" src="${esc(p.image)}" alt=""></td><td>${esc(p.name)}</td><td>${baht(p.price)}</td><td>${p.stock}</td><td>${p.plastic_saved}</td>
    <td><div class="actions"><button class="btn btn-ghost btn-sm" data-edit="${p.id}">แก้ไข</button><button class="btn btn-danger btn-sm" data-del="${p.id}">ลบ</button></div></td></tr>`).join('')
    || '<tr><td colspan="6">ยังไม่มีสินค้า</td></tr>';
}
function resetForm() {
  $('pForm').reset(); $('pid').value = ''; $('pplastic').value = 1;
  $('pfTitle').textContent = 'เพิ่มสินค้าใหม่'; $('pfSubmit').textContent = 'เพิ่มสินค้า'; $('pfCancel').hidden = true; $('pfErr').hidden = true;
}
$('pfCancel').onclick = resetForm;
$('productRows').addEventListener('click', async e => {
  const edit = e.target.dataset.edit, del = e.target.dataset.del;
  if (edit) {
    const p = products.find(x => x.id == edit);
    $('pid').value = p.id; $('pname').value = p.name; $('pdesc').value = p.description; $('pprice').value = p.price;
    $('pstock').value = p.stock; $('pplastic').value = p.plastic_saved; $('pimage').value = p.image;
    $('pfTitle').textContent = 'แก้ไขสินค้า #' + p.id; $('pfSubmit').textContent = 'บันทึกการแก้ไข'; $('pfCancel').hidden = false;
    $('pForm').scrollIntoView({ behavior: 'smooth' });
  }
  if (del && confirm('ลบสินค้านี้ใช่หรือไม่? (ประวัติออเดอร์เดิมจะยังอยู่)')) {
    try { await api('/api/products/' + del, 'DELETE'); toast('ลบสินค้าแล้ว'); loadProducts(); } catch (err) { toast(err.message); }
  }
});
$('pForm').addEventListener('submit', async e => {
  e.preventDefault(); $('pfErr').hidden = true;
  const body = { name: $('pname').value, description: $('pdesc').value, price: $('pprice').value,
    stock: $('pstock').value, plastic_saved: $('pplastic').value, image: $('pimage').value };
  const id = $('pid').value;
  try {
    await api(id ? '/api/products/' + id : '/api/products', id ? 'PUT' : 'POST', body);
    toast(id ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มสินค้าแล้ว'); resetForm(); loadProducts();
  } catch (err) { $('pfErr').textContent = err.message; $('pfErr').hidden = false; }
});

// ----- ออเดอร์ -----
async function loadOrders() {
  const rows = await api('/api/admin/orders');
  $('orderRows').innerHTML = rows.map(o => `<tr>
    <td>${o.id}</td><td>${esc(o.created_at)}</td>
    <td>${esc(o.customer_name)}<br><small>${esc(o.phone)} | ${esc(o.email)}</small></td>
    <td>${esc(o.product_name)}</td><td>${o.quantity}</td><td>${baht(o.total)}</td>
    <td><select data-status="${o.id}" aria-label="สถานะออเดอร์ #${o.id}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
    <td><button class="btn btn-danger btn-sm" data-delorder="${o.id}">ลบ</button></td></tr>`).join('')
    || '<tr><td colspan="8">ยังไม่มีออเดอร์</td></tr>';
}
$('orderRows').addEventListener('change', async e => {
  if (!e.target.dataset.status) return;
  try { await api('/api/admin/orders/' + e.target.dataset.status, 'PUT', { status: e.target.value }); toast('อัปเดตสถานะแล้ว'); loadProducts(); }
  catch (err) { toast(err.message); loadOrders(); }
});
$('orderRows').addEventListener('click', async e => {
  const id = e.target.dataset.delorder;
  if (id && confirm(`ลบออเดอร์ #${id} ถาวรใช่หรือไม่?`)) {
    try { await api('/api/admin/orders/' + id, 'DELETE'); toast('ลบออเดอร์แล้ว'); loadOrders(); } catch (err) { toast(err.message); }
  }
});

// ----- สมาชิก -----
async function loadUsers() {
  const rows = await api('/api/admin/users');
  $('userRows').innerHTML = rows.map(u => `<tr>
    <td>${u.id}</td><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.points}</td>
    <td><select data-role="${u.id}" aria-label="บทบาทของ ${esc(u.name)}" ${u.id === me.id ? 'disabled' : ''}>
      <option value="user" ${u.role === 'user' ? 'selected' : ''}>สมาชิก</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>แอดมิน</option></select></td>
    <td>${u.id === me.id ? '' : `<button class="btn btn-danger btn-sm" data-deluser="${u.id}">ลบ</button>`}</td></tr>`).join('');
}
$('userRows').addEventListener('change', async e => {
  if (!e.target.dataset.role) return;
  try { await api('/api/admin/users/' + e.target.dataset.role, 'PUT', { role: e.target.value }); toast('เปลี่ยนบทบาทแล้ว'); }
  catch (err) { toast(err.message); loadUsers(); }
});
$('userRows').addEventListener('click', async e => {
  const id = e.target.dataset.deluser;
  if (id && confirm('ลบสมาชิกคนนี้ใช่หรือไม่?')) {
    try { await api('/api/admin/users/' + id, 'DELETE'); toast('ลบสมาชิกแล้ว'); loadUsers(); } catch (err) { toast(err.message); }
  }
});
init();

const $ = id => document.getElementById(id);
const STATUS = { pending: 'รอชำระเงิน', paid: 'ชำระแล้ว', shipped: 'กำลังจัดส่ง', done: 'สำเร็จ', cancelled: 'ยกเลิก' };

async function init() {
  const u = await loadUser();
  if (!u) return (location.href = 'login.html');
  if (u.role === 'admin') return (location.href = 'admin.html');
  $('pname').value = u.name; $('pemail').value = u.email; $('pts').textContent = u.points;
  loadOrders();
}
async function loadOrders() {
  const rows = await api('/api/orders/mine');
  $('ordCount').textContent = rows.length;
  $('orderRows').innerHTML = rows.length ? rows.map(o => `<tr>
    <td>${o.id}</td><td>${esc(o.created_at)}</td><td>${esc(o.product_name)}</td><td>${o.quantity}</td><td>${baht(o.total)}</td>
    <td><span class="badge ${o.status}">${STATUS[o.status]}</span></td>
    <td>${o.status === 'pending' ? `<button class="btn btn-danger btn-sm" data-cancel="${o.id}">ยกเลิก</button>` : ''}</td></tr>`).join('')
    : '<tr><td colspan="7">ยังไม่มีออเดอร์ <a href="index.html#products">เลือกสินค้ากันเลย</a></td></tr>';
}
$('orderRows').addEventListener('click', async e => {
  const id = e.target.dataset.cancel;
  if (!id || !confirm(`ยกเลิกออเดอร์ #${id} ใช่หรือไม่?`)) return;
  try { await api(`/api/orders/${id}/cancel`, 'POST'); toast('ยกเลิกออเดอร์แล้ว'); loadOrders(); }
  catch (err) { toast(err.message); }
});
$('profForm').addEventListener('submit', async e => {
  e.preventDefault(); $('profErr').hidden = true;
  try { await api('/api/me', 'PUT', { name: $('pname').value }); toast('บันทึกชื่อแล้ว'); }
  catch (err) { $('profErr').textContent = err.message; $('profErr').hidden = false; }
});
init();

// ฟังก์ชันที่ใช้ร่วมกันทุกหน้า: เรียก API, เมนู, สถานะผู้ใช้
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const baht = n => '฿' + Number(n).toLocaleString('th-TH');

async function api(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || 'เกิดข้อผิดพลาด'); e.fields = data.errors; throw e; }
  return data;
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ----- Navbar: เมนูแฮมเบอร์เกอร์ + ปุ่มสมาชิก -----
const burger = document.getElementById('hamburger');
const navLinks = document.getElementById('navLinks');
if (burger) {
  burger.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
  });
  navLinks.addEventListener('click', e => {
    if (e.target.tagName === 'A') { navLinks.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
  });
}

let currentUser = null;
async function loadUser() {
  try { currentUser = (await api('/api/me')).user; } catch { currentUser = null; }
  const box = document.getElementById('authLinks');
  if (box) {
    box.innerHTML = currentUser
      ? `<a class="btn btn-ghost btn-sm hide-sm" href="${currentUser.role === 'admin' ? 'admin.html' : 'account.html'}">${currentUser.role === 'admin' ? 'จัดการร้าน' : 'บัญชีของฉัน'}</a>`
      : `<a class="btn btn-ghost btn-sm hide-sm" href="login.html">เข้าสู่ระบบ</a>`;
  }
  return currentUser;
}
async function logout() { await api('/api/logout', 'POST'); location.href = 'index.html'; }
loadUser();

const burger = document.getElementById('burger'), menu = document.getElementById('menu');
const setMenu = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
menu.addEventListener('click', e => { if (e.target.tagName === 'A') setMenu(false); });

document.querySelectorAll('form[data-confirm]').forEach(f =>
  f.addEventListener('submit', e => { if (!confirm(f.dataset.confirm)) e.preventDefault(); }));

// ตรวจเบอร์โทร
document.querySelectorAll('[data-phone]').forEach(i => i.addEventListener('input', () => {
  const ok = /^0\d{8,9}$/.test(i.value.replace(/[\s-]/g, ''));
  const msg = ok || !i.value ? '' : 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก';
  i.setCustomValidity(msg);
  const s = i.parentElement.querySelector('.err'); if (s) s.textContent = msg;
}));

// บังคับกรอกที่อยู่เมื่อให้ไปรับ
const method = document.getElementById('method'), address = document.getElementById('address');
if (method) {
  const sync = () => { address.required = method.value === 'pickup'; address.minLength = address.required ? 10 : 0; };
  method.addEventListener('change', sync); sync();
}
document.querySelectorAll('[data-type]').forEach(a => a.addEventListener('click', () => {
  document.querySelector('[name=waste_type_id]').value = a.dataset.type;
}));

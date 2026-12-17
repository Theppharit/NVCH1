const express = require('express'), session = require('express-session');
const bcrypt = require('bcryptjs'), Database = require('better-sqlite3');
const db = new Database('shop.db');
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, password TEXT, role TEXT DEFAULT 'user');
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, description TEXT, price REAL, image TEXT, waste_g INTEGER);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, email TEXT, phone TEXT, address TEXT,
  product_id INTEGER, product_name TEXT, qty INTEGER, waste_g INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP);`);

// ข้อมูลเริ่มต้น: แอดมิน + สินค้า
if (!db.prepare("SELECT 1 FROM users WHERE role='admin'").get())
  db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')")
    .run('Admin', 'admin@reloop.local', bcrypt.hashSync('admin1234', 10));
if (!db.prepare('SELECT 1 FROM products').get()) {
  const ins = db.prepare('INSERT INTO products(name,description,price,image,waste_g) VALUES(?,?,?,?,?)');
  [['แปรงสีฟันไม้ไผ่ (แพ็ก 4)', 'ด้ามไม้ไผ่ย่อยสลายได้ แทนแปรงพลาสติก', 129, '🪥', 80],
   ['แชมพูแบบก้อน', 'ไม่มีขวดพลาสติก ใช้ได้นาน 60-80 ครั้ง', 189, '🧼', 120],
   ['ถุงผ้าตาข่ายใส่ผักผลไม้', 'ใช้ซ้ำได้ แทนถุงหูหิ้วพลาสติก', 99, '🧺', 150],
   ['หลอดสแตนเลสพร้อมแปรงล้าง', 'ชุด 4 หลอด พกง่าย ล้างสะอาด', 149, '🥤', 60],
   ['ผ้าห่ออาหารขี้ผึ้ง (Beeswax Wrap)', 'แทนฟิล์มห่ออาหาร ใช้ซ้ำได้ 1 ปี', 219, '🍯', 200],
   ['น้ำยาล้างจานรีฟิล 1 ลิตร', 'นำขวดมาเติมเอง ลดขวดพลาสติกใหม่', 79, '🫧', 100]]
    .forEach(p => ins.run(...p));
}

const app = express();
app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET || 'change-me-in-production', saveUninitialized: false, resave: false }));
app.use(express.static('public'));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, PHONE = /^0\d{8,9}$/;
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const needLogin = (q, r, n) => q.session.user ? n() : bad(r, 'กรุณาเข้าสู่ระบบ', 401);
const needAdmin = (q, r, n) => q.session.user?.role === 'admin' ? n() : bad(r, 'เฉพาะแอดมินเท่านั้น', 403);

// ---------- สมาชิก ----------
app.post('/api/register', (q, r) => {
  const { name = '', email = '', password = '' } = q.body;
  if (name.trim().length < 2) return bad(r, 'กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร');
  if (!EMAIL.test(email)) return bad(r, 'รูปแบบอีเมลไม่ถูกต้อง');
  if (password.length < 6) return bad(r, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return bad(r, 'อีเมลนี้ถูกใช้แล้ว');
  const id = db.prepare("INSERT INTO users(name,email,password) VALUES(?,?,?)")
    .run(name.trim(), email, bcrypt.hashSync(password, 10)).lastInsertRowid;
  q.session.user = { id, name: name.trim(), email, role: 'user' };
  r.json(q.session.user);
});
app.post('/api/login', (q, r) => {
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(q.body.email || '');
  if (!u || !bcrypt.compareSync(q.body.password || '', u.password)) return bad(r, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง', 401);
  q.session.user = { id: u.id, name: u.name, email: u.email, role: u.role };
  r.json(q.session.user);
});
app.post('/api/logout', (q, r) => q.session.destroy(() => r.json({ ok: true })));
app.get('/api/me', (q, r) => r.json(q.session.user || null));

// ---------- สินค้า (อ่าน: ทุกคน / เพิ่ม-แก้-ลบ: แอดมิน) ----------
app.get('/api/products', (q, r) => r.json(db.prepare('SELECT * FROM products ORDER BY id').all()));
const prodData = b => {
  const price = Number(b.price), waste = parseInt(b.waste_g) || 0;
  if (!b.name?.trim() || !(price >= 0) || b.price === '') return null;
  return [b.name.trim(), (b.description || '').trim(), price, (b.image || '📦').trim(), waste];
};
app.post('/api/products', needAdmin, (q, r) => {
  const d = prodData(q.body); if (!d) return bad(r, 'กรอกชื่อและราคาให้ถูกต้อง');
  r.json({ id: db.prepare('INSERT INTO products(name,description,price,image,waste_g) VALUES(?,?,?,?,?)').run(...d).lastInsertRowid });
});
app.put('/api/products/:id', needAdmin, (q, r) => {
  const d = prodData(q.body); if (!d) return bad(r, 'กรอกชื่อและราคาให้ถูกต้อง');
  db.prepare('UPDATE products SET name=?,description=?,price=?,image=?,waste_g=? WHERE id=?').run(...d, q.params.id);
  r.json({ ok: true });
});
app.delete('/api/products/:id', needAdmin, (q, r) => {
  db.prepare('DELETE FROM products WHERE id=?').run(q.params.id); r.json({ ok: true });
});

// ---------- คำสั่งซื้อ ----------
app.post('/api/orders', (q, r) => {
  const { name = '', email = '', phone = '', address = '', product_id, qty } = q.body;
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(product_id), n = parseInt(qty);
  if (name.trim().length < 2) return bad(r, 'กรุณากรอกชื่อ-นามสกุล');
  if (!EMAIL.test(email)) return bad(r, 'รูปแบบอีเมลไม่ถูกต้อง');
  if (!PHONE.test(phone)) return bad(r, 'เบอร์โทรต้องเป็นตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0');
  if (!p) return bad(r, 'กรุณาเลือกสินค้า');
  if (!(n >= 1 && n <= 99)) return bad(r, 'จำนวนต้องอยู่ระหว่าง 1-99');
  if (address.trim().length < 10) return bad(r, 'กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน');
  const id = db.prepare(`INSERT INTO orders(user_id,name,email,phone,address,product_id,product_name,qty,waste_g)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(q.session.user?.id || null, name.trim(), email, phone, address.trim(), p.id, p.name, n, p.waste_g).lastInsertRowid;
  r.json({ id, total: p.price * n, waste_g: p.waste_g * n });
});
app.get('/api/orders', needLogin, (q, r) => {
  const u = q.session.user;
  r.json(u.role === 'admin' ? db.prepare('SELECT * FROM orders ORDER BY id DESC').all()
    : db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC').all(u.id));
});
app.delete('/api/orders/:id', needAdmin, (q, r) => {
  db.prepare('DELETE FROM orders WHERE id=?').run(q.params.id); r.json({ ok: true });
});

// ---------- ผู้ใช้ (แอดมิน) + สถิติ ----------
app.get('/api/users', needAdmin, (q, r) => r.json(db.prepare('SELECT id,name,email,role FROM users ORDER BY id').all()));
app.delete('/api/users/:id', needAdmin, (q, r) => {
  if (+q.params.id === q.session.user.id) return bad(r, 'ลบบัญชีตัวเองไม่ได้');
  db.prepare('DELETE FROM users WHERE id=?').run(q.params.id); r.json({ ok: true });
});
app.get('/api/stats', (q, r) => r.json({
  ...db.prepare('SELECT COALESCE(SUM(waste_g*qty),0) AS waste_g, COUNT(*) AS orders FROM orders').get(),
  members: db.prepare('SELECT COUNT(*) c FROM users').get().c }));

app.listen(process.env.PORT || 3000, () => console.log('เปิดที่ http://localhost:3000'));

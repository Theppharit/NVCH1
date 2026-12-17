// เซิร์ฟเวอร์ Express: API สินค้า/ออเดอร์/สมาชิก + ให้บริการไฟล์หน้าเว็บ
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./db');

const app = express();
app.use(express.json());
app.use(session({
  secret: 'refill-midterm-secret', // เปลี่ยนเป็นค่าลับของคุณเมื่อใช้งานจริง
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- ตัวช่วย ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^0\d{8,9}$/;
const STATUSES = ['pending', 'paid', 'shipped', 'done', 'cancelled'];
const str = v => (typeof v === 'string' ? v.trim() : '');

const needLogin = (req, res, next) =>
  req.session.user ? next() : res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อน' });
const needAdmin = (req, res, next) =>
  req.session.user && req.session.user.role === 'admin'
    ? next() : res.status(403).json({ error: 'สำหรับผู้ดูแลระบบเท่านั้น' });

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, points: u.points };
}

function validateProduct(b) {
  const name = str(b.name), description = str(b.description);
  const price = Number(b.price), stock = Number(b.stock), plastic = Number(b.plastic_saved ?? 1);
  const image = str(b.image) || 'img/default.svg';
  if (!name || !description) return { error: 'กรุณากรอกชื่อและคำอธิบายสินค้า' };
  if (!(price >= 0)) return { error: 'ราคาต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป' };
  if (!Number.isInteger(stock) || stock < 0) return { error: 'จำนวนสต็อกต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป' };
  if (!Number.isInteger(plastic) || plastic < 0) return { error: 'จำนวนพลาสติกที่ลดได้ต้องเป็นจำนวนเต็ม' };
  return { value: [name, description, price, image, stock, plastic] };
}

// ---------- สมาชิก ----------
app.post('/api/register', (req, res) => {
  const name = str(req.body.name), email = str(req.body.email).toLowerCase(), password = req.body.password || '';
  if (!name) return res.status(400).json({ error: 'กรุณากรอกชื่อ' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'รูปแบบอีเมลไม่ถูกต้อง' });
  if (password.length < 6) return res.status(400).json({ error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' });
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email))
    return res.status(409).json({ error: 'อีเมลนี้ถูกใช้สมัครแล้ว' });
  const r = db.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)')
    .run(name, email, bcrypt.hashSync(password, 10));
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid);
  req.session.user = publicUser(user);
  res.json({ user: req.session.user });
});

app.post('/api/login', (req, res) => {
  const email = str(req.body.email).toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!user || !bcrypt.compareSync(req.body.password || '', user.password_hash))
    return res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  req.session.user = publicUser(user);
  res.json({ user: req.session.user });
});

app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));

app.get('/api/me', (req, res) => {
  if (!req.session.user) return res.json({ user: null });
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.session.user.id);
  if (!u) return req.session.destroy(() => res.json({ user: null }));
  req.session.user = publicUser(u);
  res.json({ user: req.session.user });
});

app.put('/api/me', needLogin, (req, res) => {
  const name = str(req.body.name);
  if (!name) return res.status(400).json({ error: 'กรุณากรอกชื่อ' });
  db.prepare('UPDATE users SET name=? WHERE id=?').run(name, req.session.user.id);
  req.session.user.name = name;
  res.json({ user: req.session.user });
});

// ---------- สินค้า (อ่านได้ทุกคน / แก้ไขได้เฉพาะแอดมิน) ----------
app.get('/api/products', (req, res) => {
  res.json(db.prepare('SELECT * FROM products ORDER BY id').all());
});

app.post('/api/products', needAdmin, (req, res) => {
  const v = validateProduct(req.body);
  if (v.error) return res.status(400).json({ error: v.error });
  const r = db.prepare('INSERT INTO products (name,description,price,image,stock,plastic_saved) VALUES (?,?,?,?,?,?)').run(...v.value);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(r.lastInsertRowid));
});

app.put('/api/products/:id', needAdmin, (req, res) => {
  const v = validateProduct(req.body);
  if (v.error) return res.status(400).json({ error: v.error });
  const r = db.prepare('UPDATE products SET name=?,description=?,price=?,image=?,stock=?,plastic_saved=? WHERE id=?')
    .run(...v.value, req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'ไม่พบสินค้า' });
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id));
});

app.delete('/api/products/:id', needAdmin, (req, res) => {
  const r = db.prepare('DELETE FROM products WHERE id=?').run(req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'ไม่พบสินค้า' });
  res.json({ ok: true });
});

// ---------- ออเดอร์ ----------
const createOrder = db.transaction((b, userId) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(b.product_id);
  if (!p) throw new Error('ไม่พบสินค้าที่เลือก');
  if (p.stock < b.quantity) throw new Error(`สินค้าเหลือ ${p.stock} ชิ้น ไม่พอตามที่สั่ง`);
  db.prepare('UPDATE products SET stock = stock - ? WHERE id=?').run(b.quantity, p.id);
  const r = db.prepare(`INSERT INTO orders
    (user_id,product_id,product_name,quantity,total,customer_name,email,phone,address)
    VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(userId, p.id, p.name, b.quantity, p.price * b.quantity, b.name, b.email, b.phone, b.address);
  let earned = 0;
  if (userId) { earned = b.quantity * 10; db.prepare('UPDATE users SET points = points + ? WHERE id=?').run(earned, userId); }
  return { id: r.lastInsertRowid, total: p.price * b.quantity, product: p.name, earned };
});

app.post('/api/orders', (req, res) => {
  const b = {
    name: str(req.body.name), email: str(req.body.email), phone: str(req.body.phone).replace(/[-\s]/g, ''),
    address: str(req.body.address), product_id: Number(req.body.product_id), quantity: Number(req.body.quantity)
  };
  const errors = {};
  if (!b.name) errors.name = 'กรุณากรอกชื่อ-นามสกุล';
  if (!EMAIL_RE.test(b.email)) errors.email = 'รูปแบบอีเมลไม่ถูกต้อง';
  if (!PHONE_RE.test(b.phone)) errors.phone = 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9-10 หลัก';
  if (b.address.length < 10) errors.address = 'กรุณากรอกที่อยู่ให้ครบถ้วน (อย่างน้อย 10 ตัวอักษร)';
  if (!Number.isInteger(b.product_id) || b.product_id < 1) errors.product_id = 'กรุณาเลือกสินค้า';
  if (!Number.isInteger(b.quantity) || b.quantity < 1 || b.quantity > 20) errors.quantity = 'จำนวนต้องอยู่ระหว่าง 1-20';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'ข้อมูลไม่ถูกต้อง', errors });
  try {
    res.json(createOrder(b, req.session.user ? req.session.user.id : null));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

const setStatus = db.transaction((id, status) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  if (!o) return null;
  // ยกเลิกออเดอร์: คืนสต็อก (และถ้ากลับมาใช้งานต่อ: ตัดสต็อกอีกครั้ง)
  if (status === 'cancelled' && o.status !== 'cancelled' && o.product_id)
    db.prepare('UPDATE products SET stock = stock + ? WHERE id=?').run(o.quantity, o.product_id);
  if (o.status === 'cancelled' && status !== 'cancelled' && o.product_id) {
    const p = db.prepare('SELECT stock FROM products WHERE id=?').get(o.product_id);
    if (!p || p.stock < o.quantity) throw new Error('สต็อกไม่พอสำหรับเปิดออเดอร์นี้อีกครั้ง');
    db.prepare('UPDATE products SET stock = stock - ? WHERE id=?').run(o.quantity, o.product_id);
  }
  db.prepare('UPDATE orders SET status=? WHERE id=?').run(status, id);
  return db.prepare('SELECT * FROM orders WHERE id=?').get(id);
});

app.get('/api/orders/mine', needLogin, (req, res) => {
  res.json(db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC').all(req.session.user.id));
});

app.post('/api/orders/:id/cancel', needLogin, (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?').get(req.params.id, req.session.user.id);
  if (!o) return res.status(404).json({ error: 'ไม่พบออเดอร์' });
  if (o.status !== 'pending') return res.status(400).json({ error: 'ยกเลิกได้เฉพาะออเดอร์ที่รอชำระเงิน' });
  res.json(setStatus(o.id, 'cancelled'));
});

app.get('/api/admin/orders', needAdmin, (req, res) => {
  res.json(db.prepare('SELECT * FROM orders ORDER BY id DESC').all());
});

app.put('/api/admin/orders/:id', needAdmin, (req, res) => {
  if (!STATUSES.includes(req.body.status)) return res.status(400).json({ error: 'สถานะไม่ถูกต้อง' });
  try {
    const o = setStatus(req.params.id, req.body.status);
    o ? res.json(o) : res.status(404).json({ error: 'ไม่พบออเดอร์' });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

app.delete('/api/admin/orders/:id', needAdmin, (req, res) => {
  const r = db.prepare('DELETE FROM orders WHERE id=?').run(req.params.id);
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'ไม่พบออเดอร์' });
});

// ---------- สมาชิก (แอดมิน) ----------
app.get('/api/admin/users', needAdmin, (req, res) => {
  res.json(db.prepare('SELECT id,name,email,role,points,created_at FROM users ORDER BY id').all());
});

app.put('/api/admin/users/:id', needAdmin, (req, res) => {
  if (!['admin', 'user'].includes(req.body.role)) return res.status(400).json({ error: 'บทบาทไม่ถูกต้อง' });
  if (Number(req.params.id) === req.session.user.id) return res.status(400).json({ error: 'ไม่สามารถเปลี่ยนบทบาทของตัวเองได้' });
  const r = db.prepare('UPDATE users SET role=? WHERE id=?').run(req.body.role, req.params.id);
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'ไม่พบสมาชิก' });
});

app.delete('/api/admin/users/:id', needAdmin, (req, res) => {
  if (Number(req.params.id) === req.session.user.id) return res.status(400).json({ error: 'ไม่สามารถลบบัญชีของตัวเองได้' });
  const r = db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'ไม่พบสมาชิก' });
});

// ---------- สถิติผลกระทบ ----------
app.get('/api/stats', (req, res) => {
  const BASE = 1240; // ตัวเลขตั้งต้นของร้าน (ก่อนเริ่มใช้ระบบ)
  const row = db.prepare(`SELECT COALESCE(SUM(o.quantity * p.plastic_saved),0) s, COUNT(*) n
    FROM orders o JOIN products p ON p.id=o.product_id WHERE o.status != 'cancelled'`).get();
  res.json({ plasticSaved: BASE + row.s, orders: row.n, members: db.prepare('SELECT COUNT(*) c FROM users').get().c });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`เติมใหม่ (ReFill) รันอยู่ที่ http://localhost:${PORT}`));

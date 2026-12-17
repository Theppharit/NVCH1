const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');

const db = new Database(path.join(__dirname, 'refill.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, phone TEXT, password TEXT, role TEXT DEFAULT 'user');
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, description TEXT, price REAL, emoji TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, email TEXT, phone TEXT, item TEXT, status TEXT DEFAULT 'รอดำเนินการ', created TEXT DEFAULT CURRENT_TIMESTAMP);
`);
if (!db.prepare('SELECT 1 FROM users WHERE role=?').get('admin'))
  db.prepare('INSERT INTO users(name,email,phone,password,role) VALUES(?,?,?,?,?)')
    .run('ผู้ดูแลระบบ', 'admin@refill.com', '0800000000', bcrypt.hashSync('admin1234', 10), 'admin');
if (!db.prepare('SELECT 1 FROM products').get()) {
  const ins = db.prepare('INSERT INTO products(name,description,price,emoji) VALUES(?,?,?,?)');
  ins.run('น้ำยาซักผ้า กลิ่นมะนาว', 'สูตรย่อยสลายง่าย อ่อนโยนต่อผิว', 12, '🧺');
  ins.run('น้ำยาล้างจาน', 'ล้างมันได้สะอาด ไม่ทิ้งสารตกค้าง', 10, '🍽️');
  ins.run('แชมพูสมุนไพร', 'ใช้อัญชันและมะกรูด ไม่มีซิลิโคน', 18, '🧴');
}

const app = express();
app.use(express.json());
const sessions = new Map();
const cookie = r => (r.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('sid='))?.slice(4);
app.use((req, _res, next) => { const s = sessions.get(cookie(req)); req.user = s ? db.prepare('SELECT id,name,email,phone,role FROM users WHERE id=?').get(s) : null; next(); });
const need = role => (req, res, next) => !req.user ? res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' }) : (role && req.user.role !== role) ? res.status(403).json({ error: 'เฉพาะแอดมินเท่านั้น' }) : next();

// ---- สมาชิก ----
app.post('/api/register', (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '') || !/^0\d{9}$/.test(phone || '') || (password || '').length < 6)
    return res.status(400).json({ error: 'ข้อมูลไม่ถูกต้อง (รหัสผ่านอย่างน้อย 6 ตัว)' });
  try { db.prepare('INSERT INTO users(name,email,phone,password) VALUES(?,?,?,?)').run(name, email, phone, bcrypt.hashSync(password, 10)); res.json({ ok: true }); }
  catch { res.status(409).json({ error: 'อีเมลนี้ถูกใช้แล้ว' }); }
});
app.post('/api/login', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(req.body.email || '');
  if (!u || !bcrypt.compareSync(req.body.password || '', u.password)) return res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  const sid = crypto.randomBytes(24).toString('hex'); sessions.set(sid, u.id);
  res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; Path=/; SameSite=Lax`);
  res.json({ id: u.id, name: u.name, role: u.role });
});
app.post('/api/logout', (req, res) => { sessions.delete(cookie(req)); res.setHeader('Set-Cookie', 'sid=; Max-Age=0; Path=/'); res.json({ ok: true }); });
app.get('/api/me', (req, res) => res.json(req.user));

// ---- สินค้า (อ่านได้ทุกคน, แอดมินเพิ่ม/แก้/ลบ) ----
app.get('/api/products', (_q, res) => res.json(db.prepare('SELECT * FROM products ORDER BY id').all()));
const pv = b => b.name && b.price >= 0 && b.price !== '' ;
app.post('/api/products', need('admin'), (req, res) => { const b = req.body; if (!pv(b)) return res.status(400).json({ error: 'ข้อมูลไม่ครบ' });
  db.prepare('INSERT INTO products(name,description,price,emoji) VALUES(?,?,?,?)').run(b.name, b.description || '', +b.price, b.emoji || '🌿'); res.json({ ok: true }); });
app.put('/api/products/:id', need('admin'), (req, res) => { const b = req.body; if (!pv(b)) return res.status(400).json({ error: 'ข้อมูลไม่ครบ' });
  db.prepare('UPDATE products SET name=?,description=?,price=?,emoji=? WHERE id=?').run(b.name, b.description || '', +b.price, b.emoji || '🌿', req.params.id); res.json({ ok: true }); });
app.delete('/api/products/:id', need('admin'), (req, res) => { db.prepare('DELETE FROM products WHERE id=?').run(req.params.id); res.json({ ok: true }); });

// ---- การจอง (ทุกคนจองได้, ผู้ใช้เห็น/จัดการของตัวเอง, แอดมินจัดการทั้งหมด) ----
app.post('/api/orders', (req, res) => {
  const { name, email, phone, item } = req.body;
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '') || !/^0\d{9}$/.test(phone || '') || !item) return res.status(400).json({ error: 'ข้อมูลไม่ถูกต้อง' });
  db.prepare('INSERT INTO orders(user_id,name,email,phone,item) VALUES(?,?,?,?,?)').run(req.user?.id || null, name, email, phone, item); res.json({ ok: true });
});
app.get('/api/orders', need(), (req, res) => res.json(req.user.role === 'admin'
  ? db.prepare('SELECT * FROM orders ORDER BY id DESC').all()
  : db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC').all(req.user.id)));
const own = (req, res, next) => { const o = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'ไม่พบรายการ' }); if (req.user.role !== 'admin' && o.user_id !== req.user.id) return res.status(403).json({ error: 'ไม่มีสิทธิ์' }); next(); };
app.put('/api/orders/:id', need(), own, (req, res) => { const b = req.body;
  if (req.user.role === 'admin') db.prepare('UPDATE orders SET item=?,status=? WHERE id=?').run(b.item, b.status, req.params.id);
  else db.prepare('UPDATE orders SET item=? WHERE id=?').run(b.item, req.params.id); res.json({ ok: true }); });
app.delete('/api/orders/:id', need(), own, (req, res) => { db.prepare('DELETE FROM orders WHERE id=?').run(req.params.id); res.json({ ok: true }); });

// ---- จัดการสมาชิก (แอดมิน) ----
app.get('/api/users', need('admin'), (_q, res) => res.json(db.prepare('SELECT id,name,email,phone,role FROM users ORDER BY id').all()));
app.put('/api/users/:id', need('admin'), (req, res) => { db.prepare('UPDATE users SET name=?,phone=?,role=? WHERE id=?').run(req.body.name, req.body.phone, req.body.role === 'admin' ? 'admin' : 'user', req.params.id); res.json({ ok: true }); });
app.delete('/api/users/:id', need('admin'), (req, res) => { if (+req.params.id === req.user.id) return res.status(400).json({ error: 'ลบบัญชีตัวเองไม่ได้' });
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id); res.json({ ok: true }); });

app.use(express.static(path.join(__dirname, 'public')));
app.listen(3000, () => console.log('เปิดเว็บที่ http://localhost:3000'));

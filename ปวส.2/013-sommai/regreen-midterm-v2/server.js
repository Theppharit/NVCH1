const express = require('express');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const app = express();
const db = new DatabaseSync('regreen.db');
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, pass TEXT, role TEXT DEFAULT 'user');
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, description TEXT, price REAL, img TEXT, saved TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER, product_id INTEGER, qty INTEGER, name TEXT, email TEXT, phone TEXT, address TEXT);
`);
const run = (s, ...a) => db.prepare(s).run(...a);
const get = (s, ...a) => db.prepare(s).get(...a);
const all = (s, ...a) => db.prepare(s).all(...a);
const hash = (p, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(p, salt, 32).toString('hex');
const isEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

if (!get('SELECT 1 FROM users')) run("INSERT INTO users(name,email,pass,role) VALUES('Admin','admin@regreen.test',?,'admin')", hash('admin1234'));
if (!get('SELECT 1 FROM products')) [
  ['หลอดสแตนเลส', 'ใช้ซ้ำได้ พร้อมแปรงล้าง', 59, '🥤', 'ลดหลอดพลาสติกได้ประมาณ 300 หลอด/ปี'],
  ['ถุงผ้าฝ้าย', 'แข็งแรง พับเก็บง่าย', 129, '👜', 'ใช้แทนถุงพลาสติกได้หลายร้อยใบ'],
  ['สบู่ก้อนรีฟิล', 'ไม่มีบรรจุภัณฑ์พลาสติก', 89, '🧼', 'ลดขวดพลาสติก 1-2 ขวด/ก้อน']
].forEach(p => run('INSERT INTO products(name,description,price,img,saved) VALUES(?,?,?,?,?)', ...p));

const sessions = new Map();
app.use(express.json());
app.use(express.static('public'));
app.use((req, res, next) => {
  req.token = (req.headers.cookie || '').match(/sid=(\w+)/)?.[1];
  const id = sessions.get(req.token);
  req.user = id && get('SELECT id,name,email,role FROM users WHERE id=?', id);
  next();
});
const auth = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อน' });
const admin = (req, res, next) => req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'เฉพาะแอดมิน' });
const bad = (res, error) => res.status(400).json({ error });
const login = (res, id) => {
  const t = crypto.randomBytes(24).toString('hex');
  sessions.set(t, id);
  res.setHeader('Set-Cookie', `sid=${t}; HttpOnly; SameSite=Strict; Path=/`);
  res.json({ ok: true });
};

app.post('/api/register', (req, res) => {
  const { name = '', email = '', password = '' } = req.body;
  if (!name.trim() || !isEmail(email) || password.length < 8) return bad(res, 'กรอกชื่อ อีเมลให้ถูกต้อง และรหัสผ่าน 8 ตัวขึ้นไป');
  if (get('SELECT 1 FROM users WHERE email=?', email)) return bad(res, 'อีเมลนี้ถูกใช้แล้ว');
  login(res, Number(run('INSERT INTO users(name,email,pass) VALUES(?,?,?)', name.trim(), email, hash(password)).lastInsertRowid));
});
app.post('/api/login', (req, res) => {
  const { email = '', password = '' } = req.body;
  const u = get('SELECT * FROM users WHERE email=?', email);
  if (!u || hash(password, u.pass.split(':')[0]) !== u.pass) return bad(res, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
  login(res, u.id);
});
app.post('/api/logout', (req, res) => { sessions.delete(req.token); res.json({ ok: true }); });
app.get('/api/me', (req, res) => res.json(req.user || null));

app.get('/api/products', (req, res) => res.json(all('SELECT * FROM products')));
function product(req, res) {
  const { name = '', description = '', price, img = '🌱', saved = '' } = req.body;
  if (!name.trim() || !(Number(price) > 0)) return bad(res, 'ต้องมีชื่อ และราคามากกว่า 0');
  const v = [name.trim(), description, Number(price), img, saved];
  if (req.params.id) run('UPDATE products SET name=?,description=?,price=?,img=?,saved=? WHERE id=?', ...v, req.params.id);
  else run('INSERT INTO products(name,description,price,img,saved) VALUES(?,?,?,?,?)', ...v);
  res.json({ ok: true });
}
app.post('/api/products', admin, product);
app.put('/api/products/:id', admin, product);
app.delete('/api/products/:id', admin, (req, res) => { run('DELETE FROM products WHERE id=?', req.params.id); res.json({ ok: true }); });

app.get('/api/orders', auth, (req, res) => {
  const q = "SELECT o.*, COALESCE(p.name,'(สินค้าถูกลบ)') product FROM orders o LEFT JOIN products p ON p.id=o.product_id";
  res.json(req.user.role === 'admin' ? all(q) : all(q + ' WHERE o.user_id=?', req.user.id));
});
function order(req, res) {
  const { product_id, qty, name = '', email = '', phone = '', address = '' } = req.body;
  if (!get('SELECT 1 FROM products WHERE id=?', Number(product_id))) return bad(res, 'กรุณาเลือกสินค้า');
  if (!Number.isInteger(Number(qty)) || qty < 1 || qty > 100) return bad(res, 'จำนวนต้องเป็น 1-100');
  if (!name.trim() || !address.trim()) return bad(res, 'กรอกชื่อและที่อยู่');
  if (!isEmail(email)) return bad(res, 'อีเมลไม่ถูกต้อง');
  if (!/^0\d{8,9}$/.test(phone)) return bad(res, 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9-10 หลัก');
  const v = [Number(product_id), Number(qty), name, email, phone, address];
  if (!req.params.id) run('INSERT INTO orders(product_id,qty,name,email,phone,address,user_id) VALUES(?,?,?,?,?,?,?)', ...v, req.user.id);
  else if (!run('UPDATE orders SET product_id=?,qty=?,name=?,email=?,phone=?,address=? WHERE id=? AND (user_id=? OR ?)', ...v, req.params.id, req.user.id, +(req.user.role === 'admin')).changes) return bad(res, 'ไม่พบคำสั่งซื้อ');
  res.json({ ok: true });
}
app.post('/api/orders', auth, order);
app.put('/api/orders/:id', auth, order);
app.delete('/api/orders/:id', auth, (req, res) => {
  run('DELETE FROM orders WHERE id=? AND (user_id=? OR ?)', req.params.id, req.user.id, +(req.user.role === 'admin'));
  res.json({ ok: true });
});
app.listen(3000, () => console.log('http://localhost:3000'));

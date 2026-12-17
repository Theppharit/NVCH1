const express = require('express'), session = require('express-session');
const bcrypt = require('bcryptjs'), Database = require('better-sqlite3');
const db = new Database('cyclecash.db');
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, password TEXT, role TEXT DEFAULT 'user', points INTEGER DEFAULT 0);
-- items: kind='type' = ขยะที่รับ (value = แต้มต่อ กก., impact = กรัม CO2 ที่ลดได้ต่อ กก.) / kind='reward' = ของรางวัล (value = แต้มที่ใช้แลก)
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY, kind TEXT, name TEXT, description TEXT, value INTEGER, image TEXT, impact INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS pickups(id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, email TEXT, phone TEXT, address TEXT, type_id INTEGER, type_name TEXT,
  kg REAL, points INTEGER DEFAULT 0, co2_g INTEGER DEFAULT 0, status TEXT DEFAULT 'pending', created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS redemptions(id INTEGER PRIMARY KEY, user_id INTEGER, item_name TEXT, cost INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP);`);

if (!db.prepare("SELECT 1 FROM users WHERE role='admin'").get())
  db.prepare("INSERT INTO users(name,email,password,role) VALUES('Admin','admin@cyclecash.local',?,'admin')").run(bcrypt.hashSync('admin1234', 10));
if (!db.prepare('SELECT 1 FROM items').get()) {
  const ins = db.prepare('INSERT INTO items(kind,name,description,value,image,impact) VALUES(?,?,?,?,?,?)');
  [['type', 'ขวดพลาสติก PET', 'ล้างให้สะอาด แกะฝาและฉลากออก', 8, '🧴', 1500],
   ['type', 'กระดาษและกล่องลัง', 'พับให้แบน ห้ามเปียกหรือเปื้อนอาหาร', 3, '📦', 900],
   ['type', 'กระป๋องอะลูมิเนียม', 'บีบให้แบนเพื่อประหยัดพื้นที่', 25, '🥫', 9000],
   ['type', 'ขวดแก้ว', 'แยกสี ไม่รับแก้วแตก', 4, '🍾', 300],
   ['reward', 'ถุงผ้ารักษ์โลก', 'ถุงผ้าคอตตอนพิมพ์ลาย CycleCash', 150, '👜', 0],
   ['reward', 'กระบอกน้ำสแตนเลส', 'เก็บความเย็นได้ 12 ชั่วโมง', 600, '🥤', 0],
   ['reward', 'ต้นไม้ 1 ต้น (ปลูกแทนคุณ)', 'ร่วมปลูกป่าชุมชนใน จ.ศรีสะเกษ', 200, '🌱', 0]].forEach(r => ins.run(...r));
}

const app = express();
app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET || 'change-me-in-production', saveUninitialized: false, resave: false }));
app.use(express.static('public'));
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, PHONE = /^0\d{8,9}$/;
const bad = (r, m, c = 400) => r.status(c).json({ error: m });
const needLogin = (q, r, n) => q.session.user ? n() : bad(r, 'กรุณาเข้าสู่ระบบ', 401);
const needAdmin = (q, r, n) => q.session.user?.role === 'admin' ? n() : bad(r, 'เฉพาะแอดมินเท่านั้น', 403);
const fresh = id => { const u = db.prepare('SELECT id,name,email,role,points FROM users WHERE id=?').get(id); return u; };

// ---------- สมาชิก ----------
app.post('/api/register', (q, r) => {
  const { name = '', email = '', password = '' } = q.body;
  if (name.trim().length < 2) return bad(r, 'กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร');
  if (!EMAIL.test(email)) return bad(r, 'รูปแบบอีเมลไม่ถูกต้อง');
  if (password.length < 6) return bad(r, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return bad(r, 'อีเมลนี้ถูกใช้แล้ว');
  const id = db.prepare('INSERT INTO users(name,email,password) VALUES(?,?,?)').run(name.trim(), email, bcrypt.hashSync(password, 10)).lastInsertRowid;
  q.session.uid = id; q.session.user = { id, role: 'user' }; r.json(fresh(id));
});
app.post('/api/login', (q, r) => {
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(q.body.email || '');
  if (!u || !bcrypt.compareSync(q.body.password || '', u.password)) return bad(r, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง', 401);
  q.session.user = { id: u.id, role: u.role }; r.json(fresh(u.id));
});
app.post('/api/logout', (q, r) => q.session.destroy(() => r.json({ ok: true })));
app.get('/api/me', (q, r) => r.json(q.session.user ? fresh(q.session.user.id) || null : null));

// ---------- รายการ (ขยะที่รับ / ของรางวัล) ----------
app.get('/api/items', (q, r) => r.json(db.prepare('SELECT * FROM items ORDER BY kind DESC, id').all()));
const itemData = b => {
  const v = Number(b.value);
  if (!['type', 'reward'].includes(b.kind) || !b.name?.trim() || b.value === '' || !(v >= 0)) return null;
  return [b.kind, b.name.trim(), (b.description || '').trim(), Math.round(v), (b.image || '📦').trim(), parseInt(b.impact) || 0];
};
app.post('/api/items', needAdmin, (q, r) => {
  const d = itemData(q.body); if (!d) return bad(r, 'กรอกประเภท ชื่อ และแต้มให้ถูกต้อง');
  r.json({ id: db.prepare('INSERT INTO items(kind,name,description,value,image,impact) VALUES(?,?,?,?,?,?)').run(...d).lastInsertRowid });
});
app.put('/api/items/:id', needAdmin, (q, r) => {
  const d = itemData(q.body); if (!d) return bad(r, 'กรอกประเภท ชื่อ และแต้มให้ถูกต้อง');
  db.prepare('UPDATE items SET kind=?,name=?,description=?,value=?,image=?,impact=? WHERE id=?').run(...d, q.params.id); r.json({ ok: true });
});
app.delete('/api/items/:id', needAdmin, (q, r) => { db.prepare('DELETE FROM items WHERE id=?').run(q.params.id); r.json({ ok: true }); });

// ---------- นัดรับขยะ ----------
app.post('/api/pickups', (q, r) => {
  const { name = '', email = '', phone = '', address = '', type_id, kg } = q.body;
  const t = db.prepare("SELECT * FROM items WHERE id=? AND kind='type'").get(type_id), w = Number(kg);
  if (name.trim().length < 2) return bad(r, 'กรุณากรอกชื่อ-นามสกุล');
  if (!EMAIL.test(email)) return bad(r, 'รูปแบบอีเมลไม่ถูกต้อง');
  if (!PHONE.test(phone)) return bad(r, 'เบอร์โทรต้องเป็นตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0');
  if (!t) return bad(r, 'กรุณาเลือกประเภทขยะ');
  if (!(w >= 1 && w <= 500)) return bad(r, 'น้ำหนักโดยประมาณต้องอยู่ระหว่าง 1-500 กก.');
  if (address.trim().length < 10) return bad(r, 'กรุณากรอกที่อยู่ให้ครบถ้วน');
  const id = db.prepare('INSERT INTO pickups(user_id,name,email,phone,address,type_id,type_name,kg) VALUES(?,?,?,?,?,?,?,?)')
    .run(q.session.user?.id || null, name.trim(), email, phone, address.trim(), t.id, t.name, w).lastInsertRowid;
  r.json({ id, est_points: Math.round(w * t.value) });
});
app.get('/api/pickups', needLogin, (q, r) => {
  const u = q.session.user;
  r.json(u.role === 'admin' ? db.prepare('SELECT * FROM pickups ORDER BY id DESC').all()
    : db.prepare('SELECT * FROM pickups WHERE user_id=? ORDER BY id DESC').all(u.id));
});
// แอดมินชั่งน้ำหนักจริง -> เติมแต้มให้สมาชิก
app.put('/api/pickups/:id/approve', needAdmin, (q, r) => {
  const p = db.prepare('SELECT * FROM pickups WHERE id=?').get(q.params.id), kg = Number(q.body.kg);
  if (!p || p.status === 'done') return bad(r, 'ไม่พบรายการ หรืออนุมัติไปแล้ว');
  if (!(kg > 0)) return bad(r, 'กรอกน้ำหนักจริงเป็นตัวเลขมากกว่า 0');
  const t = db.prepare('SELECT * FROM items WHERE id=?').get(p.type_id) || { value: 0, impact: 0 };
  const pts = Math.round(kg * t.value);
  db.prepare("UPDATE pickups SET kg=?,points=?,co2_g=?,status='done' WHERE id=?").run(kg, pts, Math.round(kg * t.impact), p.id);
  if (p.user_id) db.prepare('UPDATE users SET points=points+? WHERE id=?').run(pts, p.user_id);
  r.json({ points: pts });
});
app.delete('/api/pickups/:id', needAdmin, (q, r) => { db.prepare('DELETE FROM pickups WHERE id=?').run(q.params.id); r.json({ ok: true }); });

// ---------- แลกของรางวัล ----------
app.post('/api/redeem', needLogin, (q, r) => {
  const it = db.prepare("SELECT * FROM items WHERE id=? AND kind='reward'").get(q.body.item_id), u = fresh(q.session.user.id);
  if (!it) return bad(r, 'ไม่พบของรางวัล');
  if (u.points < it.value) return bad(r, `แต้มไม่พอ (มี ${u.points} ต้องใช้ ${it.value})`);
  db.prepare('UPDATE users SET points=points-? WHERE id=?').run(it.value, u.id);
  db.prepare('INSERT INTO redemptions(user_id,item_name,cost) VALUES(?,?,?)').run(u.id, it.name, it.value);
  r.json({ points: u.points - it.value, item: it.name });
});

// ---------- ผู้ใช้ (แอดมิน) + สถิติ ----------
app.get('/api/users', needAdmin, (q, r) => r.json(db.prepare('SELECT id,name,email,role,points FROM users ORDER BY id').all()));
app.delete('/api/users/:id', needAdmin, (q, r) => {
  if (+q.params.id === q.session.user.id) return bad(r, 'ลบบัญชีตัวเองไม่ได้');
  db.prepare('DELETE FROM users WHERE id=?').run(q.params.id); r.json({ ok: true });
});
app.get('/api/stats', (q, r) => r.json({
  ...db.prepare("SELECT COALESCE(SUM(kg),0) AS kg, COALESCE(SUM(co2_g),0) AS co2_g, COUNT(*) AS pickups FROM pickups WHERE status='done'").get(),
  members: db.prepare('SELECT COUNT(*) c FROM users').get().c }));

app.listen(process.env.PORT || 3000, () => console.log('เปิดที่ http://localhost:3000'));

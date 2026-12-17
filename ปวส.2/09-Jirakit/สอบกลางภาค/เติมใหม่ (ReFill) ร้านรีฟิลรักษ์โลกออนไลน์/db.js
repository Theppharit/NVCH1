// ฐานข้อมูล SQLite: สร้างตารางและข้อมูลตั้งต้นอัตโนมัติเมื่อรันครั้งแรก
const { DatabaseSync } = require('node:sqlite'); // SQLite ที่มากับ Node.js ไม่ต้องติดตั้งเพิ่ม
const bcrypt = require('bcryptjs');
const path = require('path');

const raw = new DatabaseSync(path.join(__dirname, 'refill.db'));
raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

// ตัวห่อให้ใช้งานแบบเดียวกับ better-sqlite3 (prepare / exec / transaction)
const db = {
  prepare: sql => raw.prepare(sql),
  exec: sql => raw.exec(sql),
  transaction: fn => (...args) => {
    raw.exec('BEGIN');
    try { const r = fn(...args); raw.exec('COMMIT'); return r; }
    catch (e) { raw.exec('ROLLBACK'); throw e; }
  }
};

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin','user')),
  points INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  image TEXT NOT NULL DEFAULT 'img/default.svg',
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  plastic_saved INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  total REAL NOT NULL,
  customer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid','shipped','done','cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
`);

if (db.prepare('SELECT COUNT(*) c FROM users').get().c === 0) {
  const ins = db.prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)');
  ins.run('ผู้ดูแลระบบ', 'admin@refill.test', bcrypt.hashSync('admin1234', 10), 'admin');
  ins.run('สมาชิกตัวอย่าง', 'demo@refill.test', bcrypt.hashSync('demo1234', 10), 'user');
}

if (db.prepare('SELECT COUNT(*) c FROM products').get().c === 0) {
  const ins = db.prepare('INSERT INTO products (name,description,price,image,stock,plastic_saved) VALUES (?,?,?,?,?,?)');
  [
    ['แชมพูสมุนไพรรีฟิล 500 มล.', 'แชมพูอัญชันและมะกรูด เติมใส่ขวดของคุณเอง ใช้แทนขวดพลาสติกใหม่', 120, 'img/shampoo.svg', 40, 1],
    ['น้ำยาล้างจานเปลือกส้ม 1 ลิตร', 'สูตรอ่อนโยนจากเปลือกส้ม ย่อยสลายได้ทางชีวภาพ ฟองเยอะ ล้างออกง่าย', 95, 'img/dish.svg', 35, 1],
    ['สบู่ก้อนน้ำมันมะพร้าว', 'สบู่ก้อนไม่มีบรรจุภัณฑ์พลาสติก ห่อด้วยกระดาษรีไซเคิล', 65, 'img/soap.svg', 60, 2],
    ['ยาสีฟันเม็ด (กระปุกแก้ว 60 เม็ด)', 'ยาสีฟันแบบเม็ด ไม่มีหลอดพลาสติก ใช้ได้ประมาณ 1 เดือน', 150, 'img/tablet.svg', 25, 2],
    ['น้ำยาปรับผ้านุ่มกลิ่นลาเวนเดอร์ 1 ลิตร', 'ผ้านุ่มสูตรธรรมชาติ กลิ่นลาเวนเดอร์ เติมได้ไม่จำกัดรอบ', 110, 'img/softener.svg', 30, 1],
    ['ชุดเริ่มต้น ReFill Starter Kit', 'ขวดแก้ว 3 ใบ + ฉลากสมาชิก + คูปองรีฟิลครั้งแรก เหมาะกับคนเริ่มต้น', 390, 'img/kit.svg', 15, 3]
  ].forEach(p => ins.run(...p));
}

module.exports = db;

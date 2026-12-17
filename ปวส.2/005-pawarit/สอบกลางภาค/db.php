<?php
// เชื่อมต่อฐานข้อมูล SQLite (สร้างไฟล์ greenloop.db ให้อัตโนมัติ ไม่ต้องตั้งค่าอะไร)
session_start();
$db = new PDO('sqlite:' . __DIR__ . '/greenloop.db');
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$db->exec("CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, pass TEXT, role TEXT DEFAULT 'user');
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, detail TEXT, price REAL, icon TEXT, waste_kg REAL);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, name TEXT, email TEXT, phone TEXT, product_id INTEGER, note TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);");
if (!$db->query('SELECT COUNT(*) c FROM users')->fetch()['c']) {
  $db->prepare('INSERT INTO users(name,email,pass,role) VALUES(?,?,?,?)')
     ->execute(['ผู้ดูแลระบบ', 'admin@greenloop.test', password_hash('admin1234', PASSWORD_DEFAULT), 'admin']);
  $ins = $db->prepare('INSERT INTO products(name,detail,price,icon,waste_kg) VALUES(?,?,?,?,?)');
  $ins->execute(['แปรงสีฟันไม้ไผ่ (แพ็ก 4)', 'ด้ามไม้ไผ่ย่อยสลายได้ แทนแปรงพลาสติก', 129, '🪥', 0.08]);
  $ins->execute(['ถุงผ้ากรองน้ำหมัก/ถุงผักผลไม้', 'ใช้ซ้ำได้ ซักได้ แทนถุงพลาสติกใส่ผัก', 89, '🛍️', 1.5]);
  $ins->execute(['แท่งสบู่สระผมไร้ขวด', 'สบู่ธรรมชาติ ไม่มีบรรจุภัณฑ์พลาสติก', 159, '🧼', 0.25]);
}
function h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function need_admin() { if (($_SESSION['u']['role'] ?? '') !== 'admin') { header('Location: auth.php'); exit; } }

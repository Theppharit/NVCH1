<?php
// เชื่อมต่อฐานข้อมูล: MySQL ถ้าตั้งใน config.php ไม่งั้นใช้ SQLite (สร้างไฟล์ greenloop.db ให้เอง)
session_start();
require __DIR__ . '/config.php';
if ($cfg['mysql']) {
  $m = $cfg['mysql'];
  $db = new PDO("mysql:host={$m['host']};dbname={$m['name']};charset=utf8mb4", $m['user'], $m['pass']);
  $pk = 'INT AUTO_INCREMENT PRIMARY KEY';
} else {
  $db = new PDO('sqlite:' . __DIR__ . '/greenloop.db');
  $pk = 'INTEGER PRIMARY KEY';
}
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
foreach ([
  "CREATE TABLE IF NOT EXISTS users(id $pk, name VARCHAR(100), email VARCHAR(150) UNIQUE, pass VARCHAR(255), role VARCHAR(10) DEFAULT 'user', verified INT DEFAULT 1, token VARCHAR(64))",
  "CREATE TABLE IF NOT EXISTS products(id $pk, name VARCHAR(150), detail VARCHAR(255), price DOUBLE, icon VARCHAR(20), waste_kg DOUBLE)",
  "CREATE TABLE IF NOT EXISTS orders(id $pk, name VARCHAR(100), email VARCHAR(150), phone VARCHAR(20), product_id INT, note TEXT, created DATETIME DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS mail_log(id $pk, to_email VARCHAR(150), subject VARCHAR(200), body TEXT, created DATETIME DEFAULT CURRENT_TIMESTAMP)",
] as $sql) $db->exec($sql);
// อัปเกรดฐานข้อมูลเดิมที่ยังไม่มีคอลัมน์ยืนยันอีเมล (ถ้ามีอยู่แล้วจะ error เงียบ ๆ)
foreach (['ALTER TABLE users ADD COLUMN verified INT DEFAULT 1', 'ALTER TABLE users ADD COLUMN token VARCHAR(64)'] as $sql) { try { $db->exec($sql); } catch (PDOException $e) {} }
if (!$db->query('SELECT COUNT(*) c FROM users')->fetch()['c']) {
  $db->prepare('INSERT INTO users(name,email,pass,role) VALUES(?,?,?,?)')
     ->execute(['ผู้ดูแลระบบ', 'admin@greenloop.test', password_hash($cfg['admin_pass'], PASSWORD_DEFAULT), 'admin']);
  $ins = $db->prepare('INSERT INTO products(name,detail,price,icon,waste_kg) VALUES(?,?,?,?,?)');
  $ins->execute(['แปรงสีฟันไม้ไผ่ (แพ็ก 4)', 'ด้ามไม้ไผ่ย่อยสลายได้ แทนแปรงพลาสติก', 129, '🪥', 0.08]);
  $ins->execute(['ถุงผ้ากรองน้ำหมัก/ถุงผักผลไม้', 'ใช้ซ้ำได้ ซักได้ แทนถุงพลาสติกใส่ผัก', 89, '🛍️', 1.5]);
  $ins->execute(['แท่งสบู่สระผมไร้ขวด', 'สบู่ธรรมชาติ ไม่มีบรรจุภัณฑ์พลาสติก', 159, '🧼', 0.25]);
}
function h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function need_admin() { if (($_SESSION['u']['role'] ?? '') !== 'admin') { header('Location: auth.php'); exit; } }

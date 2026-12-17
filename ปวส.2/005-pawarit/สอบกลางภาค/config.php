<?php
// ตั้งค่าเว็บไซต์ (ไฟล์นี้ไม่มีรหัสลับ จึงอัปโหลดขึ้น GitHub ได้)
$cfg = [
  'mysql' => null,       // null = ใช้ SQLite ในเครื่อง
  'admin_pass' => 'admin1234',
  'base_url' => '',      // ใช้สร้างลิงก์ยืนยันอีเมล ว่าง = ตรวจจับจากที่อยู่เว็บอัตโนมัติ
  'smtp' => null,        // null = โหมดทดสอบ (เก็บอีเมลไว้ดูที่ outbox.php)
  'notify' => '',        // อีเมลที่รับแจ้งเตือนออเดอร์ใหม่ (ว่าง = ใช้อีเมลเดียวกับ smtp)
  'debug_mail' => false,
  'fb' => 'https://www.facebook.com/FIELDnna/', 'ig' => 'https://www.instagram.com/hiwmamakub/', 'line' => '', 'email' => 'studyno1mahathep@gmail.com', 'phone' => '0965382195',
];
// รหัสลับ (รหัสแอป Gmail) ให้ใส่ในไฟล์ config.local.php ที่วางไว้ "นอกโฟลเดอร์นี้" (โฟลเดอร์ด้านบน)
// เพื่อไม่ให้ถูกอัปโหลดขึ้น GitHub ไปด้วย
if (is_file(__DIR__ . '/../config.local.php')) require __DIR__ . '/../config.local.php';

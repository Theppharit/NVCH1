<?php
require 'db.php';
if (!empty($cfg['smtp'])) { http_response_code(404); exit('ปิดใช้งาน: ระบบกำลังส่งอีเมลจริง'); }
$ms = $db->query('SELECT * FROM mail_log ORDER BY id DESC LIMIT 50')->fetchAll();
?><!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>กล่องจดหมายจำลอง | GreenLoop</title><link rel="stylesheet" href="style.css"></head><body>
<main class="wrap" style="padding:32px 20px"><p><a href="index.php">← กลับหน้าเว็บ</a></p>
<h1>กล่องจดหมายจำลอง (โหมดทดสอบ)</h1>
<p>ยังไม่ได้ตั้งค่า SMTP ระบบจึงเก็บอีเมลที่ "จะส่ง" ไว้ที่นี่แทน ทั้งอีเมลยืนยันสมาชิกและอีเมลตอบกลับคำสั่งซื้อ กดลิงก์ในอีเมลเพื่อทดสอบได้เลย</p>
<?php if (!$ms) echo '<p class="msg">ยังไม่มีอีเมล ลองสมัครสมาชิกหรือสั่งซื้อสินค้าก่อน</p>'; foreach ($ms as $m): ?>
<article class="card" style="margin:0 0 16px"><small>ถึง: <?= h($m['to_email']) ?> · <?= h($m['created']) ?></small>
<h3><?= h($m['subject']) ?></h3><div><?= $m['body'] ?></div></article>
<?php endforeach; ?></main></body></html>

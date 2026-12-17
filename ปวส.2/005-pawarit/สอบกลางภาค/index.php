<?php
require 'db.php'; require 'mail.php';
$err = []; $ok = $_SESSION['ok'] ?? null; unset($_SESSION['ok']);
$u = $_SESSION['u'] ?? null;
$f = ['name' => $u['name'] ?? '', 'email' => $u['email'] ?? '', 'phone' => '', 'product' => '', 'note' => ''];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  foreach ($f as $k => $_) $f[$k] = trim($_POST[$k] ?? '');
  if ($f['name'] === '') $err[] = 'กรุณากรอกชื่อ-นามสกุล';
  if (!filter_var($f['email'], FILTER_VALIDATE_EMAIL)) $err[] = 'อีเมลไม่ถูกต้อง (ตัวอย่าง name@mail.com)';
  if (!preg_match('/^0\d{8,9}$/', $f['phone'])) $err[] = 'เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0';
  $st = $db->prepare('SELECT * FROM products WHERE id=?'); $st->execute([$f['product']]); $prod = $st->fetch();
  if (!$prod) $err[] = 'กรุณาเลือกสินค้า';
  if (!$err) {
    $db->prepare('INSERT INTO orders(name,email,phone,product_id,note) VALUES(?,?,?,?,?)')
       ->execute([$f['name'], $f['email'], $f['phone'], $f['product'], $f['note']]);
    $sum = '<p>สินค้า: ' . h($prod['name']) . ' (฿' . number_format($prod['price']) . ')<br>ชื่อ: ' . h($f['name']) . '<br>เบอร์โทร: ' . h($f['phone']) . '<br>หมายเหตุ: ' . h($f['note']) . '</p>';
    $sent = send_mail($f['email'], 'GreenLoop ได้รับคำสั่งซื้อของคุณแล้ว', '<p>สวัสดีคุณ' . h($f['name']) . ' ขอบคุณที่สั่งซื้อกับ GreenLoop เราได้รับคำสั่งซื้อแล้ว และจะติดต่อกลับทางเบอร์โทรที่ให้ไว้โดยเร็วที่สุด</p>' . $sum);
    send_mail($cfg['notify'] ?: ($cfg['smtp']['user'] ?? 'shop@greenloop.local'), 'มีคำสั่งซื้อใหม่จาก ' . $f['name'], $sum);
    $_SESSION['ok'] = 'ขอบคุณคุณ' . $f['name'] . ' เราได้รับคำสั่งซื้อแล้ว และจะติดต่อกลับที่ ' . $f['phone']
      . ($sent ? ($cfg['smtp'] ? ' เราส่งอีเมลยืนยันไปที่ ' . $f['email'] . ' แล้ว' : ' (โหมดทดสอบ: อีเมลตอบกลับถูกบันทึกไว้ที่กล่องจดหมายจำลอง outbox.php)') : '')
      . (!$sent && $cfg['debug_mail'] ? ' [ส่งอีเมลไม่สำเร็จ: ' . $mail_err . ']' : '');
    header('Location: index.php#order'); exit;
  }
}
$ps = $db->query('SELECT * FROM products ORDER BY id')->fetchAll();
$saved = $db->query('SELECT COALESCE(SUM(p.waste_kg),0) s FROM orders o JOIN products p ON p.id=o.product_id')->fetch()['s'];
?><!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GreenLoop | ของใช้รักษ์โลก</title><link rel="stylesheet" href="style.css"></head><body>
<header><nav><a class="brand" href="#top">🌿 GreenLoop</a>
<input type="checkbox" id="m" hidden><label for="m" class="burger" aria-label="เปิดเมนู">☰</label>
<ul><li><a href="#top">หน้าแรก</a></li><li><a href="#products">สินค้า</a></li><li><a href="#impact">ผลกระทบ</a></li><li><a href="#order">สั่งซื้อ</a></li>
<?php if ($u): ?><?php if ($u['role'] === 'admin'): ?><li><a href="admin.php">จัดการระบบ</a></li><?php endif; ?><li><a href="auth.php?a=logout">ออกจากระบบ (<?= h($u['name']) ?>)</a></li>
<?php else: ?><li><a href="auth.php">เข้าสู่ระบบ</a></li><?php endif; ?>
<li><a class="btn" href="#order">สั่งซื้อเลย</a></li></ul></nav></header>

<section class="hero" id="top"><div class="wrap hero-grid"><div>
<h1>เลิกทิ้งขยะพลาสติก<br>เริ่มจากของใช้ในห้องน้ำและครัว</h1>
<p>GreenLoop คัดสินค้าทดแทนพลาสติกที่ใช้ซ้ำหรือย่อยสลายได้ ราคาเริ่มต้น 89 บาท ส่งถึงบ้านทั่วไทย</p>
<a class="btn lime" href="#products">ดูสินค้าทั้งหมด</a>
<div class="stat" id="impact"><b><?= number_format($saved, 2) ?> กก.</b><span>ขยะพลาสติกที่ลูกค้า GreenLoop ช่วยลดได้แล้ว (คำนวณจากคำสั่งซื้อจริงในระบบ)</span></div></div>
<svg class="hero-art" viewBox="0 0 300 300" role="img" aria-label="ลูกศรวนรีไซเคิลล้อมใบไม้">
<circle cx="150" cy="150" r="120" fill="none" stroke="#2f7d4f" stroke-width="3" stroke-dasharray="4 10"/>
<path d="M150 30A120 120 0 0 1 270 150" fill="none" stroke="#c6e36a" stroke-width="14" stroke-linecap="round"/><polygon points="252,146 288,146 270,176" fill="#c6e36a"/>
<path d="M150 270A120 120 0 0 1 30 150" fill="none" stroke="#c6e36a" stroke-width="14" stroke-linecap="round"/><polygon points="12,154 48,154 30,124" fill="#c6e36a"/>
<path d="M150 82C212 104 224 178 150 220C76 178 88 104 150 82Z" fill="#c6e36a"/>
<path d="M150 98V206M150 140L182 122M150 168L118 150" stroke="#123524" stroke-width="5" stroke-linecap="round" fill="none"/>
<circle cx="236" cy="62" r="9" fill="#2f7d4f"/><circle cx="62" cy="238" r="9" fill="#2f7d4f"/></svg>
</div></section>

<section class="wrap" id="products"><h2>สินค้าของเรา</h2>
<div class="grid"><?php foreach ($ps as $p): ?>
<article class="card"><div class="ico"><?= h($p['icon']) ?></div><h3><?= h($p['name']) ?></h3><p><?= h($p['detail']) ?></p>
<p class="eco">♻ ช่วยลดขยะพลาสติกได้ <?= h($p['waste_kg']) ?> กก./ชิ้น</p>
<div class="row"><strong>฿<?= number_format($p['price']) ?></strong><a class="btn sm" href="?p=<?= (int)$p['id'] ?>#order">สั่งซื้อ</a></div></article>
<?php endforeach; ?></div></section>

<section class="wrap narrow" id="order"><h2>สั่งซื้อ / ติดต่อเรา</h2>
<?php if ($ok) echo '<p class="msg good" role="status">' . h($ok) . '</p>'; ?>
<?php if ($err) { echo '<div class="msg bad" role="alert"><ul>'; foreach ($err as $e) echo '<li>' . h($e) . '</li>'; echo '</ul></div>'; } ?>
<form method="post" action="#order" novalidate>
<label>ชื่อ-นามสกุล<input name="name" value="<?= h($f['name']) ?>" autocomplete="name" required></label>
<label>อีเมล<input type="email" name="email" value="<?= h($f['email']) ?>" autocomplete="email" required></label>
<label>เบอร์โทร<input type="tel" name="phone" inputmode="numeric" value="<?= h($f['phone']) ?>" autocomplete="tel" required></label>
<label>สินค้าที่ต้องการ<select name="product" required><option value="">— เลือกสินค้า —</option>
<?php $sel = $f['product'] ?: ($_GET['p'] ?? ''); foreach ($ps as $p) echo '<option value="' . (int)$p['id'] . '"' . ($sel == $p['id'] ? ' selected' : '') . '>' . h($p['name']) . '</option>'; ?></select></label>
<label>หมายเหตุ (ไม่บังคับ)<textarea name="note" rows="3"><?= h($f['note']) ?></textarea></label>
<button class="btn">ส่งคำสั่งซื้อ</button></form></section>

<footer><div class="wrap foot"><div><b>🌿 GreenLoop</b><p>พันธกิจ: ทำให้ของใช้ทุกวันไม่ทิ้งขยะไว้ข้างหลัง</p></div>
<div><a href="#products">สินค้า</a> · <a href="#impact">ผลกระทบ</a> · <a href="#order">สั่งซื้อ</a><p><?php $c = []; if ($cfg['email']) $c[] = '<a href="mailto:' . h($cfg['email']) . '">' . h($cfg['email']) . '</a>'; if ($cfg['phone']) $c[] = '<a href="tel:' . h($cfg['phone']) . '">' . h($cfg['phone']) . '</a>'; echo implode(' · ', $c); ?></p>
<p><b>ติดต่อเรา</b><br><?php foreach (['fb' => 'Facebook', 'ig' => 'Instagram', 'line' => 'LINE'] as $k => $n) if ($cfg[$k]) echo '<a class="btn sm lime" href="' . h($cfg[$k]) . '" target="_blank" rel="noopener">' . $n . '</a> '; ?></p><?php if (empty($cfg['smtp'])) echo '<p><a href="outbox.php">กล่องจดหมายจำลอง (โหมดทดสอบ)</a></p>'; ?></div></div>
<p class="copy">© 2026 GreenLoop สงวนลิขสิทธิ์</p></footer></body></html>

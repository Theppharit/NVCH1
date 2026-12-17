<?php
require 'db.php'; need_admin();
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $a = $_POST['act'] ?? ''; $id = (int)($_POST['id'] ?? 0);
  $v = [trim($_POST['name'] ?? ''), trim($_POST['detail'] ?? ''), (float)($_POST['price'] ?? 0), trim($_POST['icon'] ?? '🌿'), (float)($_POST['waste'] ?? 0)];
  if ($a === 'add' && $v[0] !== '') $db->prepare('INSERT INTO products(name,detail,price,icon,waste_kg) VALUES(?,?,?,?,?)')->execute($v);
  if ($a === 'save') $db->prepare('UPDATE products SET name=?,detail=?,price=?,icon=?,waste_kg=? WHERE id=?')->execute([...$v, $id]);
  if ($a === 'del') $db->prepare('DELETE FROM products WHERE id=?')->execute([$id]);
  if ($a === 'delorder') $db->prepare('DELETE FROM orders WHERE id=?')->execute([$id]);
  if ($a === 'role') $db->prepare('UPDATE users SET role=? WHERE id=? AND id<>?')->execute([$_POST['role'] === 'admin' ? 'admin' : 'user', $id, $_SESSION['u']['id']]);
  if ($a === 'deluser') $db->prepare('DELETE FROM users WHERE id=? AND id<>?')->execute([$id, $_SESSION['u']['id']]);
  header('Location: admin.php'); exit;
}
$ps = $db->query('SELECT * FROM products')->fetchAll();
$os = $db->query('SELECT o.*, p.name pn FROM orders o LEFT JOIN products p ON p.id=o.product_id ORDER BY o.id DESC')->fetchAll();
$us = $db->query('SELECT * FROM users')->fetchAll();
?><!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>จัดการระบบ | GreenLoop</title><link rel="stylesheet" href="style.css"></head><body class="adm"><div class="wrap">
<p><a href="index.php">← กลับหน้าเว็บ</a> · <a href="auth.php?a=logout">ออกจากระบบ</a></p><h1>จัดการระบบ</h1>
<h2>สินค้า</h2>
<?php foreach ($ps as $p): ?><form method="post" class="inl"><input type="hidden" name="id" value="<?= (int)$p['id'] ?>">
<input name="icon" value="<?= h($p['icon']) ?>" size="2" aria-label="ไอคอน"><input name="name" value="<?= h($p['name']) ?>" aria-label="ชื่อ"><input name="detail" value="<?= h($p['detail']) ?>" aria-label="รายละเอียด">
<input name="price" type="number" step="any" value="<?= h($p['price']) ?>" aria-label="ราคา"><input name="waste" type="number" step="any" value="<?= h($p['waste_kg']) ?>" aria-label="ลดขยะ กก.">
<button name="act" value="save" class="btn sm">บันทึก</button><button name="act" value="del" class="btn sm red" onclick="return confirm('ลบสินค้านี้?')">ลบ</button></form><?php endforeach; ?>
<form method="post" class="inl add"><input name="icon" placeholder="🌿" size="2"><input name="name" placeholder="ชื่อสินค้าใหม่" required><input name="detail" placeholder="รายละเอียด">
<input name="price" type="number" step="any" placeholder="ราคา"><input name="waste" type="number" step="any" placeholder="ลดขยะ (กก.)"><button name="act" value="add" class="btn sm">เพิ่มสินค้า</button></form>
<h2>คำสั่งซื้อ (<?= count($os) ?>)</h2><div class="scroll"><table><tr><th>เวลา<th>ชื่อ<th>ติดต่อ<th>สินค้า<th>หมายเหตุ<th></tr>
<?php foreach ($os as $o): ?><tr><td><?= h($o['created']) ?><td><?= h($o['name']) ?><td><?= h($o['email']) ?><br><?= h($o['phone']) ?><td><?= h($o['pn'] ?? '(ลบแล้ว)') ?><td><?= h($o['note']) ?>
<td><form method="post"><input type="hidden" name="id" value="<?= (int)$o['id'] ?>"><button name="act" value="delorder" class="btn sm red" onclick="return confirm('ลบคำสั่งซื้อ?')">ลบ</button></form></tr><?php endforeach; ?></table></div>
<h2>สมาชิก (<?= count($us) ?>)</h2><div class="scroll"><table><tr><th>ชื่อ<th>อีเมล<th>สิทธิ์<th></tr>
<?php foreach ($us as $x): ?><tr><td><?= h($x['name']) ?><td><?= h($x['email']) ?><td><form method="post" class="inl"><input type="hidden" name="id" value="<?= (int)$x['id'] ?>">
<select name="role"><option <?= $x['role'] === 'user' ? 'selected' : '' ?>>user</option><option <?= $x['role'] === 'admin' ? 'selected' : '' ?>>admin</option></select><button name="act" value="role" class="btn sm">เปลี่ยน</button>
<button name="act" value="deluser" class="btn sm red" onclick="return confirm('ลบสมาชิก?')">ลบ</button></form></tr><?php endforeach; ?></table></div></div></body></html>

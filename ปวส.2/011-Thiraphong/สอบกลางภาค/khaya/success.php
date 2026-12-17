<?php
require __DIR__ . '/lib/app.php';
$r = isset($_SESSION['last_request']) ? row('SELECT r.*, w.name waste FROM requests r JOIN waste_types w ON w.id=r.waste_type_id WHERE r.id=?', [$_SESSION['last_request']]) : null;
if (!$r) go('index.php#book');
page_top('ส่งคำขอสำเร็จ');
?>
<section><div class="wrap narrow box">
  <h1>✅ ส่งคำขอสำเร็จ</h1><p>เลขที่คำขอ <b>#<?= $r['id'] ?></b></p>
  <dl><dt>ชื่อ</dt><dd><?= e($r['name']) ?></dd><dt>ติดต่อ</dt><dd><?= e($r['phone']) ?> · <?= e($r['email']) ?></dd>
  <dt>ขยะ</dt><dd><?= e($r['waste']) ?> ประมาณ <?= e($r['est_kg']) ?> กก.</dd>
  <dt>วิธีส่ง</dt><dd><?= $r['method'] === 'pickup' ? 'ให้ไปรับ: ' . e($r['address']) : 'นำไปส่งที่จุดรับ' ?></dd><dt>วันที่</dt><dd><?= e($r['pickup_date']) ?></dd></dl>
  <p><?= $r['user_id'] ? 'แต้มจะเข้าบัญชีหลังทีมงานชั่งน้ำหนักและยืนยัน' : 'รายการนี้ส่งแบบไม่เป็นสมาชิก จึงไม่ได้สะสมแต้ม' ?></p>
  <a class="btn" href="<?= $r['user_id'] ? 'dashboard.php' : 'index.php' ?>"><?= $r['user_id'] ? 'ดูรายการของฉัน' : 'กลับหน้าแรก' ?></a>
</div></section>
<?php page_bottom();

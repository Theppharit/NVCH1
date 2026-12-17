<?php
require __DIR__ . '/lib/app.php';
check_csrf();
$u = user();
$d = $u ? ['name' => $u['name'], 'phone' => $u['phone'], 'email' => $u['email']] : [];
$err = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    [$d, $err] = request_input();
    if (!$err) {
        run('INSERT INTO requests(user_id,name,phone,email,waste_type_id,est_kg,method,pickup_date,address,note) VALUES(?,?,?,?,?,?,?,?,?,?)',
            [$u['id'] ?? null, ...array_values($d)]);
        $_SESSION['last_request'] = (int)db()->lastInsertId();
        go('success.php');
    }
}
$types = rows('SELECT * FROM waste_types WHERE active=1 ORDER BY id');
$rewards = rows('SELECT * FROM rewards ORDER BY cost');
$s = row("SELECT COALESCE(SUM(actual_kg),0) kg, COUNT(*) n, COALESCE(SUM(points_awarded),0) pts FROM requests WHERE status='approved'");
page_top('แยกขยะ ได้แต้ม แลกของ');
?>
<section id="home" class="hero"><div class="wrap">
  <div>
    <h1>ขยะจากห้องคุณ<br><em>แลกเป็นของใช้ได้จริง</em></h1>
    <p>แยกขวด กระป๋อง และกล่องพัสดุ นัดส่งออนไลน์ รับแต้มตามน้ำหนักจริง แล้วแลกของรางวัลรักษ์โลก</p>
    <p><a class="btn" href="#book">นัดส่งขยะ</a> <a class="btn ghost" href="<?= $u ? 'dashboard.php' : 'register.php' ?>"><?= $u ? 'ดูแต้มของฉัน' : 'สมัครสมาชิกฟรี' ?></a></p>
  </div>
  <svg class="art" viewBox="0 0 400 320" role="img" aria-label="ภาพถังรีไซเคิลและต้นกล้า">
    <circle cx="200" cy="160" r="150" fill="#dcefdc"/>
    <path d="M40 270h320" stroke="#14532d" stroke-width="6" stroke-linecap="round"/>
    <path d="M110 140h120l-12 130h-96z" fill="#1f7a46"/><rect x="100" y="122" width="140" height="20" rx="6" fill="#14532d"/>
    <text x="170" y="228" font-size="64" text-anchor="middle" fill="#fff">♻</text>
    <path d="M292 270v-90" stroke="#14532d" stroke-width="8" stroke-linecap="round"/>
    <path d="M292 205c-44 4-58-25-54-48 34-3 55 14 54 48zM292 185c2-38 28-54 58-50 3 30-20 53-58 50z" fill="#57b86b"/>
    <g transform="rotate(-20 165 75)" fill="#8fd0e8" stroke="#14532d" stroke-width="4"><rect x="150" y="55" width="30" height="55" rx="8"/><rect x="158" y="42" width="14" height="13"/></g>
    <circle cx="245" cy="78" r="28" fill="#f6c445"/><text x="245" y="88" font-size="28" font-weight="700" text-anchor="middle" fill="#5b4200">P</text>
  </svg>
</div></section>

<section class="stats" aria-label="ผลกระทบ"><div class="wrap">
  <p><b><?= number_format((float)$s['kg'], 1) ?></b> กก. ขยะที่ส่งรีไซเคิลผ่านระบบ</p>
  <p><b><?= number_format((int)$s['n']) ?></b> รายการที่ตรวจรับแล้ว</p>
  <p><b><?= number_format((int)$s['pts']) ?></b> แต้มที่มอบให้สมาชิก</p>
</div><small>คำนวณสดจากฐานข้อมูล (ขณะนี้รวมข้อมูลตัวอย่างสำหรับสาธิต)</small></section>

<section id="how"><div class="wrap"><h2>ใช้งาน 3 ขั้นตอน</h2><ol class="steps">
  <li><b>แยกและล้าง</b><span>แยกตามประเภท เทของเหลวออก</span></li>
  <li><b>นัดส่ง</b><span>กรอกฟอร์ม เลือกส่งเองหรือให้ไปรับ</span></li>
  <li><b>รับแต้ม แลกของ</b><span>ทีมงานชั่งน้ำหนักจริงแล้วเติมแต้มให้สมาชิก</span></li>
</ol></div></section>

<section id="waste" class="alt"><div class="wrap"><h2>ขยะที่เรารับ</h2><div class="cards">
<?php foreach ($types as $t): ?>
  <article class="card"><?= icon($t['icon']) ?><h3><?= e($t['name']) ?></h3><p><?= e($t['description']) ?></p>
  <strong><?= $t['points_per_kg'] ?> แต้ม / กก.</strong><a class="btn" href="#book" data-type="<?= $t['id'] ?>">ส่งประเภทนี้</a></article>
<?php endforeach ?>
</div></div></section>

<section id="rewards"><div class="wrap"><h2>ของรางวัล</h2><div class="cards">
<?php foreach ($rewards as $r): ?>
  <article class="card"><?= icon($r['icon']) ?><h3><?= e($r['name']) ?></h3><p><?= e($r['description']) ?></p>
  <strong><?= $r['cost'] ?> แต้ม · เหลือ <?= $r['stock'] ?></strong>
  <?php if ($r['stock'] > 0): ?><a class="btn" href="<?= $u ? 'dashboard.php#redeem' : 'login.php' ?>">แลกรางวัล</a><?php else: ?><span class="tag">ของหมด</span><?php endif ?></article>
<?php endforeach ?>
</div></div></section>

<section id="book" class="alt"><div class="wrap narrow"><h2>นัดส่งขยะ</h2>
  <?php if (!$u): ?><p class="alert">ต้องการสะสมแต้ม? <a href="login.php">เข้าสู่ระบบ</a> หรือ <a href="register.php">สมัครสมาชิก</a> ก่อนส่งฟอร์ม</p><?php endif ?>
  <?php if ($err): ?><p class="alert bad">กรุณาแก้ไขข้อมูลที่มีข้อความสีแดง</p><?php endif ?>
  <form method="post" action="index.php#book" class="grid"><?= csrf() ?><?php request_fields($d, $err) ?>
    <button class="btn full">ยืนยันการนัดส่ง</button></form>
</div></section>
<?php page_bottom();

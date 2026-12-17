<?php
require __DIR__ . '/lib/app.php';
check_csrf();
if (user()) go('dashboard.php');
$err = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = post('name'); $email = post('email'); $phone = phone_clean(post('phone')); $pw = (string)($_POST['password'] ?? '');
    if (mb_strlen($name) < 2 || mb_strlen($name) > 100) $err = 'กรอกชื่ออย่างน้อย 2 ตัวอักษร';
    elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) $err = 'รูปแบบอีเมลไม่ถูกต้อง';
    elseif (!valid_phone($phone)) $err = 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก';
    elseif (strlen($pw) < 8) $err = 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร';
    elseif (row('SELECT 1 FROM users WHERE email=?', [$email])) $err = 'อีเมลนี้สมัครแล้ว';
    else {
        run('INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)', [$name, $email, $phone, password_hash($pw, PASSWORD_DEFAULT)]);
        session_regenerate_id(true); $_SESSION['uid'] = (int)db()->lastInsertId();
        flash('สมัครสมาชิกสำเร็จ ยินดีต้อนรับ'); go('dashboard.php');
    }
}
page_top('สมัครสมาชิก');
?>
<section><div class="wrap auth box"><h1>สมัครสมาชิก</h1>
<?php if ($err): ?><p class="alert bad"><?= e($err) ?></p><?php endif ?>
<form method="post"><?= csrf() ?>
  <label>ชื่อ-นามสกุล<input name="name" required minlength="2" value="<?= e(post('name')) ?>"></label>
  <label>อีเมล<input name="email" type="email" required value="<?= e(post('email')) ?>"></label>
  <label>เบอร์โทร<input name="phone" type="tel" data-phone required value="<?= e(post('phone')) ?>"><small class="err"></small></label>
  <label>รหัสผ่าน (8 ตัวขึ้นไป)<input name="password" type="password" minlength="8" required></label>
  <button class="btn">สมัครสมาชิก</button>
</form><p>มีบัญชีแล้ว? <a href="login.php">เข้าสู่ระบบ</a></p></div></section>
<?php page_bottom();

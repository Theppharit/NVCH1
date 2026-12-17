<?php
require __DIR__ . '/lib/app.php';
check_csrf();
if (user()) go('dashboard.php');
$err = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $u = row('SELECT * FROM users WHERE email=?', [post('email')]);
    if ($u && password_verify((string)($_POST['password'] ?? ''), $u['password_hash'])) {
        session_regenerate_id(true); $_SESSION['uid'] = $u['id'];
        go($u['role'] === 'admin' ? 'admin.php' : 'dashboard.php');
    }
    $err = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
}
page_top('เข้าสู่ระบบ');
?>
<section><div class="wrap auth box"><h1>เข้าสู่ระบบ</h1>
<?php if ($err): ?><p class="alert bad"><?= e($err) ?></p><?php endif ?>
<form method="post"><?= csrf() ?>
  <label>อีเมล<input name="email" type="email" required value="<?= e(post('email')) ?>"></label>
  <label>รหัสผ่าน<input name="password" type="password" required></label>
  <button class="btn">เข้าสู่ระบบ</button>
</form><p>ยังไม่มีบัญชี? <a href="register.php">สมัครสมาชิก</a></p></div></section>
<?php page_bottom();

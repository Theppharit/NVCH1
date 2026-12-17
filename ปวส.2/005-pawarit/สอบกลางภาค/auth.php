<?php
require 'db.php';
if (($_GET['a'] ?? '') === 'logout') { session_destroy(); header('Location: index.php'); exit; }
$reg = ($_GET['a'] ?? '') === 'register'; $err = []; $name = $email = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $name = trim($_POST['name'] ?? ''); $email = trim($_POST['email'] ?? ''); $pass = $_POST['pass'] ?? '';
  if ($reg) {
    if ($name === '') $err[] = 'กรุณากรอกชื่อ';
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $err[] = 'อีเมลไม่ถูกต้อง';
    if (strlen($pass) < 6) $err[] = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    if (!$err) {
      $st = $db->prepare('SELECT 1 FROM users WHERE email=?'); $st->execute([$email]);
      if ($st->fetch()) $err[] = 'อีเมลนี้สมัครแล้ว ลองเข้าสู่ระบบแทน';
      else {
        $db->prepare('INSERT INTO users(name,email,pass) VALUES(?,?,?)')->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT)]);
        $_SESSION['u'] = ['id' => $db->lastInsertId(), 'name' => $name, 'email' => $email, 'role' => 'user'];
        header('Location: index.php'); exit;
      }
    }
  } else {
    $st = $db->prepare('SELECT * FROM users WHERE email=?'); $st->execute([$email]); $u = $st->fetch();
    if ($u && password_verify($pass, $u['pass'])) {
      $_SESSION['u'] = $u; header('Location: ' . ($u['role'] === 'admin' ? 'admin.php' : 'index.php')); exit;
    }
    $err[] = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  }
}
?><!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= $reg ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ' ?> | GreenLoop</title><link rel="stylesheet" href="style.css"></head>
<body class="auth"><main class="box"><a class="brand" href="index.php">GreenLoop</a>
<h1><?= $reg ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ' ?></h1>
<?php foreach ($err as $e) echo '<p class="msg bad">' . h($e) . '</p>'; ?>
<form method="post" novalidate>
<?php if ($reg): ?><label>ชื่อ<input name="name" value="<?= h($name) ?>" required></label><?php endif; ?>
<label>อีเมล<input type="email" name="email" value="<?= h($email) ?>" required></label>
<label>รหัสผ่าน<input type="password" name="pass" required></label>
<button class="btn"><?= $reg ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ' ?></button></form>
<p><?= $reg ? '<a href="auth.php">มีบัญชีแล้ว? เข้าสู่ระบบ</a>' : '<a href="?a=register">ยังไม่มีบัญชี? สมัครสมาชิก</a>' ?></p>
</main></body></html>

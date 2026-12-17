<?php
require 'db.php'; require 'mail.php';
$a = $_GET['a'] ?? '';
if ($a === 'logout') { session_destroy(); header('Location: index.php'); exit; }
$reg = $a === 'register'; $err = []; $info = ''; $done = false; $resend = false; $name = $email = '';
function verify_mail($email, $name, $token) {
  global $cfg;
  $dir = implode('/', array_map('rawurlencode', explode('/', rtrim(dirname($_SERVER['SCRIPT_NAME']), '/\\'))));
  $base = $cfg['base_url'] ?: ((!empty($_SERVER['HTTPS']) ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . $dir);
  $link = rtrim($base, '/') . '/auth.php?a=verify&t=' . $token;
  return send_mail($email, 'ยืนยันอีเมลสมาชิก GreenLoop', '<p>สวัสดีคุณ' . h($name) . '</p><p>กดลิงก์นี้เพื่อยืนยันอีเมลและเปิดใช้งานบัญชี: <a href="' . h($link) . '">' . h($link) . '</a></p><p>ถ้าคุณไม่ได้สมัคร ไม่ต้องทำอะไร</p>');
}
if ($a === 'verify') {
  $done = true;
  $st = $db->prepare('SELECT id FROM users WHERE token=?'); $st->execute([$_GET['t'] ?? '']);
  if ($row = $st->fetch()) { $db->prepare('UPDATE users SET verified=1, token=NULL WHERE id=?')->execute([$row['id']]); $info = 'ยืนยันอีเมลสำเร็จ เข้าสู่ระบบได้เลย'; }
  else $err[] = 'ลิงก์ยืนยันไม่ถูกต้องหรือถูกใช้ไปแล้ว';
}
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $name = trim($_POST['name'] ?? ''); $email = trim($_POST['email'] ?? ''); $pass = $_POST['pass'] ?? '';
  if (isset($_POST['resend'])) {
    $st = $db->prepare('SELECT * FROM users WHERE email=? AND verified=0'); $st->execute([$email]); $u = $st->fetch();
    if ($u) {
      $t = bin2hex(random_bytes(16)); $db->prepare('UPDATE users SET token=? WHERE id=?')->execute([$t, $u['id']]);
      if (verify_mail($email, $u['name'], $t)) $info = 'ส่งอีเมลยืนยันให้ใหม่แล้ว ตรวจสอบกล่องจดหมายและสแปม';
      else $err[] = 'ส่งอีเมลไม่สำเร็จ: ' . $mail_err;
    } else $err[] = 'ไม่พบบัญชีที่รอการยืนยัน';
  } elseif ($reg) {
    if ($name === '') $err[] = 'กรุณากรอกชื่อ';
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $err[] = 'อีเมลไม่ถูกต้อง';
    if (strlen($pass) < 6) $err[] = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    if (!$err) {
      $st = $db->prepare('SELECT 1 FROM users WHERE email=?'); $st->execute([$email]);
      if ($st->fetch()) $err[] = 'อีเมลนี้สมัครแล้ว ลองเข้าสู่ระบบแทน';
      else {
        $need = true; $t = bin2hex(random_bytes(16));
        $db->prepare('INSERT INTO users(name,email,pass,verified,token) VALUES(?,?,?,?,?)')
           ->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT), $need ? 0 : 1, $need ? $t : null]);
        if ($need) {
          $done = true;
          if (verify_mail($email, $name, $t)) $info = $cfg['smtp'] ? 'ส่งอีเมลยืนยันไปที่ ' . $email . ' แล้ว กดลิงก์ในอีเมลเพื่อเปิดใช้งานบัญชี (ดูในสแปมด้วย)' : 'โหมดทดสอบ: อีเมลยืนยันถูกบันทึกไว้ในกล่องจดหมายจำลอง กดเปิดดูแล้วคลิกลิงก์ยืนยัน';
          else { $done = false; $err[] = 'สมัครแล้วแต่ส่งอีเมลยืนยันไม่สำเร็จ: ' . $mail_err . ' ลองเข้าสู่ระบบแล้วกดส่งอีเมลยืนยันอีกครั้ง'; }
        } else {
          $_SESSION['u'] = ['id' => $db->lastInsertId(), 'name' => $name, 'email' => $email, 'role' => 'user'];
          header('Location: index.php'); exit;
        }
      }
    }
  } else {
    $st = $db->prepare('SELECT * FROM users WHERE email=?'); $st->execute([$email]); $u = $st->fetch();
    if ($u && password_verify($pass, $u['pass'])) {
      if (!$u['verified']) { $err[] = 'ยังไม่ได้ยืนยันอีเมล กรุณากดลิงก์ในอีเมลที่เราส่งให้'; $resend = true; }
      else { $_SESSION['u'] = $u; header('Location: ' . ($u['role'] === 'admin' ? 'admin.php' : 'index.php')); exit; }
    } else $err[] = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  }
}
$title = $a === 'verify' ? 'ยืนยันอีเมล' : ($reg ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ');
?><!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= $title ?> | GreenLoop</title><link rel="stylesheet" href="style.css"></head>
<body class="auth"><main class="box"><a class="brand" href="index.php">GreenLoop</a>
<h1><?= $title ?></h1>
<?php if ($info) echo '<p class="msg good" role="status">' . h($info) . '</p>'; foreach ($err as $e) echo '<p class="msg bad" role="alert">' . h($e) . '</p>'; ?>
<?php if ($done): ?><p><a class="btn" href="auth.php">ไปหน้าเข้าสู่ระบบ</a></p>
<?php else: ?>
<form method="post" novalidate>
<?php if ($reg): ?><label>ชื่อ<input name="name" value="<?= h($name) ?>" required></label><?php endif; ?>
<label>อีเมล<input type="email" name="email" value="<?= h($email) ?>" required></label>
<label>รหัสผ่าน<input type="password" name="pass" required></label>
<button class="btn"><?= $reg ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ' ?></button>
<?php if ($resend) echo '<button class="btn lime" name="resend" value="1" formnovalidate>ส่งอีเมลยืนยันอีกครั้ง</button>'; ?></form>
<p><?= $reg ? '<a href="auth.php">มีบัญชีแล้ว? เข้าสู่ระบบ</a>' : '<a href="?a=register">ยังไม่มีบัญชี? สมัครสมาชิก</a>' ?></p>
<?php endif; ?>
<?php if (empty($cfg['smtp'])) echo '<p><a class="btn lime" href="outbox.php">เปิดกล่องจดหมายจำลอง (โหมดทดสอบ)</a></p>'; ?></main></body></html>

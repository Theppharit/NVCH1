<?php
use PHPMailer\PHPMailer\PHPMailer;
// ส่งอีเมล: ถ้าตั้ง smtp ใน config จะส่งจริงผ่าน Gmail (พอร์ต 587 STARTTLS)
// ถ้าไม่ได้ตั้ง จะบันทึกอีเมลไว้ในตาราง mail_log ให้เปิดดูที่ outbox.php (โหมดทดสอบ)
function send_mail($to, $subject, $html) {
  global $cfg, $mail_err, $db;
  if (!$to) { $mail_err = 'ไม่มีอีเมลผู้รับ'; return false; }
  if (empty($cfg['smtp'])) {
    $db->prepare('INSERT INTO mail_log(to_email,subject,body) VALUES(?,?,?)')->execute([$to, $subject, $html]);
    return true;
  }
  require_once __DIR__ . '/lib/Exception.php'; require_once __DIR__ . '/lib/PHPMailer.php'; require_once __DIR__ . '/lib/SMTP.php';
  try {
    $m = new PHPMailer(true);
    $m->isSMTP(); $m->Host = 'smtp.gmail.com'; $m->Port = 587; $m->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    $m->SMTPAuth = true; $m->Username = $cfg['smtp']['user']; $m->Password = $cfg['smtp']['pass']; $m->Timeout = 10;
    $m->CharSet = 'UTF-8'; $m->setFrom($cfg['smtp']['user'], 'GreenLoop'); $m->addAddress($to);
    $m->isHTML(true); $m->Subject = $subject; $m->Body = $html; $m->AltBody = strip_tags($html);
    $m->send(); return true;
  } catch (Throwable $e) { $mail_err = $e->getMessage(); error_log($mail_err); return false; }
}

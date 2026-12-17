<?php
declare(strict_types=1);
date_default_timezone_set('Asia/Bangkok');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();

function db(): PDO {
    static $pdo;
    if ($pdo) return $pdo;
    $file = __DIR__ . '/../data/app.sqlite';
    $pdo = new PDO('sqlite:' . $file, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');
    if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE name='users'")->fetch()) {
        $pdo->beginTransaction();
        $pdo->exec(file_get_contents(__DIR__ . '/schema.sql'));
        seed($pdo);
        $pdo->commit();
    }
    return $pdo;
}

/* ข้อมูลตัวอย่างสำหรับสาธิต */
function seed(PDO $p): void {
    $u = $p->prepare('INSERT INTO users(name,email,phone,password_hash,role,points) VALUES(?,?,?,?,?,?)');
    $u->execute(['ผู้ดูแลระบบ', 'admin@example.com', '0800000000', password_hash('admin1234', PASSWORD_DEFAULT), 'admin', 0]);
    $u->execute(['สมาชิกตัวอย่าง', 'user@example.com', '0811111111', password_hash('user1234', PASSWORD_DEFAULT), 'user', 260]);
    $w = $p->prepare('INSERT INTO waste_types(name,description,points_per_kg,icon) VALUES(?,?,?,?)');
    foreach ([
        ['ขวดพลาสติก PET', 'ขวดน้ำใส เทน้ำออก ล้างคร่าว ๆ แล้วบีบให้แบน', 10, 'bottle'],
        ['กระป๋องอะลูมิเนียม', 'กระป๋องเครื่องดื่ม เทให้หมดและล้างก่อนส่ง', 30, 'can'],
        ['กล่องกระดาษ', 'กล่องพัสดุและลัง แกะเทปแล้วพับให้แบน', 4, 'box'],
        ['ขวดแก้ว', 'ขวดแก้วทุกสี ไม่แตก ถอดฝาออก', 2, 'glass'],
    ] as $r) $w->execute($r);
    $rw = $p->prepare('INSERT INTO rewards(name,description,cost,stock,icon) VALUES(?,?,?,?,?)');
    foreach ([
        ['ถุงผ้าใช้ซ้ำ', 'ถุงผ้าพับเก็บได้ ใช้แทนถุงพลาสติก', 100, 30, 'bag'],
        ['หลอดสแตนเลส', 'ชุดหลอดพร้อมแปรงล้าง', 60, 50, 'straw'],
        ['กล้าไม้ 1 ต้น', 'รับกล้าไม้ไปปลูกที่บ้านหรือชุมชน', 150, 20, 'tree'],
    ] as $r) $rw->execute($r);
    $q = $p->prepare('INSERT INTO requests(user_id,name,phone,email,waste_type_id,est_kg,actual_kg,method,pickup_date,address,status,points_awarded) VALUES(2,?,?,?,?,?,?,?,?,?,?,?)');
    $me = ['สมาชิกตัวอย่าง', '0811111111', 'user@example.com'];
    $q->execute([...$me, 1, 8, 8.5, 'dropoff', date('Y-m-d'), '', 'approved', 85]);
    $q->execute([...$me, 2, 5, 5.5, 'dropoff', date('Y-m-d'), '', 'approved', 165]);
    $q->execute([...$me, 3, 3, 2.5, 'dropoff', date('Y-m-d'), '', 'approved', 10]);
    $q->execute([...$me, 4, 4, null, 'pickup', date('Y-m-d', strtotime('+3 days')), 'หอพักตัวอย่าง ห้อง 101', 'pending', 0]);
}

function e($v): string { return htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8'); }
function run(string $sql, array $args = []): PDOStatement { $s = db()->prepare($sql); $s->execute($args); return $s; }
function rows(string $sql, array $a = []): array { return run($sql, $a)->fetchAll(); }
function row(string $sql, array $a = []): ?array { return run($sql, $a)->fetch() ?: null; }
function post(string $k): string { $v = $_POST[$k] ?? ''; return is_string($v) ? trim($v) : ''; }

function user(): ?array {
    return isset($_SESSION['uid']) ? row('SELECT * FROM users WHERE id=?', [$_SESSION['uid']]) : null;
}
function require_login(?string $role = null): array {
    $u = user();
    if (!$u) { header('Location: login.php'); exit; }
    if ($role && $u['role'] !== $role) { http_response_code(403); exit('ไม่มีสิทธิ์เข้าหน้านี้'); }
    return $u;
}
function csrf(): string {
    $_SESSION['csrf'] ??= bin2hex(random_bytes(16));
    return '<input type="hidden" name="csrf" value="' . $_SESSION['csrf'] . '">';
}
function check_csrf(): void {
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && !hash_equals($_SESSION['csrf'] ?? '', post('csrf'))) {
        http_response_code(400); exit('แบบฟอร์มหมดอายุ กรุณาย้อนกลับแล้วโหลดหน้าใหม่');
    }
}
function flash(string $msg, string $type = 'ok'): void { $_SESSION['flash'] = [$type, $msg]; }
function go(string $url): never { header('Location: ' . $url); exit; }
function phone_clean(string $p): string { return preg_replace('/[\s-]/', '', $p); }
function valid_phone(string $p): bool { return (bool)preg_match('/^0\d{8,9}$/', $p); }
function valid_date(string $d): bool { $x = DateTime::createFromFormat('!Y-m-d', $d); return $x && $x->format('Y-m-d') === $d; }

/* ตรวจข้อมูลคำขอส่งขยะ คืนค่า [ข้อมูล, ข้อผิดพลาด] */
function request_input(): array {
    $d = [
        'name' => post('name'), 'phone' => phone_clean(post('phone')), 'email' => post('email'),
        'waste_type_id' => (int)post('waste_type_id'), 'est_kg' => post('est_kg'), 'method' => post('method'),
        'pickup_date' => post('pickup_date'), 'address' => post('address'), 'note' => mb_substr(post('note'), 0, 500),
    ];
    $err = [];
    if (mb_strlen($d['name']) < 2 || mb_strlen($d['name']) > 100) $err['name'] = 'กรอกชื่ออย่างน้อย 2 ตัวอักษร';
    if (!valid_phone($d['phone'])) $err['phone'] = 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก';
    if (!filter_var($d['email'], FILTER_VALIDATE_EMAIL)) $err['email'] = 'รูปแบบอีเมลไม่ถูกต้อง';
    if (!row('SELECT 1 FROM waste_types WHERE id=? AND active=1', [$d['waste_type_id']])) $err['waste_type_id'] = 'เลือกประเภทขยะ';
    if (!is_numeric($d['est_kg']) || $d['est_kg'] < 0.5 || $d['est_kg'] > 500) $err['est_kg'] = 'น้ำหนักต้องอยู่ระหว่าง 0.5–500 กก.';
    if (!in_array($d['method'], ['pickup', 'dropoff'], true)) $err['method'] = 'เลือกวิธีส่ง';
    if (!valid_date($d['pickup_date']) || $d['pickup_date'] < date('Y-m-d')) $err['pickup_date'] = 'เลือกวันนี้หรือวันถัดไป';
    if ($d['method'] === 'pickup' && mb_strlen($d['address']) < 10) $err['address'] = 'กรอกที่อยู่สำหรับรับขยะอย่างน้อย 10 ตัวอักษร';
    return [$d, $err];
}

function icon(string $k): string {
    $p = [
        'bottle' => '<path d="M42 14h16v10l8 12v46a6 6 0 0 1-6 6H40a6 6 0 0 1-6-6V36l8-12z"/><path d="M34 50h32M34 66h32"/>',
        'can' => '<rect x="31" y="20" width="38" height="64" rx="8"/><path d="M31 32h38M31 72h38M44 26h12"/>',
        'box' => '<path d="M18 34l32-16 32 16v34L50 84 18 68z"/><path d="M18 34l32 16 32-16M50 50v34"/>',
        'glass' => '<path d="M43 12h14v20c8 4 11 9 11 18v32a6 6 0 0 1-6 6H38a6 6 0 0 1-6-6V50c0-9 3-14 11-18z"/><path d="M32 56h36v18H32"/>',
        'bag' => '<path d="M26 36h48l5 50H21z"/><path d="M38 44V28a12 12 0 0 1 24 0v16"/>',
        'straw' => '<path d="M38 88V22l22-10M54 88V30l20-9"/>',
        'tree' => '<path d="M50 88V56"/><path d="M50 14c18 0 28 14 25 27 9 14-3 27-25 25-22 2-34-11-25-25-3-13 7-27 25-27z"/><path d="M34 88h32"/>',
    ];
    return '<svg class="ico" viewBox="0 0 100 100" aria-hidden="true">' . ($p[$k] ?? $p['box']) . '</svg>';
}
const ICONS = ['bottle' => 'ขวดพลาสติก', 'can' => 'กระป๋อง', 'box' => 'กล่อง', 'glass' => 'ขวดแก้ว', 'bag' => 'ถุงผ้า', 'straw' => 'หลอด', 'tree' => 'ต้นไม้'];
const STATUS = ['pending' => 'รอตรวจรับ', 'approved' => 'ให้แต้มแล้ว', 'rejected' => 'ไม่รับ', 'delivered' => 'มอบแล้ว', 'cancelled' => 'ยกเลิก'];

function page_top(string $title): void {
    $u = user();
    $f = $_SESSION['flash'] ?? null; unset($_SESSION['flash']);
    ?><!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= e($title) ?> | ขยะมีแต้ม</title>
<link href="https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css"></head><body>
<header class="nav"><div class="wrap">
  <a class="logo" href="index.php"><span>♻</span> ขยะมีแต้ม</a>
  <button id="burger" aria-label="เปิดเมนู" aria-expanded="false" aria-controls="menu">☰</button>
  <nav id="menu">
    <a href="index.php#home">หน้าแรก</a><a href="index.php#how">วิธีใช้</a><a href="index.php#waste">ประเภทขยะ</a><a href="index.php#rewards">ของรางวัล</a>
    <?php if ($u): ?>
      <a href="dashboard.php">บัญชีของฉัน</a><?php if ($u['role'] === 'admin'): ?><a href="admin.php">จัดการระบบ</a><?php endif ?>
      <form method="post" action="logout.php"><?= csrf() ?><button class="link">ออกจากระบบ</button></form>
    <?php else: ?><a href="login.php">เข้าสู่ระบบ</a><?php endif ?>
    <a class="btn" href="index.php#book">นัดส่งขยะ</a>
  </nav>
</div></header>
<main>
<?php if ($f): ?><div class="wrap"><p class="alert <?= e($f[0]) ?>" role="status"><?= e($f[1]) ?></p></div><?php endif;
}

function page_bottom(): void { ?>
</main>
<footer><div class="wrap">
  <div><strong class="logo">♻ ขยะมีแต้ม</strong><p>พันธกิจของเรา: ทำให้การแยกขยะเป็นเรื่องง่ายและเห็นผล เพื่อลดขยะที่ต้องนำไปฝังกลบ</p></div>
  <div><h4>เมนู</h4><a href="index.php#how">วิธีใช้</a><a href="index.php#waste">ประเภทขยะ</a><a href="index.php#rewards">ของรางวัล</a><a href="index.php#book">นัดส่งขยะ</a></div>
  <div><h4>ติดต่อ (ข้อมูลตัวอย่าง)</h4><a href="mailto:hello@example.com">hello@example.com</a><a href="tel:0800000000">080-000-0000</a>
    <p class="social">
      <a href="https://www.facebook.com/" aria-label="Facebook"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M15 7h-1.5A2 2 0 0 0 11.500 9v11M9 12.500h6"/></svg></a>
      <a href="https://www.instagram.com/" aria-label="Instagram"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/></svg></a>
      <a href="https://line.me/" aria-label="LINE"><svg viewBox="0 0 24 24"><path d="M12 4c5 0 9 3 9 7s-5 8-10 9v-2c-5 0-8-3-8-7s4-7 9-7z"/></svg></a>
    </p></div>
</div><p class="copy">© <?= date('Y') ?> ขยะมีแต้ม · โครงงานเพื่อการศึกษา</p></footer>
<script src="assets/app.js"></script></body></html>
<?php }

/* ช่องกรอกของฟอร์มส่งขยะ ใช้ทั้งหน้าแรกและหน้าแก้ไข */
function request_fields(array $d, array $err): void {
    $types = rows('SELECT * FROM waste_types WHERE active=1 ORDER BY id');
    $input = function (string $k, string $label, string $attr) use ($d, $err) {
        echo '<label>' . $label . '<input name="' . $k . '" value="' . e($d[$k] ?? '') . '" ' . $attr . '><small class="err">' . e($err[$k] ?? '') . '</small></label>';
    };
    $input('name', 'ชื่อ-นามสกุล *', 'required minlength="2" maxlength="100" autocomplete="name"');
    $input('phone', 'เบอร์โทร *', 'required type="tel" inputmode="tel" autocomplete="tel" data-phone');
    $input('email', 'อีเมล *', 'required type="email" autocomplete="email"');
    echo '<label>ประเภทขยะ *<select name="waste_type_id" required><option value="">เลือกประเภท</option>';
    foreach ($types as $t) echo '<option value="' . $t['id'] . '"' . (($d['waste_type_id'] ?? '') == $t['id'] ? ' selected' : '') . '>' . e($t['name']) . ' (' . $t['points_per_kg'] . ' แต้ม/กก.)</option>';
    echo '</select><small class="err">' . e($err['waste_type_id'] ?? '') . '</small></label>';
    $input('est_kg', 'น้ำหนักโดยประมาณ (กก.) *', 'required type="number" inputmode="decimal" min="0.5" max="500" step="0.1"');
    $input('pickup_date', 'วันที่สะดวก *', 'required type="date" min="' . date('Y-m-d') . '"');
    echo '<label>วิธีส่ง *<select name="method" id="method" required>';
    foreach (['dropoff' => 'นำไปส่งที่จุดรับ', 'pickup' => 'ให้ไปรับถึงที่'] as $k => $v) echo "<option value=\"$k\"" . (($d['method'] ?? '') === $k ? ' selected' : '') . ">$v</option>";
    echo '</select><small class="err">' . e($err['method'] ?? '') . '</small></label>';
    echo '<label class="full">ที่อยู่รับขยะ (จำเป็นเมื่อให้ไปรับ)<textarea name="address" id="address" rows="2" maxlength="500">' . e($d['address'] ?? '') . '</textarea><small class="err">' . e($err['address'] ?? '') . '</small></label>';
    echo '<label class="full">หมายเหตุ<textarea name="note" rows="2" maxlength="500">' . e($d['note'] ?? '') . '</textarea></label>';
}

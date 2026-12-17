<?php
require __DIR__ . '/lib/app.php';
check_csrf();
$me = require_login('admin');
$tabs = ['requests' => 'คำขอส่งขยะ', 'redemptions' => 'การแลกรางวัล', 'waste_types' => 'ประเภทขยะ', 'rewards' => 'ของรางวัล', 'users' => 'สมาชิก'];
$tab = is_string($_GET['tab'] ?? null) && isset($tabs[$_GET['tab']]) ? $_GET['tab'] : 'requests';
$fields = [
    'waste_types' => ['name' => ['ชื่อ', 'text'], 'description' => ['คำอธิบาย', 'text'], 'points_per_kg' => ['แต้ม/กก.', 'int'], 'icon' => ['ไอคอน', ICONS], 'active' => ['เปิดรับ', [1 => 'เปิด', 0 => 'ปิด']]],
    'rewards' => ['name' => ['ชื่อ', 'text'], 'description' => ['คำอธิบาย', 'text'], 'cost' => ['ใช้แต้ม', 'int'], 'stock' => ['คงเหลือ', 'int'], 'icon' => ['ไอคอน', ICONS]],
    'users' => ['name' => ['ชื่อ', 'text'], 'email' => ['อีเมล', 'email'], 'phone' => ['เบอร์โทร', 'text'], 'role' => ['สิทธิ์', ['user' => 'user', 'admin' => 'admin']], 'points' => ['แต้ม', 'int']],
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $a = post('action'); $id = (int)post('id');
    try {
        db()->beginTransaction();
        $msg = null;
        if ($tab === 'requests' && $a === 'approve') {
            $kg = post('actual_kg');
            if (!is_numeric($kg) || $kg <= 0 || $kg > 500) throw new InvalidArgumentException('กรอกน้ำหนักจริง 0–500 กก.');
            $r = row("SELECT r.*, w.points_per_kg p FROM requests r JOIN waste_types w ON w.id=r.waste_type_id WHERE r.id=? AND status='pending'", [$id]);
            if (!$r) throw new InvalidArgumentException('รายการนี้ถูกดำเนินการแล้ว');
            $pts = $r['user_id'] ? (int)floor((float)$kg * $r['p']) : 0;
            run("UPDATE requests SET status='approved', actual_kg=?, points_awarded=? WHERE id=?", [(float)$kg, $pts, $id]);
            if ($pts) run('UPDATE users SET points=points+? WHERE id=?', [$pts, $r['user_id']]);
            $msg = "ตรวจรับแล้ว ให้ $pts แต้ม";
        } elseif ($tab === 'requests' && $a === 'reject') {
            run("UPDATE requests SET status='rejected' WHERE id=? AND status='pending'", [$id]); $msg = 'บันทึกว่าไม่รับแล้ว';
        } elseif ($tab === 'requests' && $a === 'delete') {
            run("DELETE FROM requests WHERE id=? AND status<>'approved'", [$id]); $msg = 'ลบแล้ว';
        } elseif ($tab === 'redemptions' && in_array($a, ['delivered', 'cancelled'], true)) {
            $r = row("SELECT * FROM redemptions WHERE id=? AND status='pending'", [$id]);
            if (!$r) throw new InvalidArgumentException('รายการนี้ถูกดำเนินการแล้ว');
            run('UPDATE redemptions SET status=? WHERE id=?', [$a, $id]);
            if ($a === 'cancelled') { // คืนแต้มและสต็อก
                run('UPDATE users SET points=points+? WHERE id=?', [$r['cost'], $r['user_id']]);
                run('UPDATE rewards SET stock=stock+1 WHERE id=?', [$r['reward_id']]);
            }
            $msg = 'อัปเดตแล้ว';
        } elseif (isset($fields[$tab]) && $a === 'save') {
            $data = [];
            foreach ($fields[$tab] as $k => [$label, $type]) {
                $v = post($k);
                if ($v === '') throw new InvalidArgumentException("กรอก$label");
                if (is_array($type) && !array_key_exists($v, $type)) throw new InvalidArgumentException("$label ไม่ถูกต้อง");
                if ($type === 'int' && !preg_match('/^\d{1,6}$/', $v)) throw new InvalidArgumentException("$label ต้องเป็นจำนวนเต็มตั้งแต่ 0");
                if ($type === 'email' && !filter_var($v, FILTER_VALIDATE_EMAIL)) throw new InvalidArgumentException('อีเมลไม่ถูกต้อง');
                $data[$k] = $v;
            }
            if ($tab === 'rewards' && $data['cost'] < 1) throw new InvalidArgumentException('แต้มที่ใช้ต้องมากกว่า 0');
            if ($tab === 'users') {
                $data['phone'] = phone_clean($data['phone']);
                if (!valid_phone($data['phone'])) throw new InvalidArgumentException('เบอร์โทรไม่ถูกต้อง');
                if ($id === (int)$me['id'] && $data['role'] !== 'admin') throw new InvalidArgumentException('ถอดสิทธิ์แอดมินของตัวเองไม่ได้');
                $pw = (string)($_POST['password'] ?? '');
                if (($pw !== '' || !$id) && strlen($pw) < 8) throw new InvalidArgumentException('รหัสผ่านต้องยาว 8 ตัวขึ้นไป');
                if ($pw !== '') $data['password_hash'] = password_hash($pw, PASSWORD_DEFAULT);
            }
            // ชื่อตารางและคอลัมน์มาจากรายการที่กำหนดในโค้ดเท่านั้น
            $cols = array_keys($data);
            if ($id) run("UPDATE $tab SET " . implode(',', array_map(fn($c) => "$c=?", $cols)) . ' WHERE id=?', [...array_values($data), $id]);
            else run("INSERT INTO $tab(" . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')', array_values($data));
            $msg = 'บันทึกแล้ว';
        } elseif (isset($fields[$tab]) && $a === 'delete') {
            if ($tab === 'users' && $id === (int)$me['id']) throw new InvalidArgumentException('ลบบัญชีตัวเองไม่ได้');
            run("DELETE FROM $tab WHERE id=?", [$id]); $msg = 'ลบแล้ว';
        }
        db()->commit();
        if ($msg) flash($msg);
    } catch (InvalidArgumentException $x) {
        db()->rollBack(); flash($x->getMessage(), 'bad');
    } catch (PDOException $x) {
        db()->rollBack(); flash('ทำรายการไม่ได้: ข้อมูลซ้ำหรือมีประวัติอ้างอิงอยู่ (ปิดการใช้งานแทนการลบ)', 'bad');
    }
    go("admin.php?tab=$tab");
}

function hidden(string $a, int $id): string { return csrf() . '<input type="hidden" name="action" value="' . $a . '"><input type="hidden" name="id" value="' . $id . '">'; }
page_top('จัดการระบบ');
?>
<section><div class="wrap"><h1>จัดการระบบ</h1>
<nav class="tabs"><?php foreach ($tabs as $k => $v): ?><a href="?tab=<?= $k ?>" class="<?= $k === $tab ? 'on' : '' ?>"><?= $v ?></a><?php endforeach ?></nav>

<?php if ($tab === 'requests'): ?>
<div class="table"><table><tr><th>#</th><th>ผู้ส่ง</th><th>ขยะ</th><th>นัด</th><th>สถานะ</th><th>จัดการ</th></tr>
<?php foreach (rows("SELECT r.*, w.name waste FROM requests r JOIN waste_types w ON w.id=r.waste_type_id ORDER BY (status='pending') DESC, r.id DESC") as $r): ?>
<tr><td><?= $r['id'] ?></td><td><?= e($r['name']) ?><br><small><?= e($r['phone']) ?> · <?= $r['user_id'] ? 'สมาชิก' : 'ทั่วไป' ?></small></td>
<td><?= e($r['waste']) ?><br><small>ประมาณ <?= e($r['est_kg']) ?> กก.</small></td>
<td><?= e($r['pickup_date']) ?><br><small><?= $r['method'] === 'pickup' ? e($r['address']) : 'ส่งเอง' ?><?= $r['note'] !== '' ? ' · ' . e($r['note']) : '' ?></small></td>
<td><span class="tag <?= $r['status'] ?>"><?= STATUS[$r['status']] ?></span></td><td>
<?php if ($r['status'] === 'pending'): ?>
  <form method="post" class="inline"><?= hidden('approve', $r['id']) ?><input name="actual_kg" type="number" step="0.1" min="0.1" max="500" required placeholder="กก.จริง" aria-label="น้ำหนักจริง"><button class="btn small">ตรวจรับ</button></form>
  <form method="post"><?= hidden('reject', $r['id']) ?><button class="link">ไม่รับ</button></form>
<?php endif; if ($r['status'] !== 'approved'): ?>
  <form method="post" data-confirm="ลบรายการนี้?"><?= hidden('delete', $r['id']) ?><button class="link danger">ลบ</button></form>
<?php endif ?></td></tr><?php endforeach ?></table></div>

<?php elseif ($tab === 'redemptions'): ?>
<div class="table"><table><tr><th>วันที่</th><th>สมาชิก</th><th>รางวัล</th><th>แต้ม</th><th>สถานะ</th><th>จัดการ</th></tr>
<?php foreach (rows('SELECT d.*, u.name uname, r.name rname FROM redemptions d JOIN users u ON u.id=d.user_id JOIN rewards r ON r.id=d.reward_id ORDER BY d.id DESC') as $r): ?>
<tr><td><?= e($r['created_at']) ?></td><td><?= e($r['uname']) ?></td><td><?= e($r['rname']) ?></td><td><?= $r['cost'] ?></td><td><?= STATUS[$r['status']] ?></td><td>
<?php if ($r['status'] === 'pending'): ?><form method="post"><?= hidden('delivered', $r['id']) ?><button class="btn small">มอบแล้ว</button></form>
<form method="post" data-confirm="ยกเลิกและคืนแต้ม?"><?= hidden('cancelled', $r['id']) ?><button class="link danger">ยกเลิก+คืนแต้ม</button></form><?php endif ?></td></tr><?php endforeach ?></table></div>

<?php else:
$eid = (int)($_GET['edit'] ?? 0);
$cur = $eid ? row("SELECT * FROM $tab WHERE id=?", [$eid]) : null; ?>
<form method="post" class="grid box" action="?tab=<?= $tab ?>"><?= hidden('save', (int)($cur['id'] ?? 0)) ?>
<h2 class="full"><?= $cur ? 'แก้ไข #' . $cur['id'] : 'เพิ่มรายการใหม่' ?></h2>
<?php foreach ($fields[$tab] as $k => [$label, $type]): $v = $cur[$k] ?? ''; ?>
<label><?= $label ?><?php if (is_array($type)): ?><select name="<?= $k ?>"><?php foreach ($type as $o => $t): ?><option value="<?= $o ?>" <?= (string)$v === (string)$o ? 'selected' : '' ?>><?= $t ?></option><?php endforeach ?></select>
<?php else: ?><input name="<?= $k ?>" type="<?= $type === 'int' ? 'number' : $type ?>" <?= $type === 'int' ? 'min="0"' : '' ?> required value="<?= e($v) ?>"><?php endif ?></label>
<?php endforeach ?>
<?php if ($tab === 'users'): ?><label>รหัสผ่าน<?= $cur ? ' (เว้นว่างถ้าไม่เปลี่ยน)' : '' ?><input name="password" type="password" minlength="8" <?= $cur ? '' : 'required' ?>></label><?php endif ?>
<button class="btn">บันทึก</button><?php if ($cur): ?><a class="btn ghost" href="?tab=<?= $tab ?>">ยกเลิก</a><?php endif ?></form>
<div class="table"><table><tr><?php foreach ($fields[$tab] as [$label]): ?><th><?= $label ?></th><?php endforeach ?><th>จัดการ</th></tr>
<?php foreach (rows("SELECT * FROM $tab ORDER BY id") as $r): ?><tr><?php foreach ($fields[$tab] as $k => [$l, $type]): ?><td><?= e(is_array($type) ? ($type[$r[$k]] ?? $r[$k]) : $r[$k]) ?></td><?php endforeach ?>
<td><a href="?tab=<?= $tab ?>&edit=<?= $r['id'] ?>">แก้ไข</a><form method="post" data-confirm="ลบรายการนี้?"><?= hidden('delete', $r['id']) ?><button class="link danger">ลบ</button></form></td></tr><?php endforeach ?></table></div>
<?php endif ?>
</div></section>
<?php page_bottom();

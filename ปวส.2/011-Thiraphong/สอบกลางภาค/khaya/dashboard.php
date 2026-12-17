<?php
require __DIR__ . '/lib/app.php';
check_csrf();
$u = require_login();
$edit = null; $err = []; $d = [];
$own = fn(int $id) => row("SELECT * FROM requests WHERE id=? AND user_id=? AND status='pending'", [$id, $u['id']]);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $a = post('action'); $id = (int)post('id');
    if ($a === 'delete' && $own($id)) {
        run('DELETE FROM requests WHERE id=?', [$id]); flash('ยกเลิกคำขอแล้ว'); go('dashboard.php');
    } elseif ($a === 'update' && ($edit = $own($id))) {
        [$d, $err] = request_input();
        if (!$err) {
            run('UPDATE requests SET name=?,phone=?,email=?,waste_type_id=?,est_kg=?,method=?,pickup_date=?,address=?,note=? WHERE id=?', [...array_values($d), $id]);
            flash('บันทึกการแก้ไขแล้ว'); go('dashboard.php');
        }
    } elseif ($a === 'profile') {
        $name = post('name'); $phone = phone_clean(post('phone'));
        if (mb_strlen($name) < 2 || !valid_phone($phone)) flash('ชื่อหรือเบอร์โทรไม่ถูกต้อง', 'bad');
        else { run('UPDATE users SET name=?,phone=? WHERE id=?', [$name, $phone, $u['id']]); flash('บันทึกข้อมูลแล้ว'); }
        go('dashboard.php');
    } elseif ($a === 'redeem') {
        db()->beginTransaction();
        $r = row('SELECT * FROM rewards WHERE id=?', [$id]);
        $ok = $r
            && run('UPDATE rewards SET stock=stock-1 WHERE id=? AND stock>0', [$id])->rowCount()
            && run('UPDATE users SET points=points-? WHERE id=? AND points>=?', [$r['cost'], $u['id'], $r['cost']])->rowCount();
        if ($ok) {
            run('INSERT INTO redemptions(user_id,reward_id,cost) VALUES(?,?,?)', [$u['id'], $id, $r['cost']]);
            db()->commit(); flash('แลก ' . $r['name'] . ' สำเร็จ รอรับของจากทีมงาน');
        } else { db()->rollBack(); flash('แต้มไม่พอหรือของหมด', 'bad'); }
        go('dashboard.php');
    }
} elseif (isset($_GET['edit'])) {
    $edit = $own((int)$_GET['edit']); $d = $edit ?? [];
}

$reqs = rows('SELECT r.*, w.name waste FROM requests r JOIN waste_types w ON w.id=r.waste_type_id WHERE user_id=? ORDER BY r.id DESC', [$u['id']]);
$reds = rows('SELECT d.*, r.name FROM redemptions d JOIN rewards r ON r.id=d.reward_id WHERE user_id=? ORDER BY d.id DESC', [$u['id']]);
$kg = row("SELECT COALESCE(SUM(actual_kg),0) kg FROM requests WHERE user_id=? AND status='approved'", [$u['id']])['kg'];
page_top('บัญชีของฉัน');
?>
<section><div class="wrap">
<h1>สวัสดี <?= e($u['name']) ?></h1>
<div class="tiles"><p><b><?= number_format($u['points']) ?></b>แต้มคงเหลือ</p><p><b><?= number_format((float)$kg, 1) ?></b>กก. ที่คุณช่วยรีไซเคิล</p></div>

<?php if ($edit): ?>
<div class="box"><h2>แก้ไขคำขอ #<?= $edit['id'] ?></h2>
<form method="post" class="grid"><?= csrf() ?><input type="hidden" name="action" value="update"><input type="hidden" name="id" value="<?= $edit['id'] ?>">
<?php request_fields($d, $err) ?><button class="btn">บันทึก</button><a class="btn ghost" href="dashboard.php">ยกเลิก</a></form></div>
<?php endif ?>

<h2>รายการส่งขยะ</h2>
<div class="table"><table><tr><th>#</th><th>วันที่</th><th>ประเภท</th><th>กก.</th><th>สถานะ</th><th>แต้ม</th><th>จัดการ</th></tr>
<?php foreach ($reqs as $r): ?><tr><td><?= $r['id'] ?></td><td><?= e($r['pickup_date']) ?></td><td><?= e($r['waste']) ?></td><td><?= e($r['actual_kg'] ?? $r['est_kg']) ?></td>
<td><span class="tag <?= $r['status'] ?>"><?= STATUS[$r['status']] ?></span></td><td><?= $r['points_awarded'] ?></td>
<td><?php if ($r['status'] === 'pending'): ?><a href="?edit=<?= $r['id'] ?>">แก้ไข</a>
<form method="post" data-confirm="ยกเลิกคำขอนี้?"><?= csrf() ?><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= $r['id'] ?>"><button class="link danger">ลบ</button></form><?php endif ?></td></tr><?php endforeach ?>
<?php if (!$reqs): ?><tr><td colspan="7">ยังไม่มีรายการ <a href="index.php#book">นัดส่งขยะครั้งแรก</a></td></tr><?php endif ?>
</table></div>

<h2 id="redeem">แลกรางวัล</h2><div class="cards">
<?php foreach (rows('SELECT * FROM rewards ORDER BY cost') as $r): $can = $u['points'] >= $r['cost'] && $r['stock'] > 0; ?>
<article class="card"><?= icon($r['icon']) ?><h3><?= e($r['name']) ?></h3><strong><?= $r['cost'] ?> แต้ม · เหลือ <?= $r['stock'] ?></strong>
<form method="post" data-confirm="ยืนยันการแลกรางวัล?"><?= csrf() ?><input type="hidden" name="action" value="redeem"><input type="hidden" name="id" value="<?= $r['id'] ?>">
<button class="btn" <?= $can ? '' : 'disabled' ?>><?= $can ? 'แลกเลย' : ($r['stock'] ? 'แต้มไม่พอ' : 'ของหมด') ?></button></form></article>
<?php endforeach ?></div>

<?php if ($reds): ?><h2>ประวัติการแลก</h2><div class="table"><table><tr><th>วันที่</th><th>รางวัล</th><th>แต้ม</th><th>สถานะ</th></tr>
<?php foreach ($reds as $r): ?><tr><td><?= e($r['created_at']) ?></td><td><?= e($r['name']) ?></td><td><?= $r['cost'] ?></td><td><?= STATUS[$r['status']] ?></td></tr><?php endforeach ?></table></div><?php endif ?>

<h2>ข้อมูลส่วนตัว</h2><form method="post" class="grid box"><?= csrf() ?><input type="hidden" name="action" value="profile">
<label>ชื่อ<input name="name" required value="<?= e($u['name']) ?>"></label><label>เบอร์โทร<input name="phone" type="tel" data-phone required value="<?= e($u['phone']) ?>"><small class="err"></small></label><button class="btn">บันทึก</button></form>
</div></section>
<?php page_bottom();

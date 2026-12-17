<?php
session_start(['cookie_samesite'=>'Lax','cookie_httponly'=>true]);
header('Content-Type: application/json; charset=utf-8');
$db = new PDO('sqlite:'.__DIR__.'/savebite.db');
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$db->exec("CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,pass TEXT,role TEXT);
CREATE TABLE IF NOT EXISTS menus(id INTEGER PRIMARY KEY,icon TEXT,name TEXT,detail TEXT,price REAL,kg REAL);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,user_id INT,menu_id INT,name TEXT,phone TEXT,email TEXT,pickup TEXT,qty INT,status TEXT DEFAULT 'รอรับ')");
function q($sql,$p=[]){global $db;$s=$db->prepare($sql);$s->execute($p);return $s;}
function out($d){echo json_encode($d,JSON_UNESCAPED_UNICODE);exit;}
function fail($m){http_response_code(400);out(['error'=>$m]);}
if(!q("SELECT COUNT(*) c FROM users")->fetch()['c']){
  q("INSERT INTO users(name,email,pass,role) VALUES('Admin','admin@savebite.com',?,'admin')",[password_hash('admin1234',PASSWORD_DEFAULT)]);
  foreach([['🥐','กล่องเบเกอรี่เซฟ','ขนมอบประจำวันที่ยังอร่อย ลดราคาก่อนปิดร้าน',59,0.4],
    ['🍱','ข้าวกล่องผักตกเกรด','ผักรูปทรงไม่สวยจากเกษตรกร ปรุงสดใหม่',69,0.3],
    ['🥤','สมูทตี้ผลไม้สุกงอม','ผลไม้สุกจัด หวานธรรมชาติ',45,0.25]] as $m)
    q("INSERT INTO menus(icon,name,detail,price,kg) VALUES(?,?,?,?,?)",$m);
}
$in = json_decode(file_get_contents('php://input'),true) ?: [];
$a = $_GET['a'] ?? '';
$u = isset($_SESSION['uid']) ? q("SELECT id,name,email,role FROM users WHERE id=?",[$_SESSION['uid']])->fetch() : false;
if($a!=='data' && ($_SERVER['REQUEST_METHOD']!=='POST' || stripos($_SERVER['CONTENT_TYPE']??'','application/json')!==0)) fail('คำขอไม่ถูกต้อง');
function v($k){global $in;return trim((string)($in[$k]??''));}
function need($admin=false){global $u;if(!$u)fail('กรุณาเข้าสู่ระบบก่อน');if($admin&&$u['role']!=='admin')fail('เฉพาะแอดมิน');}
function qty(){$n=(int)v('qty');if($n<1||$n>20)fail('จำนวนต้องเป็น 1-20');return $n;}
switch($a){
case 'data':
  $sql="SELECT o.*,m.name menu,m.price FROM orders o JOIN menus m ON m.id=o.menu_id";
  $orders=!$u?[]:($u['role']==='admin'?q("$sql ORDER BY o.id DESC"):q("$sql WHERE user_id=? ORDER BY o.id DESC",[$u['id']]))->fetchAll();
  out(['user'=>$u?:null,'menus'=>q("SELECT * FROM menus")->fetchAll(),'orders'=>$orders,
    'users'=>$u&&$u['role']==='admin'?q("SELECT id,name,email,role FROM users")->fetchAll():[],
    'saved'=>q("SELECT COALESCE(SUM(o.qty*m.kg),0) k FROM orders o JOIN menus m ON m.id=o.menu_id")->fetch()['k']]);
case 'register':
  if(!v('name')||!filter_var(v('email'),FILTER_VALIDATE_EMAIL)||strlen(v('password'))<8) fail('กรอกชื่อ อีเมลให้ถูกต้อง และรหัสผ่าน 8 ตัวขึ้นไป');
  if(q("SELECT 1 FROM users WHERE email=?",[v('email')])->fetch()) fail('อีเมลนี้ถูกใช้แล้ว');
  q("INSERT INTO users(name,email,pass,role) VALUES(?,?,?,'user')",[v('name'),v('email'),password_hash(v('password'),PASSWORD_DEFAULT)]);
case 'login':
  $r=q("SELECT * FROM users WHERE email=?",[v('email')])->fetch();
  if(!$r||!password_verify(v('password'),$r['pass'])) fail('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
  session_regenerate_id(true);$_SESSION['uid']=$r['id'];break;
case 'logout': session_destroy();break;
case 'order':
  need();
  if(!v('name')||!preg_match('/^0\d{9}$/',v('phone'))||!filter_var(v('email'),FILTER_VALIDATE_EMAIL)||v('pickup')<date('Y-m-d')) fail('ตรวจสอบชื่อ เบอร์โทร อีเมล และวันที่รับ');
  if(!q("SELECT 1 FROM menus WHERE id=?",[v('menu_id')])->fetch()) fail('ไม่พบเมนู');
  q("INSERT INTO orders(user_id,menu_id,name,phone,email,pickup,qty) VALUES(?,?,?,?,?,?,?)",[$u['id'],v('menu_id'),v('name'),v('phone'),v('email'),v('pickup'),qty()]);break;
case 'order_edit': need();q("UPDATE orders SET qty=? WHERE id=? AND (user_id=? OR ?='admin')",[qty(),v('id'),$u['id'],$u['role']]);break;
case 'order_done': need(true);q("UPDATE orders SET status='รับแล้ว' WHERE id=?",[v('id')]);break;
case 'order_del': need();q("DELETE FROM orders WHERE id=? AND (user_id=? OR ?='admin')",[v('id'),$u['id'],$u['role']]);break;
case 'menu_save':
  need(true);
  if(!v('name')||(float)v('price')<=0||(float)v('kg')<=0) fail('กรอกชื่อ ราคา และน้ำหนักให้ถูกต้อง');
  $p=[v('icon')?:'🍽️',v('name'),v('detail'),(float)v('price'),(float)v('kg')];
  if(v('id')) q("UPDATE menus SET icon=?,name=?,detail=?,price=?,kg=? WHERE id=?",[...$p,v('id')]);
  else q("INSERT INTO menus(icon,name,detail,price,kg) VALUES(?,?,?,?,?)",$p);
  break;
case 'menu_del':
  need(true);
  if(q("SELECT 1 FROM orders WHERE menu_id=?",[v('id')])->fetch()) fail('เมนูนี้มีคำสั่งซื้อ ลบคำสั่งซื้อก่อน');
  q("DELETE FROM menus WHERE id=?",[v('id')]);break;
case 'user_del': need(true);q("DELETE FROM orders WHERE user_id=? AND user_id<>?",[v('id'),$u['id']]);q("DELETE FROM users WHERE id=? AND role<>'admin'",[v('id')]);break;
default: fail('ไม่พบคำสั่ง');
}
out(['ok'=>true]);

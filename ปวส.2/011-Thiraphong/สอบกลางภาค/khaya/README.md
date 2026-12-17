# ขยะมีแต้ม (PHP + SQLite)

## วิธีรัน
- XAMPP: วางโฟลเดอร์ `khaya` ใน `htdocs` เปิด Apache แล้วเข้า http://localhost/khaya/
- หรือในโฟลเดอร์โปรเจกต์: `php -S localhost:8000 router.php`

ต้องใช้ PHP 8.1 ขึ้นไป และเปิดส่วนขยาย pdo_sqlite กับ mbstring
ฐานข้อมูล `data/app.sqlite` ถูกสร้างพร้อมข้อมูลตัวอย่างเมื่อเปิดครั้งแรก (ลบไฟล์เพื่อรีเซ็ต)

## บัญชีสาธิต (เปลี่ยนรหัสก่อนใช้งานจริง)
- แอดมิน: admin@example.com / admin1234
- สมาชิก: user@example.com / user1234

## โครงสร้าง
- index.php หน้าหลักและฟอร์ม, success.php หน้าสรุป
- register.php / login.php / logout.php ระบบสมาชิก
- dashboard.php ผู้ใช้: ดู แก้ไข ลบคำขอ และแลกรางวัล
- admin.php แอดมิน: ตรวจรับขยะ, เพิ่ม ลบ แก้ไข ประเภทขยะ รางวัล สมาชิก
- lib/schema.sql โครงสร้างฐานข้อมูล: users, waste_types, rewards, requests, redemptions

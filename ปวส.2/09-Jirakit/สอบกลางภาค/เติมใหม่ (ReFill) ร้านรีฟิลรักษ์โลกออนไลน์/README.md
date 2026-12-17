# เติมใหม่ (ReFill) – ร้านรีฟิลรักษ์โลก
โครงงานสอบกลางภาค วิชาการพัฒนาไฮบริดแอปพลิเคชัน (ปวส.2 เทคโนโลยีสารสนเทศ)

## วิธีรัน (VS Code)
1. ติดตั้ง Node.js เวอร์ชัน 18 ขึ้นไป (https://nodejs.org)
2. เปิดโฟลเดอร์ `สอบกลางภาค` ใน VS Code แล้วเปิด Terminal (Ctrl + `)
3. รันคำสั่ง
   ```
   npm install
   npm start
   ```
4. เปิดเบราว์เซอร์ไปที่ http://localhost:3000

ฐานข้อมูล `refill.db` จะถูกสร้างและใส่ข้อมูลตัวอย่างให้อัตโนมัติเมื่อรันครั้งแรก
(ลบไฟล์ `refill.db` แล้วรันใหม่ถ้าต้องการรีเซ็ตข้อมูล)

## บัญชีทดลอง
| บทบาท | อีเมล | รหัสผ่าน |
|---|---|---|
| แอดมิน | admin@refill.test | admin1234 |
| สมาชิก | demo@refill.test | demo1234 |

## โครงสร้างโปรเจกต์
```
server.js          เซิร์ฟเวอร์ Express + API ทั้งหมด
db.js              สร้างตาราง SQLite + ข้อมูลตั้งต้น
public/
  index.html       หน้าแรก: Navbar, Hero, สินค้า, ผลกระทบ, ฟอร์มสั่งซื้อ, Footer
  login.html       เข้าสู่ระบบ / สมัครสมาชิก
  account.html     โปรไฟล์ ประวัติออเดอร์ ยกเลิกออเดอร์ (สมาชิก)
  admin.html       จัดการสินค้า ออเดอร์ สมาชิก (แอดมิน)
  css/style.css    สไตล์ทั้งเว็บไซต์ (Responsive)
  js/              สคริปต์ของแต่ละหน้า
  img/             ภาพสินค้า (SVG)
docs/              BMC, Design Thinking, บันทึกการใช้ AI
```

## ฐานข้อมูล
- `users` (id, name, email, password_hash, role, points, created_at)
- `products` (id, name, description, price, image, stock, plastic_saved)
- `orders` (id, user_id, product_id, product_name, quantity, total, customer_name, email, phone, address, status, created_at)

## ฟีเจอร์ตามโจทย์
| ข้อกำหนด | ไฟล์ / ตำแหน่ง |
|---|---|
| Navbar (โลโก้, 4 เมนู, แฮมเบอร์เกอร์, ปุ่ม CTA) | ส่วนบนของทุกหน้า |
| Hero (Value Proposition, กราฟิก, CTA) | `index.html` #home |
| การ์ดสินค้า 3+ รายการ + สถิติผลกระทบ | `index.html` #products, #impact (ดึงจากฐานข้อมูล) |
| ฟอร์ม 6 ช่อง + Validation + ข้อความยืนยัน | `index.html` #order, `js/index.js` |
| Footer (แบรนด์ ติดต่อ ลิงก์ โซเชียล ลิขสิทธิ์ พันธกิจ) | ท้ายทุกหน้า |
| ระบบสมาชิก แอดมิน/ยูสเซอร์ เพิ่ม ลบ แก้ไข | `login.html`, `account.html`, `admin.html` |

## ส่งงาน
สร้างโฟลเดอร์ "สอบกลางภาค" ใน GitHub แล้ว push ไฟล์ทั้งหมด (ไม่ต้องอัปโหลด `node_modules` เพราะมี `.gitignore` แล้ว)

# วิธีรันโปรเจกต์ EcoLoop (แก้ปัญหาเปิดไฟล์ .jsp แล้วขึ้นเป็นโค้ด)

สาเหตุที่เปิด `index.jsp` แล้วแสดงเป็นโค้ด `<%@ page ... %>` ดิบๆ เป็นเพราะเบราว์เซอร์ไม่ได้รันผ่าน **Servlet/JSP Container** (เช่น Apache Tomcat) หรือเปิดไฟล์ `.jsp` โดยตรงผ่าน `file:///` / Live Server

โปรเจกต์นี้ใช้ **Jakarta Servlet 6.0 (`jakarta.servlet.*`)** ซึ่งต้องรันบน **Apache Tomcat 10.1 ขึ้นไป** (ใช้กับ Tomcat 9 หรือเก่ากว่าไม่ได้) และ **Java 17+**

## ขั้นตอนการติดตั้งและรัน

1. **เตรียมฐานข้อมูล MySQL**
   - สร้างฐานข้อมูลและตารางโดยนำเข้าไฟล์ `database.sql`
   - แก้ไขไฟล์ `src/main/resources/db.properties` ให้ตรงกับชื่อผู้ใช้และรหัสผ่าน MySQL ของเครื่องคุณ

2. **Build โปรเจกต์ด้วย Maven**
   เปิด Terminal ในโฟลเดอร์ `ecoloop/` แล้วรัน:
   ```bash
   mvn clean package
   ```
   จะได้ไฟล์ `target/ecoloop.war`

3. **Deploy ลง Apache Tomcat 10.1+**
   - คัดลอกไฟล์ `target/ecoloop.war` ไปวางในโฟลเดอร์ `webapps/` ของ Tomcat
   - สั่งรัน Tomcat (`bin/startup.bat` บน Windows หรือ `bin/startup.sh` บน macOS/Linux)
   - เปิดเบราว์เซอร์แล้วเข้าที่:
     ```
     http://localhost:8080/ecoloop/
     ```
   *(ห้ามดับเบิลคลิกเปิดไฟล์ `.jsp` จากโฟลเดอร์ตรงๆ และห้ามรันด้วย Live Server ของ VS Code)*

## หมายเหตุเกี่ยวกับโครงสร้างโค้ด
- ใน `pom.xml` และ `WEB-INF/web.xml` ปรับให้รองรับ **Jakarta EE 10 / Tomcat 10.1+** เรียบร้อยแล้ว
- การเข้าหน้าแรกผ่าน `http://localhost:8080/ecoloop/` จะวิ่งผ่าน `HomeServlet` ซึ่งดึงข้อมูลจากฐานข้อมูลแล้วส่งต่อไปยัง `index.jsp`

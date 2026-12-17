const express = require('express');
const session = require('express-session');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const db = new Database(path.join(__dirname, 'greenpoint.db'));
const PORT = process.env.PORT || 3000;

db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', points INTEGER NOT NULL DEFAULT 0,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS waste_types (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, price REAL NOT NULL,
 unit TEXT NOT NULL DEFAULT 'กก.', description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS submissions (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, waste_type_id INTEGER NOT NULL,
 weight REAL NOT NULL, address TEXT NOT NULL, note TEXT DEFAULT '',
 status TEXT NOT NULL DEFAULT 'รอตรวจสอบ', points_awarded INTEGER DEFAULT 0,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(waste_type_id) REFERENCES waste_types(id)
);
`);
const count = db.prepare('SELECT COUNT(*) n FROM waste_types').get().n;
if (!count) {
 const ins = db.prepare('INSERT INTO waste_types(name,price,unit,description) VALUES(?,?,?,?)');
 [['ขวดพลาสติก PET',5,'กก.','ขวดน้ำพลาสติกใส แยกฝาและฉลาก'],['กระดาษลัง',3,'กก.','กล่องกระดาษแห้ง พับให้เรียบร้อย'],['กระป๋องอะลูมิเนียม',35,'กก.','กระป๋องเครื่องดื่ม บีบให้แบนได้']].forEach(x=>ins.run(...x));
}
const admin = db.prepare('SELECT id FROM users WHERE email=?').get('admin@greenpoint.local');
if (!admin) db.prepare('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)')
 .run('ผู้ดูแลระบบ','admin@greenpoint.local',bcrypt.hashSync('Admin1234!',10),'admin');

app.use(express.json());
app.use(session({secret:process.env.SESSION_SECRET || 'greenpoint-development-secret-change-me',
 resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:'lax'}}));
app.use(express.static(path.join(__dirname,'public')));

function auth(req,res,next){ if(!req.session.user) return res.status(401).json({error:'กรุณาเข้าสู่ระบบ'}); next(); }
function adminOnly(req,res,next){ if(!req.session.user || req.session.user.role!=='admin') return res.status(403).json({error:'เฉพาะผู้ดูแลระบบ'}); next(); }
const publicUser = u => ({id:u.id,name:u.name,email:u.email,role:u.role,points:u.points});

app.post('/api/register',(req,res)=>{
 const {name,email,password}=req.body||{};
 if(!name||!email||!password||password.length<8) return res.status(400).json({error:'กรอกข้อมูลให้ครบ และรหัสผ่านอย่างน้อย 8 ตัวอักษร'});
 try {
  const info=db.prepare('INSERT INTO users(name,email,password) VALUES(?,?,?)').run(name.trim(),email.toLowerCase().trim(),bcrypt.hashSync(password,10));
  const u=db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
  req.session.user=publicUser(u); res.json({user:req.session.user});
 } catch(e){res.status(409).json({error:'อีเมลนี้ถูกใช้งานแล้ว'});}
});
app.post('/api/login',(req,res)=>{
 const {email,password}=req.body||{};
 const u=db.prepare('SELECT * FROM users WHERE email=?').get((email||'').toLowerCase().trim());
 if(!u||!bcrypt.compareSync(password||'',u.password)) return res.status(401).json({error:'อีเมลหรือรหัสผ่านไม่ถูกต้อง'});
 req.session.user=publicUser(u);res.json({user:req.session.user});
});
app.post('/api/logout',(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get('/api/me',(req,res)=>res.json({user:req.session.user||null}));
app.get('/api/waste',(req,res)=>res.json(db.prepare('SELECT * FROM waste_types ORDER BY id').all()));
app.post('/api/submissions',auth,(req,res)=>{
 const {waste_type_id,weight,address,note}=req.body||{};
 if(!waste_type_id||!Number.isFinite(Number(weight))||Number(weight)<=0||!address) return res.status(400).json({error:'กรุณากรอกประเภทขยะ น้ำหนัก และที่อยู่ให้ถูกต้อง'});
 const type=db.prepare('SELECT id FROM waste_types WHERE id=?').get(waste_type_id);
 if(!type) return res.status(400).json({error:'ไม่พบประเภทขยะ'});
 const info=db.prepare('INSERT INTO submissions(user_id,waste_type_id,weight,address,note) VALUES(?,?,?,?,?)')
 .run(req.session.user.id,waste_type_id,Number(weight),address.trim(),note||'');
 res.json({ok:true,id:info.lastInsertRowid,message:'ส่งคำขอเรียบร้อย รอเจ้าหน้าที่ตรวจสอบ'});
});
app.get('/api/my-submissions',auth,(req,res)=>res.json(db.prepare(`
 SELECT s.*,w.name waste_name,w.price FROM submissions s JOIN waste_types w ON w.id=s.waste_type_id
 WHERE s.user_id=? ORDER BY s.id DESC`).all(req.session.user.id)));
app.get('/api/admin/summary',adminOnly,(req,res)=>res.json({
 users:db.prepare("SELECT COUNT(*) n FROM users WHERE role='user'").get().n,
 pending:db.prepare("SELECT COUNT(*) n FROM submissions WHERE status='รอตรวจสอบ'").get().n,
 total:db.prepare("SELECT COUNT(*) n FROM submissions").get().n
}));
app.get('/api/admin/users',adminOnly,(req,res)=>res.json(db.prepare('SELECT id,name,email,role,points,created_at FROM users ORDER BY id DESC').all()));
app.delete('/api/admin/users/:id',adminOnly,(req,res)=>{
 if(Number(req.params.id)===req.session.user.id) return res.status(400).json({error:'ไม่สามารถลบบัญชีที่กำลังใช้งาน'});
 db.prepare('DELETE FROM users WHERE id=? AND role != ?').run(req.params.id,'admin');res.json({ok:true});
});
app.get('/api/admin/submissions',adminOnly,(req,res)=>res.json(db.prepare(`
 SELECT s.*,u.name user_name,u.email,w.name waste_name FROM submissions s
 JOIN users u ON u.id=s.user_id JOIN waste_types w ON w.id=s.waste_type_id ORDER BY s.id DESC`).all()));
app.patch('/api/admin/submissions/:id',adminOnly,(req,res)=>{
 const {status,points}=req.body||{};
 if(!['รอตรวจสอบ','อนุมัติ','ปฏิเสธ'].includes(status)) return res.status(400).json({error:'สถานะไม่ถูกต้อง'});
 const s=db.prepare('SELECT * FROM submissions WHERE id=?').get(req.params.id);
 if(!s) return res.status(404).json({error:'ไม่พบรายการ'});
 const pts=status==='อนุมัติ'?Math.max(0,Math.floor(Number(points)||0)):0;
 const tx=db.transaction(()=>{
  if(s.status==='อนุมัติ') db.prepare('UPDATE users SET points=MAX(0,points-?) WHERE id=?').run(s.points_awarded,s.user_id);
  if(status==='อนุมัติ') db.prepare('UPDATE users SET points=points+? WHERE id=?').run(pts,s.user_id);
  db.prepare('UPDATE submissions SET status=?,points_awarded=? WHERE id=?').run(status,pts,s.id);
 });tx();res.json({ok:true});
});
app.post('/api/admin/waste',adminOnly,(req,res)=>{
 const {name,price,unit,description}=req.body||{};
 if(!name||!Number.isFinite(Number(price))||Number(price)<0||!description) return res.status(400).json({error:'กรอกข้อมูลประเภทขยะให้ครบ'});
 const info=db.prepare('INSERT INTO waste_types(name,price,unit,description) VALUES(?,?,?,?)').run(name,Number(price),unit||'กก.',description);
 res.json({id:info.lastInsertRowid});
});
app.put('/api/admin/waste/:id',adminOnly,(req,res)=>{
 const {name,price,unit,description}=req.body||{};
 db.prepare('UPDATE waste_types SET name=?,price=?,unit=?,description=? WHERE id=?').run(name,Number(price),unit||'กก.',description,req.params.id);res.json({ok:true});
});
app.delete('/api/admin/waste/:id',adminOnly,(req,res)=>{db.prepare('DELETE FROM waste_types WHERE id=?').run(req.params.id);res.json({ok:true});});
app.listen(PORT,()=>console.log(`GreenPoint running at http://localhost:${PORT}`));

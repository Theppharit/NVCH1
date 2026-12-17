import sqlite3, os, re
from functools import wraps
from flask import Flask, g, render_template, request, redirect, url_for, session, flash, abort
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = "econest-midterm-secret"
DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "econest.db")

def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB); g.db.row_factory = sqlite3.Row
    return g.db

@app.teardown_appcontext
def close_db(e=None):
    d = g.pop("db", None)
    if d: d.close()

def init_db():
    c = sqlite3.connect(DB)
    c.executescript("""
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE, email TEXT, password TEXT, role TEXT DEFAULT 'user');
    CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT, description TEXT, price REAL, emoji TEXT, waste_kg REAL);
    CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, email TEXT, phone TEXT,
      product_id INTEGER, qty INTEGER, address TEXT, status TEXT DEFAULT 'รอดำเนินการ', created TEXT DEFAULT CURRENT_TIMESTAMP);
    """)
    if not c.execute("SELECT 1 FROM users").fetchone():
        c.execute("INSERT INTO users(username,email,password,role) VALUES('admin','admin@econest.th',?,'admin')", (generate_password_hash("admin1234"),))
        c.executemany("INSERT INTO products(name,description,price,emoji,waste_kg) VALUES(?,?,?,?,?)", [
            ("แปรงสีฟันไม้ไผ่ (แพ็ก 4)", "ด้ามไม้ไผ่ย่อยสลายได้ แทนแปรงพลาสติก", 120, "🪥", 0.2),
            ("ถุงผ้าออร์แกนิก", "ใช้ซ้ำได้นับร้อยครั้ง ลดถุงพลาสติก", 150, "👜", 1.5),
            ("หลอดสเตนเลส + แปรงล้าง", "ชุดหลอดพกพา ใช้แทนหลอดพลาสติกแบบครั้งเดียว", 89, "🥤", 0.5),
            ("สบู่ก้อนธรรมชาติ", "ไร้บรรจุภัณฑ์พลาสติก กลิ่นตะไคร้", 79, "🧼", 0.3)])
    c.commit(); c.close()

def login_required(f):
    @wraps(f)
    def w(*a, **k):
        if "uid" not in session:
            flash("กรุณาเข้าสู่ระบบก่อน", "err"); return redirect(url_for("login"))
        return f(*a, **k)
    return w

def admin_required(f):
    @wraps(f)
    @login_required
    def w(*a, **k):
        if session.get("role") != "admin": abort(403)
        return f(*a, **k)
    return w

@app.route("/")
def index():
    products = db().execute("SELECT * FROM products").fetchall()
    s = db().execute("SELECT COALESCE(SUM(o.qty*p.waste_kg),0) kg, COUNT(*) n FROM orders o JOIN products p ON p.id=o.product_id").fetchone()
    return render_template("index.html", products=products, kg=round(s["kg"], 1), n=s["n"])

@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        u, e, p = (request.form.get(k, "").strip() for k in ("username", "email", "password"))
        if len(u) < 3 or not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", e) or len(p) < 6:
            flash("กรอกข้อมูลไม่ถูกต้อง (ชื่อผู้ใช้ ≥3, อีเมลถูกต้อง, รหัสผ่าน ≥6 ตัว)", "err")
        elif db().execute("SELECT 1 FROM users WHERE username=?", (u,)).fetchone():
            flash("ชื่อผู้ใช้นี้ถูกใช้แล้ว", "err")
        else:
            db().execute("INSERT INTO users(username,email,password) VALUES(?,?,?)", (u, e, generate_password_hash(p)))
            db().commit(); flash("สมัครสมาชิกสำเร็จ กรุณาเข้าสู่ระบบ", "ok"); return redirect(url_for("login"))
    return render_template("auth.html", mode="register")

@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        u = db().execute("SELECT * FROM users WHERE username=?", (request.form.get("username", ""),)).fetchone()
        if u and check_password_hash(u["password"], request.form.get("password", "")):
            session.update(uid=u["id"], username=u["username"], role=u["role"])
            return redirect(url_for("admin" if u["role"] == "admin" else "index"))
        flash("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง", "err")
    return render_template("auth.html", mode="login")

@app.route("/logout")
def logout():
    session.clear(); return redirect(url_for("index"))

@app.route("/order", methods=["POST"])
def order():
    f = {k: request.form.get(k, "").strip() for k in ("name", "email", "phone", "product_id", "qty", "address")}
    err = None
    if not all(f.values()): err = "กรุณากรอกข้อมูลให้ครบทุกช่อง"
    elif not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", f["email"]): err = "รูปแบบอีเมลไม่ถูกต้อง"
    elif not re.match(r"^0\d{8,9}$", f["phone"]): err = "เบอร์โทรต้องเป็นตัวเลข 9-10 หลักขึ้นต้นด้วย 0"
    elif not f["qty"].isdigit() or not 1 <= int(f["qty"]) <= 99: err = "จำนวนต้องอยู่ระหว่าง 1-99"
    if err:
        flash(err, "err"); return redirect(url_for("index") + "#order")
    db().execute("INSERT INTO orders(user_id,name,email,phone,product_id,qty,address) VALUES(?,?,?,?,?,?,?)",
                 (session.get("uid"), f["name"], f["email"], f["phone"], f["product_id"], int(f["qty"]), f["address"]))
    db().commit(); flash("✅ ส่งคำสั่งซื้อสำเร็จ! ขอบคุณที่ร่วมรักษ์โลกกับเรา เราจะติดต่อกลับทางอีเมล", "ok")
    return redirect(url_for("index") + "#order")

ORDER_Q = "SELECT o.*, p.name pname, p.price*o.qty total FROM orders o LEFT JOIN products p ON p.id=o.product_id "

@app.route("/my-orders")
@login_required
def my_orders():
    rows = db().execute(ORDER_Q + "WHERE o.user_id=? ORDER BY o.id DESC", (session["uid"],)).fetchall()
    return render_template("orders.html", orders=rows)

@app.route("/admin")
@admin_required
def admin():
    d = db(); edit = request.args.get("edit")
    return render_template("admin.html", products=d.execute("SELECT * FROM products").fetchall(),
        orders=d.execute(ORDER_Q + "ORDER BY o.id DESC").fetchall(), users=d.execute("SELECT * FROM users").fetchall(),
        edit=d.execute("SELECT * FROM products WHERE id=?", (edit,)).fetchone() if edit else None)

@app.route("/admin/product", methods=["POST"])
@admin_required
def product_save():
    f = request.form
    try: vals = (f["name"].strip(), f["description"].strip(), float(f["price"]), f["emoji"].strip() or "🌱", float(f["waste_kg"]))
    except (KeyError, ValueError): flash("ข้อมูลสินค้าไม่ถูกต้อง", "err"); return redirect(url_for("admin"))
    if f.get("id"): db().execute("UPDATE products SET name=?,description=?,price=?,emoji=?,waste_kg=? WHERE id=?", vals + (f["id"],))
    else: db().execute("INSERT INTO products(name,description,price,emoji,waste_kg) VALUES(?,?,?,?,?)", vals)
    db().commit(); flash("บันทึกสินค้าแล้ว", "ok"); return redirect(url_for("admin"))

@app.route("/admin/product/<int:i>/delete", methods=["POST"])
@admin_required
def product_delete(i):
    db().execute("DELETE FROM products WHERE id=?", (i,)); db().commit(); flash("ลบสินค้าแล้ว", "ok"); return redirect(url_for("admin"))

@app.route("/admin/order/<int:i>", methods=["POST"])
@admin_required
def order_update(i):
    if request.form.get("action") == "delete": db().execute("DELETE FROM orders WHERE id=?", (i,))
    else: db().execute("UPDATE orders SET status=? WHERE id=?", (request.form.get("status"), i))
    db().commit(); return redirect(url_for("admin") + "#orders")

@app.route("/admin/user/<int:i>/delete", methods=["POST"])
@admin_required
def user_delete(i):
    if i != session["uid"]: db().execute("DELETE FROM users WHERE id=?", (i,)); db().commit()
    return redirect(url_for("admin") + "#users")

init_db()
if __name__ == "__main__":
    app.run(debug=True)

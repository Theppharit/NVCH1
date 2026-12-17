<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.util.*, java.text.DecimalFormat, java.time.LocalDate, java.time.ZoneId" %>
<%!
    /* ป้องกัน XSS เมื่อแสดงข้อมูลจากฐานข้อมูล */
    private String esc(Object value) {
        if (value == null) return "";
        return value.toString()
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    private Map<String, Object> service(String title, String description, double price, String imageUrl) {
        Map<String, Object> item = new HashMap<String, Object>();
        item.put("title", title);
        item.put("description", description);
        item.put("price_per_kg", price);
        item.put("image_url", imageUrl);
        return item;
    }
%>
<%
    String ctx = request.getContextPath();

    /*
     * ถ้า Servlet ส่ง attribute "services" (List<Map> ชื่อคีย์ตรงกับคอลัมน์ในตาราง) มา จะใช้ข้อมูลจาก Database
     * ถ้ายังไม่มี จะแสดงข้อมูลตัวอย่างด้านล่าง
     */
    List<?> services = (List<?>) request.getAttribute("services");
    if (services == null) {
        services = Arrays.asList(
            service("ขวดพลาสติก PET ใส", "ขวดน้ำดื่มล้างสะอาด แยกฝาและฉลากก่อนส่ง", 9.00,
                    "https://images.unsplash.com/photo-1721622248651-6189e9663ab1?auto=format&fit=crop&w=800&q=70"),
            service("กระป๋องอะลูมิเนียม", "กระป๋องเครื่องดื่ม เทน้ำออกให้หมด", 50.00,
                    "https://images.unsplash.com/photo-1561503412-852800622772?auto=format&fit=crop&w=800&q=70"),
            service("กระดาษลัง", "กล่องพัสดุแห้ง แกะเทปและพับให้แบน", 2.50,
                    "https://images.unsplash.com/photo-1514792368985-f80e9d482a02?auto=format&fit=crop&w=800&q=70")
        );
    }

    DecimalFormat money = new DecimalFormat("#,##0.00");
    String bookingResult = request.getParameter("booking");
    String minDate = LocalDate.now(ZoneId.of("Asia/Bangkok")).plusDays(1).toString();
    int year = LocalDate.now(ZoneId.of("Asia/Bangkok")).getYear() + 543;
%>
<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="EcoLoop แพลตฟอร์มรับซื้อขยะรีไซเคิลและแลกขยะเป็นแต้ม">
    <title>EcoLoop | แยกง่าย ได้แต้ม</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700&family=Sarabun:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
    <link rel="stylesheet" href="<%= ctx %>/css/style.css">
</head>
<body>

<a class="skip-link" href="#main">ข้ามไปยังเนื้อหา</a>

<!-- 1. Navbar -->
<header class="navbar" id="navbar">
    <nav class="container navbar__inner" aria-label="เมนูหลัก">
        <a href="#home" class="logo">
            <span class="logo__mark"><i class="fa-solid fa-recycle" aria-hidden="true"></i></span>
            EcoLoop
        </a>

        <button type="button" class="hamburger" id="hamburger"
                aria-label="เปิดหรือปิดเมนู" aria-controls="navMenu" aria-expanded="false">
            <span></span><span></span><span></span>
        </button>

        <div class="navbar__menu" id="navMenu">
            <ul class="nav-links">
                <li><a href="#home">หน้าแรก</a></li>
                <li><a href="#services">บริการรับซื้อ</a></li>
                <li><a href="#impact">ผลกระทบสิ่งแวดล้อม</a></li>
                <li><a href="#booking">นัดรับขยะ</a></li>
            </ul>
            <div class="navbar__actions">
                <% if (session.getAttribute("userId") == null) { %>
                    <a href="<%= ctx %>/login" class="nav-auth">เข้าสู่ระบบ</a>
                    <a href="<%= ctx %>/register" class="nav-auth">สมัครสมาชิก</a>
                <% } else { %>
                    <% if ("admin".equals(session.getAttribute("role"))) { %>
                        <a href="<%= ctx %>/admin" class="nav-auth">จัดการระบบ</a>
                    <% } else { %>
                        <span class="nav-auth"><%= esc(session.getAttribute("points")) %> แต้ม</span>
                    <% } %>
                    <form method="post" action="<%= ctx %>/logout">
                        <input type="hidden" name="csrf" value="<%= esc(session.getAttribute("csrf")) %>">
                        <button type="submit" class="nav-auth">ออกจากระบบ</button>
                    </form>
                <% } %>
                <a href="#booking" class="btn btn--primary btn--small">เรียกรถรับขยะ</a>
            </div>
        </div>
    </nav>
</header>

<main id="main">

    <!-- 2. Hero -->
    <section class="hero" id="home">
        <div class="container hero__grid">
            <div class="hero__content">
                <p class="hero__tag"><i class="fa-solid fa-leaf" aria-hidden="true"></i> รีไซเคิลง่าย ใกล้บ้านคุณ</p>
                <h1>แยกขยะ <span>ได้แต้ม</span><br>เรามารับถึงที่</h1>
                <p class="hero__lead">
                    EcoLoop รับซื้อขยะรีไซเคิลและเปลี่ยนเป็นแต้มสะสม ฝากที่จุดใต้คอนโด
                    หรือนัดรถรับเมื่อมีขยะปริมาณมาก
                </p>
                <div class="hero__actions">
                    <a href="#booking" class="btn btn--primary">นัดรับขยะเลย <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
                    <a href="#services" class="btn btn--outline">ดูราคารับซื้อ</a>
                </div>
            </div>
            <figure class="hero__media">
                <img src="https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=75"
                     alt="มือประคองต้นกล้าเล็กในดิน" width="1000" height="1100">
                <figcaption class="hero__badge">
                    <i class="fa-solid fa-coins" aria-hidden="true"></i>
                    <span><strong>10 แต้ม = 1 บาท</strong><br>แลกส่วนลดและของรางวัล</span>
                </figcaption>
            </figure>
        </div>
    </section>

    <!-- 3. Services -->
    <section class="section" id="services">
        <div class="container">
            <header class="section__header">
                <h2>บริการรับซื้อ</h2>
                <p>ราคาต่อกิโลกรัมเป็นราคาตัวอย่าง ราคาจริงขึ้นกับตลาดและความสะอาดของวัสดุ</p>
            </header>

            <div class="cards">
            <%
                for (Object row : services) {
                    Map<?, ?> item = (Map<?, ?>) row;
                    String image = String.valueOf(item.get("image_url"));
                    if (!image.startsWith("http")) {
                        image = ctx + "/" + image;
                    }
            %>
                <article class="card">
                    <div class="card__media">
                        <img src="<%= esc(image) %>" alt="<%= esc(item.get("title")) %>" loading="lazy" width="800" height="560">
                    </div>
                    <div class="card__body">
                        <h3><%= esc(item.get("title")) %></h3>
                        <p><%= esc(item.get("description")) %></p>
                        <div class="card__footer">
                            <span class="price">฿<%= money.format(item.get("price_per_kg")) %> <small>/ กก.</small></span>
                            <a href="#booking" class="card__link">นัดรับ <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
                        </div>
                    </div>
                </article>
            <%
                }
                if (services.isEmpty()) {
            %>
                <p class="cards__empty">ยังไม่มีรายการรับซื้อในขณะนี้</p>
            <%
                }
            %>
            </div>
        </div>
    </section>

    <!-- 3. Impact -->
    <section class="impact" id="impact">
        <div class="container">
            <header class="section__header section__header--light">
                <h2>ผลกระทบสิ่งแวดล้อม</h2>
                <p>ทุกชิ้นที่คุณแยก ช่วยให้วัสดุกลับไปใช้ใหม่ (ตัวเลขตัวอย่างสำหรับสาธิตระบบ)</p>
            </header>

            <ul class="stats">
                <li class="stat">
                    <i class="fa-solid fa-trash-arrow-up" aria-hidden="true"></i>
                    <strong class="stat__number" data-target="12500">12,500</strong>
                    <span>กิโลกรัม ลดขยะฝังกลบ</span>
                </li>
                <li class="stat">
                    <i class="fa-solid fa-house-chimney-user" aria-hidden="true"></i>
                    <strong class="stat__number" data-target="300">300</strong>
                    <span>ครัวเรือนร่วมแยกขยะ</span>
                </li>
                <li class="stat">
                    <i class="fa-solid fa-building" aria-hidden="true"></i>
                    <strong class="stat__number" data-target="3">3</strong>
                    <span>คอนโดนำร่อง</span>
                </li>
            </ul>
        </div>
    </section>

    <!-- 4. Booking form -->
    <section class="section section--tint" id="booking">
        <div class="container booking">
            <div class="booking__intro">
                <h2>นัดรับขยะ</h2>
                <p>กรอกข้อมูลให้ครบ ทีมงานจะติดต่อกลับเพื่อยืนยันเวลารับ</p>
                <ol class="steps">
                    <li><strong>แยกประเภท</strong> ล้างและทำให้แห้ง</li>
                    <li><strong>ส่งคำขอ</strong> เลือกวันที่สะดวก</li>
                    <li><strong>ชั่งน้ำหนัก</strong> รับแต้มเข้าบัญชี</li>
                </ol>
            </div>

            <div class="booking__panel">
                <% if ("success".equals(bookingResult)) { %>
                    <div class="alert alert--success" role="status">
                        <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
                        ส่งคำขอนัดรับเรียบร้อยแล้ว ทีมงานจะติดต่อกลับเร็ว ๆ นี้
                    </div>
                <% } else if ("error".equals(bookingResult)) { %>
                    <div class="alert alert--error" role="alert">
                        <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
                        บันทึกข้อมูลไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองอีกครั้ง
                    </div>
                <% } %>

                <form id="bookingForm" class="form" action="<%= ctx %>/booking" method="post">
                    <div class="form__group form__group--full">
                        <label for="user_name">ชื่อ-นามสกุล</label>
                        <input type="text" id="user_name" name="user_name" maxlength="100" autocomplete="name"
                               placeholder="เช่น สมหญิง ใจดี" required>
                        <small class="form__error" data-error-for="user_name" aria-live="polite"></small>
                    </div>

                    <div class="form__group">
                        <label for="email">อีเมล</label>
                        <input type="email" id="email" name="email" maxlength="150" autocomplete="email"
                               placeholder="you@example.com" required>
                        <small class="form__error" data-error-for="email" aria-live="polite"></small>
                    </div>

                    <div class="form__group">
                        <label for="phone">เบอร์โทรศัพท์</label>
                        <input type="tel" id="phone" name="phone" maxlength="10" autocomplete="tel"
                               inputmode="numeric" pattern="0[0-9]{8,9}" placeholder="0812345678" required>
                        <small class="form__error" data-error-for="phone" aria-live="polite"></small>
                    </div>

                    <div class="form__group">
                        <label for="waste_type">ประเภทขยะ</label>
                        <select id="waste_type" name="waste_type" required>
                            <option value="">-- เลือกประเภท --</option>
                            <%
                                for (Object row : services) {
                                    Map<?, ?> item = (Map<?, ?>) row;
                            %>
                                <option value="<%= esc(item.get("title")) %>"><%= esc(item.get("title")) %></option>
                            <%
                                }
                            %>
                            <option value="หลายประเภท">หลายประเภทรวมกัน</option>
                        </select>
                        <small class="form__error" data-error-for="waste_type" aria-live="polite"></small>
                    </div>

                    <div class="form__group">
                        <label for="pickup_date">วันที่นัดรับ</label>
                        <input type="date" id="pickup_date" name="pickup_date" min="<%= minDate %>" required>
                        <small class="form__error" data-error-for="pickup_date" aria-live="polite"></small>
                    </div>

                    <button type="submit" class="btn btn--primary form__submit">
                        ส่งคำขอนัดรับ <i class="fa-solid fa-truck" aria-hidden="true"></i>
                    </button>
                </form>
            </div>
        </div>
    </section>
</main>

<!-- 5. Footer -->
<footer class="footer">
    <div class="container footer__grid">
        <div>
            <a href="#home" class="logo logo--light">
                <span class="logo__mark"><i class="fa-solid fa-recycle" aria-hidden="true"></i></span>
                EcoLoop
            </a>
            <p>พันธกิจของเรา: ทำให้การแยกขยะเป็นเรื่องง่ายในทุกวัน และพาวัสดุกลับสู่วงจรการใช้ประโยชน์ให้มากที่สุด</p>
        </div>

        <div>
            <h3>เมนู</h3>
            <ul>
                <li><a href="#home">หน้าแรก</a></li>
                <li><a href="#services">บริการรับซื้อ</a></li>
                <li><a href="#impact">ผลกระทบสิ่งแวดล้อม</a></li>
                <li><a href="#booking">นัดรับขยะ</a></li>
            </ul>
        </div>

        <div>
            <h3>ติดต่อเรา</h3>
            <ul>
                <li><i class="fa-solid fa-envelope" aria-hidden="true"></i> <a href="mailto:hello@ecoloop.example">hello@ecoloop.example</a></li>
                <li><i class="fa-solid fa-phone" aria-hidden="true"></i> 0X-XXXX-XXXX</li>
                <li><i class="fa-solid fa-location-dot" aria-hidden="true"></i> กรุงเทพมหานคร</li>
            </ul>
        </div>

        <div>
            <h3>ติดตามเรา</h3>
            <div class="socials">
                <a href="#" aria-label="Facebook"><i class="fa-brands fa-facebook-f" aria-hidden="true"></i></a>
                <a href="#" aria-label="Instagram"><i class="fa-brands fa-instagram" aria-hidden="true"></i></a>
                <a href="#" aria-label="LINE"><i class="fa-brands fa-line" aria-hidden="true"></i></a>
            </div>
        </div>
    </div>
    <p class="footer__copy">&copy; <%= year %> EcoLoop. สงวนลิขสิทธิ์</p>
</footer>

<script src="<%= ctx %>/js/script.js" defer></script>
</body>
</html>

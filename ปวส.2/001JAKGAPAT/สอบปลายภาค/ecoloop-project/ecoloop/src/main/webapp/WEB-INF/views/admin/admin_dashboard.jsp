<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.util.*" %>
<%!
    private String esc(Object value) {
        if (value == null) return "";
        return value.toString().replace("&", "&amp;").replace("<", "&lt;")
                .replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }
%>
<%
    String ctx = request.getContextPath();
    String csrf = esc(session.getAttribute("csrf"));
    List<?> services = (List<?>) request.getAttribute("services");
    List<?> bookings = (List<?>) request.getAttribute("bookings");
    Map<?, ?> edit = (Map<?, ?>) request.getAttribute("editItem");

    Map<String, String> messages = new HashMap<String, String>();
    messages.put("created", "เพิ่มบริการแล้ว");
    messages.put("updated", "บันทึกการแก้ไขแล้ว");
    messages.put("deleted", "ลบบริการแล้ว");
    messages.put("invalid", "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง");
    String msg = request.getParameter("msg");
%>
<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>EcoLoop | ผู้ดูแลระบบ</title>
    <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700&family=Sarabun:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="<%= ctx %>/css/style.css">
</head>
<body class="admin">
<header class="navbar">
    <div class="container navbar__inner">
        <a href="<%= ctx %>/" class="logo">&#9851; EcoLoop Admin</a>
        <form method="post" action="<%= ctx %>/logout" class="navbar__actions">
            <input type="hidden" name="csrf" value="<%= csrf %>">
            <span><%= esc(session.getAttribute("fullname")) %></span>
            <button type="submit" class="btn btn--outline btn--small">ออกจากระบบ</button>
        </form>
    </div>
</header>

<main class="container">
    <% if (messages.containsKey(msg)) { %>
        <div class="alert <%= "invalid".equals(msg) ? "alert--error" : "alert--success" %>" role="status">
            <%= messages.get(msg) %>
        </div>
    <% } %>

    <!-- ฟอร์มเพิ่ม / แก้ไข -->
    <section class="panel">
        <h2><%= edit == null ? "เพิ่มบริการใหม่" : "แก้ไขบริการ #" + esc(edit.get("id")) %></h2>
        <form class="form" method="post" action="<%= ctx %>/admin">
            <input type="hidden" name="csrf" value="<%= csrf %>">
            <input type="hidden" name="action" value="<%= edit == null ? "create" : "update" %>">
            <% if (edit != null) { %>
                <input type="hidden" name="id" value="<%= esc(edit.get("id")) %>">
            <% } %>
            <div class="form__group">
                <label for="title">ชื่อบริการ</label>
                <input type="text" id="title" name="title" maxlength="100" required
                       value="<%= edit == null ? "" : esc(edit.get("title")) %>">
            </div>
            <div class="form__group">
                <label for="price_per_kg">ราคา (บาท/กก.)</label>
                <input type="number" id="price_per_kg" name="price_per_kg" min="0" max="999999.99" step="0.01" required
                       value="<%= edit == null ? "" : esc(edit.get("price_per_kg")) %>">
            </div>
            <div class="form__group form__group--full">
                <label for="description">คำอธิบาย</label>
                <input type="text" id="description" name="description" maxlength="2000"
                       value="<%= edit == null ? "" : esc(edit.get("description")) %>">
            </div>
            <div class="form__group form__group--full">
                <label for="image_url">ลิงก์รูปภาพ (https://... หรือ path ในเว็บ)</label>
                <input type="text" id="image_url" name="image_url" maxlength="255"
                       value="<%= edit == null ? "" : esc(edit.get("image_url")) %>">
            </div>
            <button type="submit" class="btn btn--primary form__submit"><%= edit == null ? "เพิ่มบริการ" : "บันทึกการแก้ไข" %></button>
        </form>
        <% if (edit != null) { %>
            <p><a href="<%= ctx %>/admin">ยกเลิกการแก้ไข</a></p>
        <% } %>
    </section>

    <section class="panel">
        <h2>บริการรับซื้อ (<%= services.size() %>)</h2>
        <div class="table-wrap">
            <table class="table">
                <thead><tr><th>ID</th><th>ชื่อ</th><th>คำอธิบาย</th><th>บาท/กก.</th><th>จัดการ</th></tr></thead>
                <tbody>
                <% for (Object row : services) { Map<?, ?> s = (Map<?, ?>) row; %>
                    <tr>
                        <td><%= esc(s.get("id")) %></td>
                        <td><%= esc(s.get("title")) %></td>
                        <td><%= esc(s.get("description")) %></td>
                        <td><%= esc(s.get("price_per_kg")) %></td>
                        <td class="table__actions">
                            <a class="btn btn--outline btn--small" href="<%= ctx %>/admin?edit=<%= esc(s.get("id")) %>">แก้ไข</a>
                            <form method="post" action="<%= ctx %>/admin" onsubmit="return confirm('ยืนยันการลบรายการนี้?');">
                                <input type="hidden" name="csrf" value="<%= csrf %>">
                                <input type="hidden" name="action" value="delete">
                                <input type="hidden" name="id" value="<%= esc(s.get("id")) %>">
                                <button type="submit" class="btn btn--danger btn--small">ลบ</button>
                            </form>
                        </td>
                    </tr>
                <% } %>
                </tbody>
            </table>
        </div>
    </section>

    <section class="panel">
        <h2>คำขอนัดรับขยะ (<%= bookings.size() %>)</h2>
        <div class="table-wrap">
            <table class="table">
                <thead><tr><th>ID</th><th>ชื่อ</th><th>อีเมล</th><th>โทร</th><th>ประเภทขยะ</th><th>วันนัด</th><th>สถานะ</th></tr></thead>
                <tbody>
                <% for (Object row : bookings) { Map<?, ?> b = (Map<?, ?>) row; %>
                    <tr>
                        <td><%= esc(b.get("id")) %></td>
                        <td><%= esc(b.get("user_name")) %></td>
                        <td><%= esc(b.get("email")) %></td>
                        <td><%= esc(b.get("phone")) %></td>
                        <td><%= esc(b.get("waste_type")) %></td>
                        <td><%= esc(b.get("pickup_date")) %></td>
                        <td><%= esc(b.get("status")) %></td>
                    </tr>
                <% } %>
                <% if (bookings.isEmpty()) { %>
                    <tr><td colspan="7">ยังไม่มีคำขอนัดรับ</td></tr>
                <% } %>
                </tbody>
            </table>
        </div>
    </section>
</main>
</body>
</html>

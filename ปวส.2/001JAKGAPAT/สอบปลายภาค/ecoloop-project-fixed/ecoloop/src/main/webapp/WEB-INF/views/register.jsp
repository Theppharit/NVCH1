<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%!
    private String esc(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
%>
<% String ctx = request.getContextPath(); %>
<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>EcoLoop | สมัครสมาชิก</title>
    <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700&family=Sarabun:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="<%= ctx %>/css/style.css">
</head>
<body class="auth">
<main class="auth__card">
    <a href="<%= ctx %>/" class="logo">&#9851; EcoLoop</a>
    <h1>สมัครสมาชิก</h1>

    <% if (request.getAttribute("error") != null) { %>
        <div class="alert alert--error" role="alert"><%= request.getAttribute("error") %></div>
    <% } %>

    <form class="form form--single" method="post" action="<%= ctx %>/register">
        <input type="hidden" name="csrf" value="<%= session.getAttribute("csrf") %>">
        <div class="form__group">
            <label for="fullname">ชื่อ-นามสกุล</label>
            <input type="text" id="fullname" name="fullname" maxlength="100" autocomplete="name"
                   value="<%= esc(request.getParameter("fullname")) %>" required>
        </div>
        <div class="form__group">
            <label for="email">อีเมล</label>
            <input type="email" id="email" name="email" maxlength="150" autocomplete="email"
                   value="<%= esc(request.getParameter("email")) %>" required>
        </div>
        <div class="form__group">
            <label for="password">รหัสผ่าน (อย่างน้อย 8 ตัว)</label>
            <input type="password" id="password" name="password" minlength="8" maxlength="72"
                   autocomplete="new-password" required>
        </div>
        <div class="form__group">
            <label for="confirm_password">ยืนยันรหัสผ่าน</label>
            <input type="password" id="confirm_password" name="confirm_password" minlength="8" maxlength="72"
                   autocomplete="new-password" required>
        </div>
        <button type="submit" class="btn btn--primary">สมัครสมาชิก</button>
    </form>

    <p class="auth__switch">มีบัญชีแล้ว? <a href="<%= ctx %>/login">เข้าสู่ระบบ</a></p>
</main>
</body>
</html>

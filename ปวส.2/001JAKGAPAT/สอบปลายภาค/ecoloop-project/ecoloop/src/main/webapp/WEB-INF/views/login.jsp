<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<% String ctx = request.getContextPath(); %>
<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>EcoLoop | เข้าสู่ระบบ</title>
    <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700&family=Sarabun:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="<%= ctx %>/css/style.css">
</head>
<body class="auth">
<main class="auth__card">
    <a href="<%= ctx %>/" class="logo">&#9851; EcoLoop</a>
    <h1>เข้าสู่ระบบ</h1>

    <% if (request.getParameter("registered") != null) { %>
        <div class="alert alert--success" role="status">สมัครสมาชิกสำเร็จ เข้าสู่ระบบได้เลย</div>
    <% } %>
    <% if (request.getAttribute("error") != null) { %>
        <div class="alert alert--error" role="alert"><%= request.getAttribute("error") %></div>
    <% } %>

    <form class="form form--single" method="post" action="<%= ctx %>/login">
        <input type="hidden" name="csrf" value="<%= session.getAttribute("csrf") %>">
        <div class="form__group">
            <label for="email">อีเมล</label>
            <input type="email" id="email" name="email" maxlength="150" autocomplete="username" required>
        </div>
        <div class="form__group">
            <label for="password">รหัสผ่าน</label>
            <input type="password" id="password" name="password" autocomplete="current-password" required>
        </div>
        <button type="submit" class="btn btn--primary">เข้าสู่ระบบ</button>
    </form>

    <p class="auth__switch">ยังไม่มีบัญชี? <a href="<%= ctx %>/register">สมัครสมาชิก</a></p>
</main>
</body>
</html>

<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isErrorPage="true" %>
<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>EcoLoop | เกิดข้อผิดพลาด</title>
    <link rel="stylesheet" href="<%= request.getContextPath() %>/css/style.css">
</head>
<body class="auth">
    <main class="auth__card">
        <h1>ขออภัย</h1>
        <p><%= response.getStatus() == 403 ? "คุณไม่มีสิทธิ์ทำรายการนี้ หรือหน้าหมดอายุแล้ว" : "ระบบขัดข้อง กรุณาลองใหม่ภายหลัง" %></p>
        <p><a class="btn btn--primary" href="<%= request.getContextPath() %>/">กลับหน้าแรก</a></p>
    </main>
</body>
</html>

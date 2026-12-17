package com.ecoloop.controller;

import com.ecoloop.dao.BookingDAO;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;

@WebServlet("/booking")
public class BookingServlet extends HttpServlet {
    private final BookingDAO bookingDAO = new BookingDAO();

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        String name = param(request, "user_name");
        String email = param(request, "email");
        String phone = param(request, "phone");
        String wasteType = param(request, "waste_type");
        LocalDate date = parseDate(param(request, "pickup_date"));

        // ตรวจซ้ำฝั่งเซิร์ฟเวอร์ เพราะ JavaScript ถูกข้ามได้
        boolean valid = !name.isEmpty() && name.length() <= 100
                && email.length() <= 150 && email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")
                && phone.matches("^0[0-9]{8,9}$")
                && !wasteType.isEmpty() && wasteType.length() <= 100
                && date != null && date.isAfter(LocalDate.now(ZoneId.of("Asia/Bangkok")));

        String result = "error";
        if (valid) {
            try {
                bookingDAO.create(name, email, phone, wasteType, date);
                result = "success";
            } catch (SQLException e) {
                log("บันทึกการนัดรับไม่สำเร็จ", e);
            }
        }
        // Redirect หลัง POST เพื่อไม่ให้กดรีเฟรชแล้วบันทึกซ้ำ
        response.sendRedirect(request.getContextPath() + "/?booking=" + result + "#booking");
    }

    private static LocalDate parseDate(String value) {
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private static String param(HttpServletRequest request, String name) {
        String value = request.getParameter(name);
        return value == null ? "" : value.trim();
    }
}

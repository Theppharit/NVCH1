package com.ecoloop.controller;

import com.ecoloop.dao.UserDAO;
import com.ecoloop.util.Csrf;
import com.ecoloop.util.PasswordUtil;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.sql.SQLException;
import java.sql.SQLIntegrityConstraintViolationException;
import java.util.Map;

@WebServlet(urlPatterns = {"/login", "/register", "/logout"})
public class AuthServlet extends HttpServlet {
    private final UserDAO userDAO = new UserDAO();

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        if ("/logout".equals(request.getServletPath())) {
            // ออกจากระบบต้องใช้ POST เท่านั้น
            response.sendRedirect(request.getContextPath() + "/");
            return;
        }
        show(request, response, request.getServletPath().substring(1));
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        if (!Csrf.isValid(request)) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        try {
            switch (request.getServletPath()) {
                case "/login" -> login(request, response);
                case "/register" -> register(request, response);
                default -> logout(request, response);
            }
        } catch (SQLException e) {
            throw new ServletException(e);
        }
    }

    private void login(HttpServletRequest request, HttpServletResponse response)
            throws SQLException, ServletException, IOException {
        String email = param(request, "email").toLowerCase();
        String password = request.getParameter("password");
        Map<String, Object> user = userDAO.findByEmail(email);

        if (user == null || password == null
                || !PasswordUtil.verify(password, (String) user.get("password"))) {
            request.setAttribute("error", "อีเมลหรือรหัสผ่านไม่ถูกต้อง");
            show(request, response, "login");
            return;
        }

        // เปลี่ยน Session ID หลังล็อกอิน ป้องกัน Session Fixation
        HttpSession session = request.getSession();
        request.changeSessionId();
        session.removeAttribute("csrf");
        session.setAttribute("userId", user.get("id"));
        session.setAttribute("fullname", user.get("fullname"));
        session.setAttribute("role", user.get("role"));
        session.setAttribute("points", user.get("points"));

        String target = "admin".equals(user.get("role")) ? "/admin" : "/";
        response.sendRedirect(request.getContextPath() + target);
    }

    private void register(HttpServletRequest request, HttpServletResponse response)
            throws SQLException, ServletException, IOException {
        String fullname = param(request, "fullname");
        String email = param(request, "email").toLowerCase();
        String password = request.getParameter("password");
        String confirm = request.getParameter("confirm_password");

        String error = null;
        if (fullname.isEmpty() || fullname.length() > 100) {
            error = "กรุณากรอกชื่อ-นามสกุล (ไม่เกิน 100 ตัวอักษร)";
        } else if (email.length() > 150 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            error = "รูปแบบอีเมลไม่ถูกต้อง";
        } else if (password == null || password.length() < 8 || password.length() > 72) {
            error = "รหัสผ่านต้องมี 8-72 ตัวอักษร";
        } else if (!password.equals(confirm)) {
            error = "รหัสผ่านทั้งสองช่องไม่ตรงกัน";
        }

        if (error == null) {
            try {
                userDAO.create(fullname, email, PasswordUtil.hash(password));
                response.sendRedirect(request.getContextPath() + "/login?registered=1");
                return;
            } catch (SQLIntegrityConstraintViolationException e) {
                error = "อีเมลนี้ถูกใช้สมัครแล้ว";
            }
        }
        request.setAttribute("error", error);
        show(request, response, "register");
    }

    private void logout(HttpServletRequest request, HttpServletResponse response) throws IOException {
        request.getSession().invalidate();
        response.sendRedirect(request.getContextPath() + "/");
    }

    private void show(HttpServletRequest request, HttpServletResponse response, String view)
            throws ServletException, IOException {
        Csrf.token(request.getSession());
        request.getRequestDispatcher("/WEB-INF/views/" + view + ".jsp").forward(request, response);
    }

    private static String param(HttpServletRequest request, String name) {
        String value = request.getParameter(name);
        return value == null ? "" : value.trim();
    }
}

package com.ecoloop.controller;

import com.ecoloop.dao.ServiceDAO;
import com.ecoloop.util.Csrf;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.sql.SQLException;

/** หน้าแรก : ดึงรายการบริการจากฐานข้อมูลแล้วส่งต่อให้ index.jsp */
@WebServlet(urlPatterns = {"", "/home"})
public class HomeServlet extends HttpServlet {
    private final ServiceDAO serviceDAO = new ServiceDAO();

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        try {
            request.setAttribute("services", serviceDAO.findAll());
        } catch (SQLException e) {
            throw new ServletException(e);
        }
        HttpSession session = request.getSession(false);
        if (session != null && session.getAttribute("userId") != null) {
            Csrf.token(session);
        }
        request.getRequestDispatcher("/index.jsp").forward(request, response);
    }
}

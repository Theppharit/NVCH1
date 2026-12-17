package com.ecoloop.controller;

import com.ecoloop.dao.BookingDAO;
import com.ecoloop.dao.ServiceDAO;
import com.ecoloop.util.Csrf;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.math.BigDecimal;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;

/** เข้าได้เฉพาะ admin (ตรวจใน AuthFilter) */
@WebServlet("/admin")
public class AdminServlet extends HttpServlet {
    private final ServiceDAO serviceDAO = new ServiceDAO();
    private final BookingDAO bookingDAO = new BookingDAO();

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        try {
            List<Map<String, Object>> services = serviceDAO.findAll();
            String editId = request.getParameter("edit");
            for (Map<String, Object> item : services) {
                if (String.valueOf(item.get("id")).equals(editId)) {
                    request.setAttribute("editItem", item);
                }
            }
            request.setAttribute("services", services);
            request.setAttribute("bookings", bookingDAO.findAll());
        } catch (SQLException e) {
            throw new ServletException(e);
        }
        Csrf.token(request.getSession());
        request.getRequestDispatcher("/WEB-INF/views/admin/admin_dashboard.jsp").forward(request, response);
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        if (!Csrf.isValid(request)) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        String result;
        try {
            String action = param(request, "action");
            if ("delete".equals(action)) {
                serviceDAO.delete(Integer.parseInt(param(request, "id")));
                result = "deleted";
            } else if ("create".equals(action) || "update".equals(action)) {
                result = save(request, "update".equals(action));
            } else {
                result = "invalid";
            }
        } catch (NumberFormatException e) {
            result = "invalid";
        } catch (SQLException e) {
            throw new ServletException(e);
        }
        response.sendRedirect(request.getContextPath() + "/admin?msg=" + result);
    }

    private String save(HttpServletRequest request, boolean isUpdate) throws SQLException {
        String title = param(request, "title");
        String description = param(request, "description");
        String imageUrl = param(request, "image_url");
        BigDecimal price = new BigDecimal(param(request, "price_per_kg"));

        if (title.isEmpty() || title.length() > 100 || description.length() > 2000
                || imageUrl.length() > 255 || price.signum() < 0 || price.scale() > 2
                || price.compareTo(new BigDecimal("999999.99")) > 0) {
            return "invalid";
        }
        if (isUpdate) {
            serviceDAO.update(Integer.parseInt(param(request, "id")), title, description, price, imageUrl);
            return "updated";
        }
        serviceDAO.create(title, description, price, imageUrl);
        return "created";
    }

    private static String param(HttpServletRequest request, String name) {
        String value = request.getParameter(name);
        return value == null ? "" : value.trim();
    }
}

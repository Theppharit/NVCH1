package com.ecoloop.util;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.util.UUID;

/** ป้องกันเว็บอื่นส่งฟอร์มแทนผู้ใช้ (CSRF) */
public final class Csrf {
    private Csrf() {}

    public static String token(HttpSession session) {
        String token = (String) session.getAttribute("csrf");
        if (token == null) {
            token = UUID.randomUUID().toString();
            session.setAttribute("csrf", token);
        }
        return token;
    }

    public static boolean isValid(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null) return false;
        Object expected = session.getAttribute("csrf");
        return expected != null && expected.equals(request.getParameter("csrf"));
    }
}

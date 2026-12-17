package com.ecoloop.dao;

import com.ecoloop.util.DBConnection;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.Map;

public class UserDAO {

    /** คืนค่า null ถ้าไม่พบอีเมล */
    public Map<String, Object> findByEmail(String email) throws SQLException {
        String sql = "SELECT id, fullname, email, password, role, points FROM users WHERE email = ?";
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql)) {
            ps.setString(1, email);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return null;
                Map<String, Object> user = new HashMap<>();
                user.put("id", rs.getInt("id"));
                user.put("fullname", rs.getString("fullname"));
                user.put("email", rs.getString("email"));
                user.put("password", rs.getString("password"));
                user.put("role", rs.getString("role"));
                user.put("points", rs.getInt("points"));
                return user;
            }
        }
    }

    /** สมาชิกใหม่เป็น role 'user' เสมอ */
    public void create(String fullname, String email, String passwordHash) throws SQLException {
        String sql = "INSERT INTO users (fullname, email, password, role) VALUES (?, ?, ?, 'user')";
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql)) {
            ps.setString(1, fullname);
            ps.setString(2, email);
            ps.setString(3, passwordHash);
            ps.executeUpdate();
        }
    }
}

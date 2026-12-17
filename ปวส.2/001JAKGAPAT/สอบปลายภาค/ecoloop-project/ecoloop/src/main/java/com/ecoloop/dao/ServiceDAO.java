package com.ecoloop.dao;

import com.ecoloop.util.DBConnection;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** ชื่อคีย์ใน Map ตรงกับชื่อคอลัมน์ เพื่อให้ JSP ใช้งานได้ทันที */
public class ServiceDAO {

    public List<Map<String, Object>> findAll() throws SQLException {
        String sql = "SELECT id, title, description, price_per_kg, image_url FROM services ORDER BY id";
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Map<String, Object> item = new HashMap<>();
                item.put("id", rs.getInt("id"));
                item.put("title", rs.getString("title"));
                item.put("description", rs.getString("description"));
                item.put("price_per_kg", rs.getBigDecimal("price_per_kg"));
                item.put("image_url", rs.getString("image_url"));
                list.add(item);
            }
        }
        return list;
    }

    public void create(String title, String description, BigDecimal price, String imageUrl) throws SQLException {
        String sql = "INSERT INTO services (title, description, price_per_kg, image_url) VALUES (?, ?, ?, ?)";
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql)) {
            ps.setString(1, title);
            ps.setString(2, description);
            ps.setBigDecimal(3, price);
            ps.setString(4, imageUrl);
            ps.executeUpdate();
        }
    }

    public void update(int id, String title, String description, BigDecimal price, String imageUrl) throws SQLException {
        String sql = "UPDATE services SET title = ?, description = ?, price_per_kg = ?, image_url = ? WHERE id = ?";
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql)) {
            ps.setString(1, title);
            ps.setString(2, description);
            ps.setBigDecimal(3, price);
            ps.setString(4, imageUrl);
            ps.setInt(5, id);
            ps.executeUpdate();
        }
    }

    public void delete(int id) throws SQLException {
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("DELETE FROM services WHERE id = ?")) {
            ps.setInt(1, id);
            ps.executeUpdate();
        }
    }
}

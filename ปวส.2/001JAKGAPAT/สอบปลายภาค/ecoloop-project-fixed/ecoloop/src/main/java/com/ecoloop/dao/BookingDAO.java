package com.ecoloop.dao;

import com.ecoloop.util.DBConnection;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class BookingDAO {

    public void create(String name, String email, String phone, String wasteType, LocalDate date)
            throws SQLException {
        String sql = "INSERT INTO bookings (user_name, email, phone, waste_type, pickup_date) VALUES (?, ?, ?, ?, ?)";
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql)) {
            ps.setString(1, name);
            ps.setString(2, email);
            ps.setString(3, phone);
            ps.setString(4, wasteType);
            ps.setObject(5, date);
            ps.executeUpdate();
        }
    }

    public List<Map<String, Object>> findAll() throws SQLException {
        String sql = "SELECT id, user_name, email, phone, waste_type, pickup_date, status "
                   + "FROM bookings ORDER BY id DESC";
        List<Map<String, Object>> list = new ArrayList<>();
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Map<String, Object> row = new HashMap<>();
                for (String column : new String[] {
                        "id", "user_name", "email", "phone", "waste_type", "pickup_date", "status"}) {
                    row.put(column, rs.getString(column));
                }
                list.add(row);
            }
        }
        return list;
    }
}

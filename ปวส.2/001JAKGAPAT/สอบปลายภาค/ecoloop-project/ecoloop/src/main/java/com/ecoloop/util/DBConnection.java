package com.ecoloop.util;

import java.io.IOException;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

public final class DBConnection {
    private static final Properties CONFIG = new Properties();

    static {
        try (InputStream in = DBConnection.class.getClassLoader().getResourceAsStream("db.properties")) {
            if (in == null) {
                throw new IllegalStateException("ไม่พบไฟล์ db.properties");
            }
            CONFIG.load(in);
            Class.forName("com.mysql.cj.jdbc.Driver");
        } catch (IOException | ClassNotFoundException e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    private DBConnection() {}

    /** ผู้เรียกต้องปิด Connection เอง (ใช้ try-with-resources) */
    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(
                setting("DB_URL", "db.url"),
                setting("DB_USER", "db.user"),
                setting("DB_PASSWORD", "db.password"));
    }

    private static String setting(String env, String key) {
        String value = System.getenv(env);
        return value != null ? value : CONFIG.getProperty(key);
    }
}

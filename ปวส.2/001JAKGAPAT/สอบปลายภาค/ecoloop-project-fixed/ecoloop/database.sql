-- EcoLoop : database.sql (MySQL 8.0+)
-- นำเข้า: mysql -u root -p --default-character-set=utf8mb4 < database.sql
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS ecoloop_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ecoloop_db;

CREATE TABLE IF NOT EXISTS users (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  fullname VARCHAR(100) NOT NULL,
  email    VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL COMMENT 'PBKDF2: iterations:salt:hash',
  role     ENUM('admin','user') NOT NULL DEFAULT 'user',
  points   INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS services (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(100) NOT NULL,
  description  TEXT,
  price_per_kg DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  image_url    VARCHAR(255),
  CONSTRAINT chk_price CHECK (price_per_kg >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_name   VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL,
  phone       VARCHAR(20)  NOT NULL,
  waste_type  VARCHAR(100) NOT NULL,
  pickup_date DATE         NOT NULL,
  status      ENUM('pending','confirmed','completed','cancelled') NOT NULL DEFAULT 'pending',
  INDEX idx_status_date (status, pickup_date)
) ENGINE=InnoDB;

-- บัญชีผู้ดูแล: admin@ecoloop.com / 1234 (เก็บเป็นค่า hash)
INSERT IGNORE INTO users (fullname, email, password, role, points) VALUES
('EcoLoop Admin', 'admin@ecoloop.com',
 '65536:v7UKes7erYjiJcWn1raLxg==:4DZISrYLt1tJgKP5vMWRuiAzYoteDxawBbA8nvjbYW8=',
 'admin', 0);

-- ราคาเป็นตัวอย่างเท่านั้น
INSERT IGNORE INTO services (id, title, description, price_per_kg, image_url) VALUES
(1, 'ขวดพลาสติก PET ใส', 'ขวดน้ำดื่มล้างสะอาด แยกฝาและฉลาก', 9.00,  'https://images.unsplash.com/photo-1721622248651-6189e9663ab1?auto=format&fit=crop&w=800&q=70'),
(2, 'กระป๋องอะลูมิเนียม', 'กระป๋องเครื่องดื่ม เทน้ำออกให้หมด',   50.00, 'https://images.unsplash.com/photo-1561503412-852800622772?auto=format&fit=crop&w=800&q=70'),
(3, 'กระดาษลัง',         'กล่องพัสดุแห้ง แกะเทปและพับให้แบน',  2.50,  'https://images.unsplash.com/photo-1514792368985-f80e9d482a02?auto=format&fit=crop&w=800&q=70');

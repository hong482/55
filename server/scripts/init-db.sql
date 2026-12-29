-- 本地开发数据库初始化（仅需执行一次）
-- 注意：本机若同时运行 MySQL 5.5 与 8.0，请确认执行目标是 8.0 实例
CREATE DATABASE IF NOT EXISTS errand DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'errand'@'localhost' IDENTIFIED BY 'errand_pass';
CREATE USER IF NOT EXISTS 'errand'@'127.0.0.1' IDENTIFIED BY 'errand_pass';

GRANT ALL PRIVILEGES ON errand.* TO 'errand'@'localhost';
GRANT ALL PRIVILEGES ON errand.* TO 'errand'@'127.0.0.1';
FLUSH PRIVILEGES;

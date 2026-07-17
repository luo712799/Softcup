-- =====================================================
-- 个性化资源生成与学习多智能体系统 - 数据库初始化脚本
-- MySQL 8.0+
-- 执行方式: mysql -u root -p123456 < init.sql
-- =====================================================

CREATE DATABASE IF NOT EXISTS MYSQL DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE MYSQL;

-- 1. 用户表
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student','admin') DEFAULT 'student',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. 学生画像表
CREATE TABLE IF NOT EXISTS student_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE NOT NULL,
    knowledge_base JSON COMMENT '知识基础：{已掌握:[],薄弱:[]}',
    cognitive_style VARCHAR(50) COMMENT '认知风格：视觉型/听觉型/动手型/阅读型',
    weak_point_pref JSON COMMENT '易错点偏好',
    learning_goal TEXT COMMENT '学习目标',
    learning_pace VARCHAR(30) COMMENT '学习节奏：快速/正常/细致',
    major_background JSON COMMENT '专业背景',
    profile_version INT DEFAULT 1 COMMENT '画像版本号（随学随新递增）',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. 学习资源表
CREATE TABLE IF NOT EXISTS resources (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    resource_type ENUM('doc','mindmap','quiz','video','code','reading') NOT NULL,
    title VARCHAR(200) NOT NULL,
    content LONGTEXT COMMENT '内容（Markdown/JSON）',
    file_url VARCHAR(500) COMMENT '文件链接',
    knowledge_points JSON COMMENT '关联知识点',
    difficulty ENUM('beginner','intermediate','advanced') DEFAULT 'intermediate',
    generated_by VARCHAR(50) COMMENT '生成Agent名称',
    quality_score FLOAT DEFAULT 0 COMMENT '质量自评分0-100',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. 学习路径表
CREATE TABLE IF NOT EXISTS learning_paths (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    path_data JSON COMMENT '路径JSON',
    status ENUM('active','completed','archived') DEFAULT 'active',
    progress FLOAT DEFAULT 0 COMMENT '完成进度0-100',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. 学习行为表
CREATE TABLE IF NOT EXISTS learning_behaviors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    behavior_type ENUM('view_resource','complete_quiz','ask_question','view_video','complete_code') NOT NULL,
    resource_id INT,
    duration_seconds INT DEFAULT 0 COMMENT '学习时长（秒）',
    quiz_score FLOAT COMMENT '答题得分',
    feedback ENUM('too_easy','appropriate','too_hard') COMMENT '难度反馈',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. 对话历史表
CREATE TABLE IF NOT EXISTS conversations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    role ENUM('user','agent','system') NOT NULL,
    agent_name VARCHAR(50) COMMENT '发送的Agent名',
    content TEXT COMMENT '消息内容',
    metadata JSON COMMENT '附加信息',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 验证建表结果
SELECT 'Database initialization completed!' AS status;
SELECT TABLE_NAME, TABLE_ROWS, TABLE_COMMENT
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'MYSQL'
ORDER BY TABLE_NAME;

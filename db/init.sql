-- ============================================================
-- course-system 实验数据库初始化脚本
-- 数据库：MySQL 9.x（8.0.19+ 亦可）  字符集：utf8mb4
-- 执行：mysql -u<用户> -p course_system < init.sql
-- 说明：可重复执行；不含任何真实连接凭证
-- ============================================================

-- 强制客户端/连接字符集，避免命令行客户端按 latin1 解析导致中文双重编码
SET NAMES utf8mb4;

-- 1. 学生账号表（仅 Service/DAO 之间传递，密码不返回给前端）
CREATE TABLE IF NOT EXISTS student_account (
    student_id   VARCHAR(20)  NOT NULL COMMENT '学号',
    student_name VARCHAR(50)  NOT NULL COMMENT '姓名',
    password     VARCHAR(100) NOT NULL COMMENT '实验用明文密码（教学简化，非生产做法）',
    PRIMARY KEY (student_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 2. 学生公开信息表（返回给前端的安全字段）
CREATE TABLE IF NOT EXISTS student (
    student_id   VARCHAR(20) NOT NULL COMMENT '学号',
    student_name VARCHAR(50) NOT NULL COMMENT '姓名',
    PRIMARY KEY (student_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 3. 课程表（remaining 不得为负或超过 capacity）
CREATE TABLE IF NOT EXISTS course (
    course_id    VARCHAR(20) NOT NULL COMMENT '课程编号',
    course_name  VARCHAR(80) NOT NULL COMMENT '课程名称',
    teacher_name VARCHAR(50) NOT NULL COMMENT '教师姓名',
    credits      INT         NOT NULL COMMENT '学分',
    capacity     INT         NOT NULL COMMENT '课程容量',
    remaining    INT         NOT NULL COMMENT '剩余名额',
    PRIMARY KEY (course_id),
    CONSTRAINT ck_course_remaining CHECK (remaining >= 0 AND remaining <= capacity)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 4. 统一实验数据（所有学生完全一致）
INSERT INTO student_account (student_id, student_name, password) VALUES
    ('2026001', '张三', 'demo123'),
    ('2026002', '李四', 'demo456') AS new
ON DUPLICATE KEY UPDATE
    student_name = new.student_name,
    password     = new.password;

INSERT INTO student (student_id, student_name) VALUES
    ('2026001', '张三'),
    ('2026002', '李四') AS new
ON DUPLICATE KEY UPDATE
    student_name = new.student_name;

INSERT INTO course (course_id, course_name, teacher_name, credits, capacity, remaining) VALUES
    ('CS001', 'Web应用开发', '王老师', 3, 40, 15),
    ('CS002', '计算机网络',   '李老师', 4, 50,  8),
    ('CS003', '数据库原理',   '张老师', 3, 40,  0),
    ('CS004', '操作系统',     '刘老师', 4, 60, 20) AS new
ON DUPLICATE KEY UPDATE
    course_name  = new.course_name,
    teacher_name = new.teacher_name,
    credits      = new.credits,
    capacity     = new.capacity,
    remaining    = new.remaining;

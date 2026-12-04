# 数据库说明（db/README.md）

本文件说明实验所用外部数据库的产品版本、初始化方式、驱动坐标与连接配置，供他人从源码重建环境。
**本文件不包含任何真实密码**，示例一律使用占位符。

## 1. 数据库产品与版本

| 项目 | 内容 |
|---|---|
| 产品 | MySQL Community Server |
| 版本 | 9.6.0（macOS 15.5 arm64；MySQL 8.0.19+ 亦可运行） |
| 安装位置 | `/usr/local/mysql` |
| 服务方式 | launchd 守护进程 `com.oracle.oss.mysql.mysqld`，监听 `127.0.0.1:3306` |
| 字符集 | `utf8mb4` / `utf8mb4_unicode_ci` |

## 2. 启动与停止

```sh
# 启动（或使用「系统设置 → MySQL」面板）
sudo launchctl bootstrap system /Library/LaunchDaemons/com.oracle.oss.mysql.mysqld.plist

# 停止
sudo launchctl bootout system/com.oracle.oss.mysql.mysqld

# 确认端口
nc -z 127.0.0.1 3306 && echo "MySQL 已就绪"
```

## 3. 初始化步骤

**第一步：建库与专用账号（只需一次，需 root 执行）**

```sql
CREATE DATABASE IF NOT EXISTS course_system
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'course_app'@'localhost' IDENTIFIED BY '<占位密码>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, INDEX, ALTER, REFERENCES
  ON course_system.* TO 'course_app'@'localhost';
FLUSH PRIVILEGES;
```

**第二步：导入表结构与统一实验数据**

```sh
mysql --default-character-set=utf8mb4 -ucourse_app -p course_system < init.sql
```

> 必须指定 `--default-character-set=utf8mb4`（脚本内也已写 `SET NAMES utf8mb4`）。
> 否则命令行客户端会按 latin1 解析，导致中文被双重编码，Java 端读出乱码。

脚本可重复执行：`INSERT ... ON DUPLICATE KEY UPDATE`，只影响以下三张表，不破坏其他数据。

## 4. 驱动依赖（Maven 坐标）

```xml
<dependency>
    <groupId>com.mysql</groupId>
    <artifactId>mysql-connector-j</artifactId>
    <version>9.6.0</version>
</dependency>
```

## 5. 连接配置（环境变量，占位示例）

应用不写死连接信息，统一由 **Tomcat 进程环境变量** 注入，由 DAO 层读取：

| 变量 | 示例值 |
|---|---|
| `COURSE_DB_URL` | `jdbc:mysql://localhost:3306/course_system?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Shanghai&characterEncoding=UTF-8` |
| `COURSE_DB_USER` | `course_app` |
| `COURSE_DB_PASSWORD` | `<你的密码>` |

Tomcat 部署方式：写入 `$CATALINA_HOME/bin/setenv.sh`，并 `chmod 700`（**该文件不提交仓库**）。

## 6. 连接测试

```sh
mysql -ucourse_app -p course_system -e "SELECT COUNT(*) AS total, SUM(remaining > 0) AS available FROM course;"
# 期望：total=4, available=3
```

## 7. 表结构

| 表 | 字段 | 说明 |
|---|---|---|
| `student_account` | `student_id`(PK), `student_name`, `password` | 仅 Service 与 DAO 之间传递，密码不返回前端 |
| `student` | `student_id`(PK), `student_name` | 返回给前端的公开字段 |
| `course` | `course_id`(PK), `course_name`, `teacher_name`, `credits`, `capacity`, `remaining` | `CHECK (remaining BETWEEN 0 AND capacity)` |

统一实验数据：学生 `2026001/张三`、`2026002/李四`；课程 `CS001`~`CS004`，其中 `CS003` 剩余名额为 0。

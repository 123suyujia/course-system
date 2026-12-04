# 高校选课系统（WEB 应用开发 · 实验一）

一个规模较小但功能完整的选课系统，严格按《WEB 应用开发实验指南（一）· 接口契约 v1.1》实现：
原生 HTML/CSS/JavaScript 前端 + Jakarta Servlet 控制层 + 业务层 + 自编 JDBC DAO + 独立运行的 MySQL 数据库。

- 应用名：`course-system.war`
- 部署上下文：`/course-system`
- 访问入口：<http://localhost:8080/course-system/index.html>

## 1. 环境版本

| 项目 | 版本 |
|---|---|
| JDK | 17（Eclipse Temurin 17.0.21.1） |
| Web 容器 | Apache Tomcat 10.1.62 |
| Web 规范 | Jakarta Servlet 6.0（`jakarta.servlet.*`） |
| 构建工具 | Apache Maven 3.9.16 |
| 数据库 | MySQL Community Server 9.6.0 |
| JDBC 驱动 | MySQL Connector/J 9.6.0（Maven 坐标 `com.mysql:mysql-connector-j:9.6.0`） |
| 字符编码 | 全链路 UTF-8 |

## 2. 目录结构

```
course-system/
├── pom.xml                 # Maven WAR 项目（finalName=course-system）
├── README.md
├── db/
│   ├── init.sql            # 建表 + 统一实验数据（可重复执行）
│   └── README.md           # 数据库版本、初始化、驱动坐标、连接配置
├── src/main/java/edu/course/
│   ├── controller/         # LoginServlet、CourseServlet（及本层 JSON 辅助类）
│   ├── service/            # CourseService
│   ├── dao/                # CourseDao
│   └── model/              # Student、StudentAccount、Course（record）
├── src/main/webapp/
│   ├── index.html          # 登录页（应用入口）
│   ├── courses.html        # 课程页
│   ├── css/style.css
│   └── js/login.js、courses.js
├── docs/
│   ├── design.md           # 设计说明书（ER 图、时序图、接口、安全、并发）
│   ├── compliance.md       # 合规对照矩阵（逐条要求 → 实现 → 证据）
│   ├── test-report.md      # 验收测试报告（T01–T15 逐项结果）
│   ├── demo.md             # 5 分钟演示 / 答辩脚本
│   └── screenshots/        # 运行截图
├── view.zip                # 四层源码独立压缩包（提交用）
├── controller.zip
├── service.zip
└── dao.zip
```

## 3. 文档索引

- [设计说明书](docs/design.md)：分层架构与依赖规则、数据模型与取舍、接口契约、登录/查询时序图、安全设计、并发与资源管理
- [合规对照矩阵](docs/compliance.md)：指南每一条要求 → 实现位置 → 验证证据
- [验收测试报告](docs/test-report.md)：T01–T15 逐项结果、边界与安全检查、干净环境构建记录
- [演示脚本](docs/demo.md)：5 分钟演示 / 答辩用步骤与常见提问

## 4. 数据库初始化

详细说明见 [`db/README.md`](db/README.md)，简要步骤：

```sql
-- 1) 建库与最小权限专用账号（root 执行一次）
CREATE DATABASE IF NOT EXISTS course_system
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'course_app'@'localhost' IDENTIFIED BY '<你的密码>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, INDEX, ALTER, REFERENCES
  ON course_system.* TO 'course_app'@'localhost';
FLUSH PRIVILEGES;
```

```sh
# 2) 导入表结构与统一数据
mysql --default-character-set=utf8mb4 -ucourse_app -p course_system < db/init.sql
```

连接信息通过 **Tomcat 进程环境变量** 注入，应用代码中不保存任何凭证：

| 变量 | 示例（占位） |
|---|---|
| `COURSE_DB_URL` | `jdbc:mysql://localhost:3306/course_system?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Shanghai&characterEncoding=UTF-8` |
| `COURSE_DB_USER` | `course_app` |
| `COURSE_DB_PASSWORD` | `<你的密码>` |

最省事的方式是写入 `$CATALINA_HOME/bin/setenv.sh` 并 `chmod 700`（该文件**不提交仓库**）。

## 5. 构建与部署

```sh
mvn clean package
# 产物：target/course-system.war
```

```sh
# 停止容器 → 清除旧部署 → 复制 WAR → 启动
$CATALINA_HOME/bin/shutdown.sh
rm -rf "$CATALINA_HOME/webapps/course-system" "$CATALINA_HOME/webapps/course-system.war"
cp target/course-system.war "$CATALINA_HOME/webapps/"
$CATALINA_HOME/bin/startup.sh
```

浏览器访问 <http://localhost:8080/course-system/index.html>。

## 6. 测试账号

| 学号 | 姓名 | 密码 |
|---|---|---|
| 2026001 | 张三 | demo123 |
| 2026002 | 李四 | demo456 |

课程统一数据：`CS001`~`CS004` 四门，其中 `CS003` 剩余名额为 0，因此可选课程为三门。

## 7. API 简介

所有响应：`Content-Type: application/json;charset=UTF-8`、`Cache-Control: no-store`，
JSON 顶层固定包含 `code`、`message`、`data` 三个字段。

### 6.1 登录 `POST /course-system/api/login`

请求体 `application/x-www-form-urlencoded; charset=UTF-8`，参数 `studentId`、`password`（各出现一次、非空白）。

| 场景 | 状态码 | code |
|---|---|---|
| 登录成功 | 200 | `SUCCESS`（`data` 含 `studentId`、`studentName`） |
| 学号或密码错误 | 401 | `INVALID_CREDENTIALS` |
| 参数缺失/空白/重复、内容类型或查询字符串不合规 | 400 | `INVALID_PARAMETER` |
| 内部异常（含数据库不可用） | 500 | `INTERNAL_ERROR` |

### 6.2 课程列表 `GET /course-system/api/courses`

不使用任何请求参数，仅凭 `JSESSIONID` 会话认证。

| 场景 | 状态码 | code |
|---|---|---|
| 已登录 | 200 | `SUCCESS`（`data` 为 `remaining > 0` 的课程数组，按 `courseId` 升序） |
| 未登录或会话失效 | 401 | `UNAUTHORIZED` |
| 内部异常（含数据库不可用） | 500 | `INTERNAL_ERROR` |

登录成功建立新会话（旧会话先失效），会话最大不活动时间 1800 秒。

## 8. 四层职责

| 层 | 主要内容 | 约束 |
|---|---|---|
| View | `webapp/` 下 HTML/CSS/JS，原生 `fetch` 调用接口、渲染与错误提示 | 不在浏览器保存账号密码，不硬编码课程数据 |
| Controller | `LoginServlet`、`CourseServlet`：映射、参数解析、Session、HTTP 状态码与 JSON | 不直接查询 DAO，不自行核对密码或过滤课程 |
| Service | `CourseService`：身份验证、可选课程筛选 | 不引用 Servlet/HTTP/Session，不直接查询数据库 |
| DAO | `CourseDao`：自编 JDBC 连接、查询、结果映射、资源释放 | 不实现业务规则，仅查询；不含凭证 |

## 9. 已完成的测试（T01–T15 全部通过）

| 编号 | 验证内容 | 结果 |
|---|---|---|
| T01 / T02 | 两个账号登录成功，返回正确姓名 | 通过 |
| T03 / T04 | 密码错误、学号不存在均 401 `INVALID_CREDENTIALS` | 通过 |
| T05 | 缺参、空白、重复、错误/缺失内容类型、查询字符串均 400 | 通过 |
| T06 | 新会话直接请求课程 → 401，且不创建会话 | 通过 |
| T07 | 登录后查询课程 → 200，3 条记录、六字段、类型正确 | 通过 |
| T08 | 列表无 CS003，顺序 CS001、CS002、CS004 | 通过 |
| T09 | 保留 Cookie 重复请求无需重新登录 | 通过 |
| T10 | 清除 Cookie → 401，页面提示并跳回登录页 | 通过 |
| T11 | 登录成功后再用错误密码登录 → 会话失效，后续请求 401 | 通过 |
| T12 | DAO 返回 4 门、Service 返回 3 门、`Student` 不含密码 | 通过 |
| T13 | 全新本地仓库 `mvn clean package` + 干净部署可运行 | 通过 |
| T14 | 数据库改 `CS003.remaining=1` 后立即出现，恢复 0 后消失 | 通过 |
| T15 | 数据库不可用时登录/课程接口均 500 `INTERNAL_ERROR`，恢复后正常 | 通过 |

补充验证：中文以 UTF-8 正确落库（字节校验），前端仅通过 HTTP 访问业务。逐项证据见
[验收测试报告](docs/test-report.md)。

## 10. 运行截图

登录页面：

![登录页面](docs/screenshots/login.png)

课程页面（登录后，仅显示有剩余名额的三门课程；含统计卡、余量进度条与教师头像）：

![课程页面](docs/screenshots/courses.png)

窄屏（500px）下的卡片式布局：

![窄屏布局](docs/screenshots/courses-mobile.png)

## 11. 从四个分层 ZIP 重建项目

四个 ZIP 只包含各自层的源码（`webapp/`、`controller/`、`service/`、`dao/`），
按指南 12.2 的要求**不含**公共 `model/`、`pom.xml`、`db/`。因此重建时配合本仓库的
`pom.xml`（指南 3.1 的统一配置）与 `model/`（指南第 5 节的公共契约）即可：

```sh
mkdir rebuild && cd rebuild
cp ../course-system/pom.xml .
mkdir -p src/main/java/edu/course/model src/main/webapp
cp ../course-system/src/main/java/edu/course/model/*.java src/main/java/edu/course/model/

unzip ../course-system/view.zip       -d src/main
unzip ../course-system/controller.zip -d src/main/java/edu/course
unzip ../course-system/service.zip    -d src/main/java/edu/course
unzip ../course-system/dao.zip        -d src/main/java/edu/course

mvn clean package      # 产出 target/course-system.war，可部署到 Tomcat 10.1.62
```

## 12. 已知问题与说明

- 明文密码仅用于教学简化，不能作为生产系统的密码存储方案。
- 按指南要求未实现注册、注销、选课退课、管理员、验证码、分页、搜索、JWT 等功能。
- 会话保存在 Tomcat 内存中，应用重启后需重新登录。
- `setenv.sh` 含本地数据库密码，已加入 `.gitignore`，不随仓库提交。

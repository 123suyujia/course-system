# 设计说明书

> 课程：WEB 应用开发 · 实验一
> 对应契约：《WEB 应用开发实验指南（一）· 接口契约 v1.1》
> 代码仓库：<https://github.com/123suyujia/course-system>

## 1. 系统范围

本系统实现指南规定的完整链路：**学生登录** 与 **浏览可选课程**，共两个页面、两个 HTTP 接口、四层架构。

指南 2.2 明确不要求注册、注销、选课退课、管理员、验证码、分页、搜索、JWT、微服务等额外功能，且要求“不要为增加功能而改变公共契约”。因此本设计**刻意收敛范围**，把工程量投入到契约符合度、分层边界、异常路径与工程质量上，而不是堆叠功能。

这并不影响系统的完整性：登录、会话、权限判断、真实数据库查询、错误语义、并发安全与前端状态处理均已闭环，可直接支撑后续实验在此基础上扩展。

## 2. 架构与分层

```mermaid
flowchart TD
    B["浏览器（View：HTML/CSS/JS + Fetch）"] -->|"HTTP / JSON / Cookie"| C["Controller：LoginServlet、CourseServlet"]
    C -->|"CourseService 公开方法"| S["Service：CourseService"]
    S -->|"CourseDao 公开方法"| D["DAO：CourseDao（JDBC）"]
    D -->|"SQL"| DB[("MySQL 9.6.0")]
```

| 层 | 职责 | 明确不做 | 依赖 |
|---|---|---|---|
| View | 表单、交互、调用 API、渲染与错误提示 | 保存账号密码、实现身份验证、硬编码课程数据 | 仅 HTTP |
| Controller | 映射、参数解析、Session、状态码与 JSON | 直接查 DAO、自行核对密码或过滤课程 | Servlet API、Service、Model、DAO（仅用于装配） |
| Service | 验证身份、筛选可选课程 | 引用 Servlet/HTTP/Session、直接操作数据库 | DAO 公开方法、Model |
| DAO | 连接、查询、结果映射、资源释放 | 业务规则、依赖上层、用内存数据替代数据库 | JDBC、Model |

依赖方向严格单向：`View → Controller → Service → DAO → DB`。Controller 允许创建 `CourseDao` 实例完成装配（指南 4.1 明确允许），但处理请求时只调用 `CourseService`。

### 2.1 关键类

| 全限定名 | 说明 |
|---|---|
| `edu.course.model.Student` | 公开学生信息（学号、姓名），不含密码 |
| `edu.course.model.StudentAccount` | 账号信息（含密码），仅 DAO↔Service 传递 |
| `edu.course.model.Course` | 课程六字段 |
| `edu.course.dao.CourseDao` | 两个查询方法，签名与指南 6.1 一致 |
| `edu.course.service.CourseService` | 构造注入 DAO，两个业务方法 |
| `edu.course.controller.LoginServlet` | `@WebServlet("/api/login")`，`doPost` |
| `edu.course.controller.CourseServlet` | `@WebServlet("/api/courses")`，`doGet` |
| `edu.course.controller.Json` | 本层辅助类：统一 JSON 响应与转义 |

## 3. 数据设计

### 3.1 实体关系

```mermaid
erDiagram
    STUDENT_ACCOUNT {
        varchar student_id PK "学号"
        varchar student_name "姓名"
        varchar password "实验用明文口令"
    }
    STUDENT {
        varchar student_id PK "学号"
        varchar student_name "姓名"
    }
    COURSE {
        varchar course_id PK "课程编号"
        varchar course_name "课程名称"
        varchar teacher_name "教师姓名"
        int credits "学分"
        int capacity "容量"
        int remaining "剩余名额"
    }
    STUDENT_ACCOUNT ||--|| STUDENT : "student_id 一对一（逻辑关联）"
```

### 3.2 设计取舍

1. **账号表与公开信息表分离**：`student_account` 保存口令，`student` 只保存可公开字段。Service 登录成功后返回 `Student`，从类型层面杜绝密码回流到 Controller 或前端。
2. **不建外键**：本实验数据由 `db/init.sql` 统一维护、无跨表写入；外键会增加初始化顺序约束。两表通过 `student_id` 逻辑关联，并由脚本保证一致。
3. **学号唯一**：`student_account.student_id`、`student.student_id`、`course.course_id` 均为主键。
4. **名额合法域**：`CHECK (remaining >= 0 AND remaining <= capacity)` 把业务不变量下沉到数据库，任何写入路径都无法产生负余量或超额。
5. **字符集**：库、表、连接统一 `utf8mb4`，`db/init.sql` 首行 `SET NAMES utf8mb4`，避免命令行客户端按 latin1 解析导致中文双重编码。

### 3.3 学号精确匹配

MySQL 默认排序规则不区分大小写，且 `utf8mb4_bin` 属于 **PAD SPACE** 规则，会忽略尾随空格。仅使用 `COLLATE utf8mb4_bin` 时，`'2026001 '` 仍会命中 `2026001`，不满足“精确匹配”要求。

因此 DAO 采用：

```sql
SELECT student_id, student_name, password
FROM student_account
WHERE student_id = BINARY ?
```

`BINARY` 比较同时做到大小写敏感与尾随空格敏感，且函数作用在参数侧，不破坏列索引的可用性。

## 4. 接口设计

所有响应：`Content-Type: application/json;charset=UTF-8`、`Cache-Control: no-store`，JSON 顶层固定 `code`、`message`、`data`。

### 4.1 登录 `POST /course-system/api/login`

| 场景 | 状态码 | code | data |
|---|---|---|---|
| 成功 | 200 | `SUCCESS` | `{studentId, studentName}` |
| 学号不存在 / 密码错误 | 401 | `INVALID_CREDENTIALS` | `null` |
| 参数缺失、空白、重复；内容类型错误或缺失；含查询字符串 | 400 | `INVALID_PARAMETER` | `null` |
| 内部异常（含数据库不可用） | 500 | `INTERNAL_ERROR` | `null` |

校验顺序：查询字符串 → 内容类型 → 参数唯一且非空 → 业务校验。登录成功时先失效旧会话再新建，会话不活动上限 1800 秒。

### 4.2 课程 `GET /course-system/api/courses`

| 场景 | 状态码 | code | data |
|---|---|---|---|
| 已登录 | 200 | `SUCCESS` | `remaining > 0` 的课程数组，按 `courseId` 升序 |
| 未登录 / 会话失效 | 401 | `UNAUTHORIZED` | `null` |
| 内部异常 | 500 | `INTERNAL_ERROR` | `null` |

未登录时使用 `getSession(false)` 判断，**不会**为匿名请求创建会话。

## 5. 关键流程

### 5.1 登录

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant C as LoginServlet
    participant S as CourseService
    participant D as CourseDao
    participant DB as MySQL

    B->>C: POST /api/login（form-urlencoded）
    C->>C: 校验查询串、Content-Type、参数唯一非空
    alt 参数不合法
        C-->>B: 400 INVALID_PARAMETER
    else 参数合法
        C->>S: login(studentId, password)
        S->>D: findStudentById(studentId)
        D->>DB: SELECT ... WHERE student_id = BINARY ?
        DB-->>D: 0/1 行
        D-->>S: StudentAccount 或 null
        S-->>C: Student 或 null
        alt 认证失败
            C->>C: 若存在旧会话则失效
            C-->>B: 401 INVALID_CREDENTIALS
        else 认证成功
            C->>C: 旧会话失效 → 新建会话，写入 studentId，1800s
            C-->>B: 200 SUCCESS + Set-Cookie
        end
    end
```

### 5.2 课程列表

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant C as CourseServlet
    participant S as CourseService
    participant D as CourseDao
    participant DB as MySQL

    B->>C: GET /api/courses（携带 JSESSIONID）
    C->>C: getSession(false) 检查 studentId
    alt 无会话
        C-->>B: 401 UNAUTHORIZED（不创建会话）
    else 有会话
        C->>S: getAvailableCourses()
        S->>D: findAllCourses()
        D->>DB: SELECT ... ORDER BY course_id
        DB-->>D: N 行
        D-->>S: List<Course>
        S->>S: 过滤 remaining > 0
        S-->>C: List<Course>
        C-->>B: 200 SUCCESS（JSON 数组）
    end
```

## 6. 安全设计

| 风险 | 措施 |
|---|---|
| 会话固定（Session Fixation） | 登录成功先 `invalidate()` 旧会话，再创建新会话 |
| 密码泄露 | `Student` 不含密码字段；响应与日志均不输出密码 |
| SQL 注入 | 全部使用 `PreparedStatement` 参数绑定，不拼接 SQL |
| XSS | 前端一律 `textContent` 写入；后端 JSON 转义 `"`、`\` 与控制字符 |
| 越权访问课程 | 仅凭服务端会话判断，不接受学号等参数代替认证 |
| 凭证泄露 | 数据库连接信息只经环境变量注入；仓库不含任何真实凭证 |
| 缓存残留 | 所有已定义响应带 `Cache-Control: no-store` |
| 敏感日志 | 仅记录异常类型，不记录密码、连接串、会话 ID |

## 7. 并发与资源管理

1. **连接不共享**：每次查询独立 `DriverManager.getConnection`，`try-with-resources` 保证 Connection/Statement/ResultSet 必然关闭；不在请求之间共享可变对象。
2. **无状态服务对象**：Servlet 字段只持有无状态的 `CourseService`/`CourseDao`，不保存当前用户、请求参数或响应数据，可安全被多线程复用。
3. **超时保护**：`Statement.setQueryTimeout(5)`，数据库异常时请求不会无限挂起。
4. **失败语义**：数据库不可用时统一返回 500 `INTERNAL_ERROR`，绝不伪造空课程列表或登录失败。
5. **未引入连接池**：指南禁止第三方连接池框架；本实验并发量极小，短连接在该规模下是合理取舍，已在“已知限制”中说明。

## 8. 前端设计

- 两个页面：`index.html`（入口）、`courses.html`；样式与脚本按层目录放置，无框架、无 CDN。
- 请求一律相对路径 + `credentials: 'same-origin'`，不写死 IP/端口/域名。
- 课程页状态机：`加载中（骨架屏） → 成功（统计卡+表格） / 空（暂无可选课程） / 失败（可重试） / 401（提示后返回登录页）`。
- 展示增强均为**纯前端派生数据**：可选课程数、合计学分、剩余名额合计、余量进度条；不改变接口返回的数据含义。
- 可访问性：`label` 关联、`aria-live` 状态提示、错误 `role="alert"`、键盘焦点可见、`prefers-reduced-motion` 降级。
- 响应式：≥720px 表格布局，窄屏切换为卡片式标签布局。

## 9. 可测试性

模块边界清晰带来可测性：

- DAO/Service 可在无容器环境下直接实例化（T12 即如此验证）。
- Controller 的状态码矩阵与 JSON 结构可被任意 HTTP 客户端断言（T01–T11）。
- 前端状态可通过浏览器直接观察（空列表、401 跳转、错误重试）。

完整用例与结果见 [`test-report.md`](test-report.md)。

## 10. 已知限制

1. 明文口令是教学简化，生产系统应使用强哈希（bcrypt/Argon2）并加盐。
2. 未实现注册、注销、选退课、管理员等功能——指南明确不要求。
3. 会话保存在 Tomcat 内存，应用重启后需重新登录。
4. 采用短连接而非连接池；若扩展到高并发选课场景，应引入受控连接池与库存原子扣减。
5. 未实现 CSRF Token：本实验接口为同源表单/查询，且不涉及状态修改，风险可控；后续增加写接口时需补充。

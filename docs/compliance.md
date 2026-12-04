# 合规对照矩阵

> 逐条对照《WEB 应用开发实验指南（一）· 接口契约 v1.1》，给出实现位置与验证证据。
> 结论：全部满足；验收清单 T01–T15 通过。

## 1. 技术环境（第 3 节）

| 要求 | 实现 | 证据 |
|---|---|---|
| JDK 17，编译目标 Java 17 | `maven.compiler.release=17`，Temurin 17.0.21 构建 | `mvn -v` |
| Tomcat 10.1.62 | 部署于 Apache Tomcat/10.1.62 | 启动日志 |
| Jakarta Servlet 6.0，用 `jakarta.servlet.*` | `jakarta.servlet-api:6.0.0`（provided） | `pom.xml` |
| Maven 3.9.x，标准 WAR | Maven 3.9.16，`packaging=war` | `mvn clean package` |
| `@WebServlet`，不使用 web.xml | 两个 Servlet 均注解映射 | 目录无 `WEB-INF/web.xml` |
| 应用名 `course-system.war`，上下文 `/course-system` | `finalName=course-system` | `target/course-system.war` |
| 原生前端 + Fetch | 无框架、无 CDN | `webapp/js/*.js` |
| 外部真实数据库 | MySQL 9.6.0，独立进程 | `db/README.md` |
| UTF-8 全链路 | 源码编码、`setCharacterEncoding`、JSON charset、库表 utf8mb4 | T01 响应头 |
| 禁止第三方框架/JSON 库/ORM | 依赖仅 servlet-api + MySQL 驱动 | WAR `WEB-INF/lib` |
| 数据库配置经环境变量 | `COURSE_DB_URL/USER/PASSWORD`，DAO 读取 | `CourseDao` |

## 2. 功能需求（第 2 节）

| 要求 | 实现 |
|---|---|
| 入口 `index.html`，学号/密码输入框与登录按钮 | `src/main/webapp/index.html` |
| 正确账号登录成功、建会话、跳转 `courses.html` | T01/T02 |
| 学号不存在、密码错误、参数缺失/为空 → 不建立登录态并提示 | T03/T04/T05 |
| 登录失败停留在登录页可重试 | 前端错误提示不跳转 |
| 已登录可浏览有剩余名额的课程 | T07 |
| 页面展示六个字段 | 表格六列 |
| 可选条件统一 `remaining > 0` | Service 过滤 |
| 刷新页面会话继续有效 | T09 |
| 未登录或会话失效提示并返回登录页 | T10 |
| 无可选课程显示提示而非报错 | 空状态 + 200 `data:[]` |
| 允许自由设计样式但不改数据含义与 API | 视觉增强仅展示层 |

## 3. 四层架构与目录（第 4 节）

```
src/main/java/edu/course/
├── controller/  LoginServlet、CourseServlet、Json（本层辅助）
├── service/     CourseService
├── dao/         CourseDao
└── model/       Student、StudentAccount、Course（与指南逐字一致）
src/main/webapp/  index.html、courses.html、css/、js/
```

- 依赖方向：View → Controller → Service → DAO → DB；Controller 仅用 DAO 完成装配。
- 无跨层工具包；辅助类 `Json` 位于 controller 包内。
- webapp 无后端配置、无 JSP。

## 4. 公共 Model（第 5 节）

三个 record 与指南给定代码**逐字节一致**（`diff` 无差异），包名、字段名、顺序、类型未改。
`Student` 不含密码字段，Service 返回 `Student`，密码不出 DAO/Service 边界。

## 5. DAO 契约（第 6 节）

| 要求 | 实现 |
|---|---|
| `public CourseDao()`，构造不建连、不清库 | 空构造，查询时才 `getConnection` |
| `findStudentById` 精确匹配、找不到返回 null | `WHERE student_id = BINARY ?`（大小写与尾随空格敏感） |
| `findAllCourses` 返回全部课程、按 courseId 升序、空返回空 List | `ORDER BY course_id` + `List.copyOf` |
| 不声明受检异常 | 内部包装为 `IllegalStateException` |
| PreparedStatement、try-with-resources | 两个查询均如此 |
| 连接不跨请求共享 | 每次查询新连接 |
| 查询超时保护 | `setQueryTimeout(5)` |

## 6. Service 契约（第 7 节）

| 要求 | 实现 |
|---|---|
| 构造注入非 null DAO | `Objects.requireNonNull` |
| `login` 完整、区分大小写比较密码，失败返回 null | `account.password().equals(password)` |
| 参数 null/空白返回 null | 显式判断 |
| `getAvailableCourses` 仅保留 `remaining > 0`，保持升序 | 过滤后 `List.copyOf` |
| 不引用 Servlet/HTTP/Session | Service 无 servlet 依赖 |

## 7. 控制层与会话（第 8 节）

| 要求 | 实现 |
|---|---|
| 映射 `/api/login`(POST)、`/api/courses`(GET) | `@WebServlet` |
| public、继承 HttpServlet、公开无参构造 | 默认构造 |
| 读取表单前设置 UTF-8 | `setCharacterEncoding("UTF-8")` |
| 成功时旧会话失效并新建、存 `studentId`、1800 秒 | T01/T11 |
| 失败时旧会话失效 | T03/T11 |
| 课程接口用 `getSession(false)`，未登录不建会话 | T06 |
| 不自行生成会话 ID | 容器 JSESSIONID |

## 8. HTTP API 契约（第 9 节）

| 要求 | 实现 | 证据 |
|---|---|---|
| JSON：`code/message/data`，UTF-8，`no-store` | `Json.write` | T01 |
| 登录 200/400/401/500 语义 | 与指南一致 | T01–T05 |
| 课程 200/401/500 语义，空列表 200 | 与指南一致 | T06/T07/T10/T15 |
| 参数重复/空白/缺失/错误内容类型/查询字符串 → 400 | 逐项校验 | T05 |
| 不接受学号替代会话认证 | 仅读会话 | T06 |
| JSON 手工序列化并转义 | `Json.quote` | 特殊字符测试 |
| 数据库异常返回 500，不伪造数据 | 统一异常映射 | T15 |

## 9. 提交物（第 12 节）

| 要求 | 状态 |
|---|---|
| GitHub 仓库含 pom、src、db、README | 是 |
| 根目录四个 ZIP（view/controller/service/dao） | 是，单一顶层目录、与源码逐字节一致 |
| README 含环境、数据库、部署、账号、API、四层职责、测试、已知问题 | 是 |
| 推荐的两张运行截图 | 是（另附窄屏） |
| 不上传 JDK/Tomcat/target/JAR/密码 | 是（`.gitignore` + 凭证仅本地 `setenv.sh`） |
| 禁止伪造提交历史 | 提交历史为真实开发过程 |

## 10. 验收清单（第 11 节）

T01–T15 全部通过，逐项证据见 [`test-report.md`](test-report.md)。

## 11. 明确未做的内容（指南 2.2 要求）

按指南不实现：注册、注销接口、选课、退课、管理员、验证码、分页、搜索、JWT、微服务。
前端仅做展示层增强（统计、进度条、排序、刷新），不新增接口、不改变数据含义。

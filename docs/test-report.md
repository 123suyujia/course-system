# 验收测试报告

> 项目：高校选课系统（course-system）
> 测试日期：2026-12-04
> 被测版本：`course-system.war`（commit `main` 最新）
> 部署环境：Tomcat 10.1.62 / JDK 17.0.21 / MySQL 9.6.0 / macOS 15.5 arm64

## 1. 测试方法

| 层次 | 方法 | 说明 |
|---|---|---|
| HTTP 接口 | 原生 HTTP 客户端（Python `http.client`）+ `curl` | 精确控制请求头、Cookie、重复参数、查询字符串，逐条断言状态码与 JSON |
| 分层边界 | 直接实例化 `CourseDao` / `CourseService` 的 Java 测试程序 | 不经过容器，验证返回值与密码不外泄 |
| 前端行为 | 浏览器（Chrome 无头模式）实际加载页面 | 验证登录跳转、401 回登录页、空列表与响应式布局 |
| 构建部署 | 全新本地 Maven 仓库 + 干净 Tomcat 部署 | 验证无未声明依赖、可从源码重建 |

所有用例在**每次代码变更后全量重跑**，本文记录的是最终版本的结果。

## 2. 结果总览

| 编号 | 验证内容 | 结果 |
|---|---|---|
| T01 | 2026001 / demo123 登录成功 | ✅ |
| T02 | 2026002 / demo456 登录成功 | ✅ |
| T03 | 正确学号 + 错误密码 → 401 | ✅ |
| T04 | 不存在的学号 → 401 | ✅ |
| T05 | 参数缺失/空白/重复、内容类型错误、查询字符串 → 400 | ✅ 6 个子场景 |
| T06 | 新会话直接请求课程 → 401，且不创建会话 | ✅ |
| T07 | 登录后查询课程 → 200，3 条记录，六字段类型正确 | ✅ |
| T08 | 列表无 CS003，顺序 CS001、CS002、CS004 | ✅ |
| T09 | 保留 Cookie 重复请求无需重新登录 | ✅ |
| T10 | 清除 Cookie 后 → 401，页面提示并返回登录页 | ✅ |
| T11 | 成功登录后再失败登录 → 会话失效，后续 401 | ✅ |
| T12 | DAO 返回 4 门、Service 返回 3 门、Student 不含密码 | ✅ |
| T13 | 干净环境打包 + 部署可运行 | ✅ |
| T14 | 修改 CS003 余量后接口实时反映 | ✅ |
| T15 | 数据库不可用时登录/课程接口返回 500，恢复后正常 | ✅ |

## 3. 详细结果

### T01 / T02 登录成功

请求：`POST /course-system/api/login`，`Content-Type: application/x-www-form-urlencoded; charset=UTF-8`

| 断言 | 期望 | 实际 |
|---|---|---|
| HTTP 状态码 | 200 | 200 |
| `code` | `SUCCESS` | `SUCCESS` |
| `data.studentId` / `data.studentName` | 2026001 / 张三 | 一致 |
| 响应体是否含 password | 否 | 不含 |
| `Content-Type` | `application/json;charset=UTF-8` | 一致 |
| `Cache-Control` | `no-store` | `no-store` |
| `Set-Cookie` | 存在 JSESSIONID | 存在 |

T02 用 2026002 / demo456 重复，返回李四，结论一致。

### T03 / T04 认证失败

| 用例 | 期望 | 实际 |
|---|---|---|
| 2026001 + 错误密码 | 401 `INVALID_CREDENTIALS` | 一致 |
| 用该次请求的 Cookie 再查课程 | 401 | 一致（未建立有效登录态） |
| 9999999 + demo123 | 401 `INVALID_CREDENTIALS` | 一致 |

### T05 参数与请求格式

| 子场景 | 请求构造 | 期望 | 实际 |
|---|---|---|---|
| 缺少密码 | 只传 `studentId` | 400 `INVALID_PARAMETER` | 一致 |
| 空白学号 | `studentId=&password=demo123` | 400 | 一致 |
| 重复参数 | `studentId=2026001&studentId=2026002&password=...` | 400 | 一致 |
| 错误内容类型 | `application/json` | 400 | 一致 |
| 缺失内容类型 | 无 `Content-Type` | 400 | 一致 |
| 含查询字符串 | `POST /api/login?studentId=2026001` | 400 | 一致 |

### T06 未登录访问课程

`GET /api/courses`（无 Cookie）→ 401 `UNAUTHORIZED`，且响应**无 `Set-Cookie`**，证明未创建会话。

### T07 / T08 课程列表

| 断言 | 结果 |
|---|---|
| 状态码 200、`code=SUCCESS` | 通过 |
| `data` 为数组且长度 3 | 通过 |
| 每条记录字段集合恰为六字段 | 通过 |
| `credits` / `capacity` / `remaining` 为 JSON 数字 | 通过 |
| `courseId` 顺序 = `["CS001","CS002","CS004"]` | 通过 |
| 不含 `CS003` | 通过 |

### T09 会话保持

同一 Cookie 连续请求两次，均返回 200 且 3 条记录，无需重新登录。

### T10 会话失效

| 方式 | 结果 |
|---|---|
| 无效 JSESSIONID 请求接口 | 401 `UNAUTHORIZED` |
| 浏览器直接打开 `courses.html`（无会话） | 页面提示“登录状态已失效”，1.5 秒后跳转 `index.html`（截图验证） |

### T11 登录失败使旧会话失效

先登录成功（会话 A），再用会话 A 发起错误密码登录 → 401；随后用会话 A 请求课程 → 401，证明旧会话已被失效。

### T12 分层边界（直接调用，不经容器）

| 断言 | 结果 |
|---|---|
| `CourseDao.findAllCourses()` 返回 4 门 | 通过 |
| 按 `courseId` 升序 | 通过 |
| `findStudentById("2026001")` 返回张三 / demo123 | 通过 |
| `findStudentById("2026001 ")` 返回 null（尾随空格敏感） | 通过 |
| `CourseService.getAvailableCourses()` 返回 3 门 | 通过 |
| 不含 CS003（满员过滤） | 通过 |
| `Student` 的 record 组件仅 `studentId`、`studentName` | 通过 |
| 密码区分大小写（`DEMO123` 失败） | 通过 |
| 空学号、空白密码、不存在学号均返回 null | 通过 |

### T13 干净环境构建与部署

1. 使用**全新本地仓库** `-Dmaven.repo.local=/tmp/m2-clean` 执行 `mvn clean package` → 成功；
2. 清空 `webapps/course-system*` 后部署新 WAR → 启动正常；
3. 回归 T01–T11 全部通过。

另：用四个分层 ZIP + 标准 `pom.xml` + 公共 Model 在空目录重建，编译产物与主项目 `target/classes` **逐字节一致**。

### T14 数据实时性

| 操作 | 期望 | 实际 |
|---|---|---|
| `UPDATE course SET remaining=1 WHERE course_id='CS003'` 后请求 | 列表出现 CS003 且余量 1 | 一致 |
| 恢复 `remaining=0` 后请求 | CS003 消失，回到 3 门 | 一致 |

### T15 数据库故障

| 场景 | 期望 | 实际 |
|---|---|---|
| 配置指向不存在的库，登录 | 500 `INTERNAL_ERROR` | 一致 |
| 应用凭据失效，已登录会话请求课程 | 500 `INTERNAL_ERROR` | 一致 |
| 恢复数据库后请求 | 200 且 3 门课程 | 一致 |

两种故障均未返回 `INVALID_CREDENTIALS`，也未伪造空课程列表。

## 4. 补充边界与安全测试

| 检查 | 结果 |
|---|---|
| `GET /api/login`、`POST /api/courses` | 405（Tomcat 默认处理） |
| 未声明路径 | 404 |
| 学号含 `"`、`\`、中文、`</script>` | 响应仍为合法 JSON，状态码 400/401 |
| 400/401 响应头 | 均含 `application/json` 与 `no-store` |
| 重复登录 | 换发新的 JSESSIONID |
| 会话 Cookie 属性 | `Path=/course-system`、`HttpOnly` |
| 两个浏览器会话隔离 | 未登录会话请求仍 401 |
| 全部课程余量为 0 | 200 `data=[]`，页面显示“暂无可选课程” |
| `init.sql` 重复执行 | 数据量不变（2 学生 / 4 课程） |
| 前端禁用项 | 无 localStorage/sessionStorage、无绝对地址、无 innerHTML、无 CDN |
| 表头排序 / 刷新 | 纯前端排序与重新请求，接口返回顺序不变（仍为 courseId 升序） |
| 安全响应头 | 200/400/401 均带 `X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: no-referrer` |

## 5. 结论

T01–T15 全部通过；补充边界与安全检查全部通过；最终版本在干净仓库可构建、可部署。

未覆盖项：真正的 30 分钟会话超时未做长时间等待验证（`setMaxInactiveInterval(1800)` 已由代码保证）；高并发压测不在本实验范围。

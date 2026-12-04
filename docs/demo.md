# 演示脚本（约 5 分钟）

> 用途：课堂演示、答辩或自测。每一步都可在浏览器 + 开发者工具中完成，也可用 curl 复现。

## 准备

1. 启动 MySQL（开机自启）与 Tomcat：
   ```sh
   ~/apps/apache-tomcat-10.1.62/bin/startup.sh
   ```
2. 浏览器打开 <http://localhost:8080/course-system/index.html>

## 第 1 步：登录成功（30 秒）

- 输入 `2026001` / `demo123` → 登录
- 预期：跳到课程页，显示“可选课程”与 3 门课：CS001、CS002、CS004
- 讲解点：登录成功后服务端新建会话（`JSESSIONID`），前端只保存会话 Cookie，不保存密码

## 第 2 步：看“六个字段”（30 秒）

- 表格列：课程编号、课程名称、教师姓名、学分、课程容量、剩余名额
- 顶部统计：3 门 / 合计学分 11 / 剩余名额 43
- 讲解点：CS003 数据库原理剩余 0，被 Service 过滤掉，因此只有 3 门

## 第 3 步：演示表头排序与刷新（30 秒）

- 点“剩余名额”表头 → 按余量升序；再点一次 → 降序
- 点“刷新” → 重新请求接口，右上角更新时间变化
- 讲解点：排序是**纯前端展示**，接口返回顺序始终按 `courseId` 升序（符合契约）

## 第 4 步：登录失败与参数校验（60 秒）

1. 退出登录（清 Cookie 或开无痕窗口），用 `2026001` + 错误密码
   - 预期：401，页面红字“学号或密码错误”，停留在登录页
2. 什么都不填直接点登录
   - 预期：输入框下方行内提示“请输入学号 / 请输入密码”，不发请求
3. 开发者工具 → Network，用 curl 复现参数错误：
   ```sh
   curl -i -X POST http://localhost:8080/course-system/api/login \
     -H 'Content-Type: application/x-www-form-urlencoded; charset=UTF-8' \
     --data 'studentId=&password=demo123'
   # HTTP/1.1 400 + INVALID_PARAMETER
   ```

## 第 5 步：会话保持与失效（60 秒）

1. 登录后按 F5 刷新 → 仍显示课程，无需重登
2. 开发者工具 → Application → Cookies 删除 `JSESSIONID` → 刷新
   - 预期：接口 401，页面提示“登录状态已失效”，1.5 秒后回到登录页

## 第 6 步：真实数据库（60 秒）

1. 用数据库客户端把 CS003 的 `remaining` 改为 1
2. 刷新页面 → CS003 立刻出现（共 4 门）
3. 改回 0 → 刷新 → CS003 消失
4. 讲解点：页面数据全部来自 MySQL 查询，没有任何硬编码（T14）

## 第 7 步：数据库故障（60 秒，可选）

1. 临时把 Tomcat 的 `setenv.sh` 中 `COURSE_DB_URL` 指向不存在的库并重启
2. 登录 → 500 `INTERNAL_ERROR`；已登录请求课程 → 500
3. 恢复配置重启 → 一切正常
4. 讲解点：绝不伪造空列表或登录失败（T15）

## 第 8 步：代码结构（60 秒）

打开 IDE 展示四层：

- `controller/LoginServlet.java`：参数校验、会话、JSON
- `service/CourseService.java`：业务规则（密码比较、余量过滤）
- `dao/CourseDao.java`：SQL、连接、结果映射
- `model/*.java`：三个 record 与指南逐字一致

讲解点：Controller 不查库、Service 不碰 HTTP、DAO 不做业务。

## 常见提问

| 问题 | 回答要点 |
|---|---|
| 为什么只有两个接口？ | 指南 2.2 明确不要求选课/管理员等，增加了反而改变契约 |
| 会话怎么防篡改？ | 会话数据在服务端，Cookie 只有随机 ID；登录成功换发新会话 |
| SQL 注入怎么防？ | 全部 `PreparedStatement` 参数绑定 |
| 密码为什么明文？ | 教学简化；生产应使用 bcrypt/Argon2 加盐哈希 |
| 并发安全怎么保证？ | 每次查询独立连接、无共享可变状态；本实验无写操作 |
| 数据为什么是 3 门？ | CS003 满员（remaining=0），Service 按 `remaining > 0` 过滤 |

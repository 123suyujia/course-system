package edu.course.controller;

import edu.course.dao.CourseDao;
import edu.course.model.Student;
import edu.course.service.CourseService;

import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.IOException;
import java.util.Locale;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * 登录接口：POST /course-system/api/login
 * 只负责 Servlet 映射、HTTP 参数解析、Session 管理与 JSON 响应。
 */
@WebServlet("/api/login")
public class LoginServlet extends HttpServlet {

    private static final long serialVersionUID = 1L;

    private static final Logger LOG = Logger.getLogger(LoginServlet.class.getName());

    /** 业务对象由容器创建的 Servlet 实例共用，内部无可变状态。 */
    private final CourseService service = new CourseService(new CourseDao());

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws IOException {
        try {
            // 读取表单参数前先设置请求字符编码
            request.setCharacterEncoding("UTF-8");

            if (request.getQueryString() != null || !isFormUrlEncoded(request)) {
                invalidateSessionQuietly(request);
                Json.write(response, 400, "INVALID_PARAMETER", "学号和密码参数无效", null);
                return;
            }

            String[] studentIds = request.getParameterValues("studentId");
            String[] passwords = request.getParameterValues("password");
            if (!isSingleNonBlank(studentIds) || !isSingleNonBlank(passwords)) {
                invalidateSessionQuietly(request);
                Json.write(response, 400, "INVALID_PARAMETER", "学号和密码参数无效", null);
                return;
            }

            Student student = service.login(studentIds[0], passwords[0]);
            if (student == null) {
                invalidateSessionQuietly(request);
                Json.write(response, 401, "INVALID_CREDENTIALS", "学号或密码错误", null);
                return;
            }

            // 登录成功：旧会话失效，建立新会话并保存学号
            HttpSession oldSession = request.getSession(false);
            if (oldSession != null) {
                oldSession.invalidate();
            }
            HttpSession session = request.getSession(true);
            session.setAttribute("studentId", student.studentId());
            session.setMaxInactiveInterval(1800);

            String data = "{\"studentId\":" + Json.quote(student.studentId())
                    + ",\"studentName\":" + Json.quote(student.studentName()) + "}";
            Json.write(response, 200, "SUCCESS", "登录成功", data);
        } catch (RuntimeException e) {
            // 记录异常类型即可，不记录密码、连接串或会话 ID
            LOG.log(Level.SEVERE, "登录处理失败: {0}", e.getClass().getName());
            invalidateSessionQuietly(request);
            Json.write(response, 500, "INTERNAL_ERROR", "服务器内部错误", null);
        }
    }

    private static boolean isFormUrlEncoded(HttpServletRequest request) {
        String contentType = request.getContentType();
        if (contentType == null) {
            return false;
        }
        int semicolon = contentType.indexOf(';');
        String mime = (semicolon >= 0 ? contentType.substring(0, semicolon) : contentType)
                .trim().toLowerCase(Locale.ROOT);
        return "application/x-www-form-urlencoded".equals(mime);
    }

    /** 参数必须恰好出现一次且非空白。 */
    private static boolean isSingleNonBlank(String[] values) {
        return values != null
                && values.length == 1
                && values[0] != null
                && !values[0].isBlank();
    }

    private static void invalidateSessionQuietly(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            try {
                session.invalidate();
            } catch (IllegalStateException ignored) {
                // 会话已被失效，忽略
            }
        }
    }
}

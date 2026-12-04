package edu.course.controller;

import edu.course.dao.CourseDao;
import edu.course.model.Course;
import edu.course.service.CourseService;

import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.IOException;
import java.util.List;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * 课程接口：GET /course-system/api/courses
 * 仅凭会话判定登录状态，不接受学号等参数代替会话认证。
 */
@WebServlet("/api/courses")
public class CourseServlet extends HttpServlet {

    private static final long serialVersionUID = 1L;

    private static final Logger LOG = Logger.getLogger(CourseServlet.class.getName());

    private final CourseService service = new CourseService(new CourseDao());

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
        try {
            // 只检查已有会话，未登录时不得主动创建新会话
            HttpSession session = request.getSession(false);
            Object studentId = (session == null) ? null : session.getAttribute("studentId");
            if (!(studentId instanceof String id) || id.isBlank()) {
                Json.write(response, 401, "UNAUTHORIZED", "请先登录", null);
                return;
            }

            List<Course> courses = service.getAvailableCourses();
            Json.write(response, 200, "SUCCESS", "查询成功", toJson(courses));
        } catch (RuntimeException e) {
            LOG.log(Level.SEVERE, "课程查询失败: {0}", e.getClass().getName());
            Json.write(response, 500, "INTERNAL_ERROR", "服务器内部错误", null);
        }
    }

    private static String toJson(List<Course> courses) {
        StringBuilder sb = new StringBuilder(256);
        sb.append('[');
        for (int i = 0; i < courses.size(); i++) {
            Course course = courses.get(i);
            if (i > 0) {
                sb.append(',');
            }
            sb.append("{\"courseId\":").append(Json.quote(course.courseId()))
              .append(",\"courseName\":").append(Json.quote(course.courseName()))
              .append(",\"teacherName\":").append(Json.quote(course.teacherName()))
              .append(",\"credits\":").append(course.credits())
              .append(",\"capacity\":").append(course.capacity())
              .append(",\"remaining\":").append(course.remaining())
              .append('}');
        }
        return sb.append(']').toString();
    }
}

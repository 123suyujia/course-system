package edu.course.service;

import edu.course.dao.CourseDao;
import edu.course.model.Course;
import edu.course.model.Student;
import edu.course.model.StudentAccount;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * 业务逻辑层：验证学生身份、筛选可选课程。
 * 不引用 Servlet/HTTP/Session 对象，不维护用户会话，不返回 HTTP 状态码。
 */
public class CourseService {

    private final CourseDao dao;

    /**
     * 接收非 null 的 DAO 实例并保存为依赖，不另行创建用于业务处理的 DAO。
     */
    public CourseService(CourseDao dao) {
        this.dao = Objects.requireNonNull(dao, "dao 不能为 null");
    }

    /**
     * 登录校验：参数 null 或空白返回 null；学号不存在或密码不一致返回 null；
     * 成功返回不含密码的 Student。
     */
    public Student login(String studentId, String password) {
        if (studentId == null || studentId.isBlank()) {
            return null;
        }
        if (password == null || password.isBlank()) {
            return null;
        }
        StudentAccount account = dao.findStudentById(studentId);
        if (account == null) {
            return null;
        }
        // 完整、区分大小写地比较密码；不做任何大小写转换或去空格
        if (!account.password().equals(password)) {
            return null;
        }
        return new Student(account.studentId(), account.studentName());
    }

    /**
     * 可选课程：仅保留 remaining > 0 的课程，保持 courseId 升序；无符合条件时返回空 List。
     */
    public List<Course> getAvailableCourses() {
        List<Course> available = new ArrayList<>();
        for (Course course : dao.findAllCourses()) {
            if (course.remaining() > 0) {
                available.add(course);
            }
        }
        return List.copyOf(available);
    }
}

package edu.course.dao;

import edu.course.model.Course;
import edu.course.model.StudentAccount;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

/**
 * 数据访问层：自行编写数据库连接、查询、结果映射与资源释放逻辑。
 * 只做查询，不实现增删改；不实现登录验证或课程筛选等业务规则。
 */
public class CourseDao {

    private static final String ENV_URL = "COURSE_DB_URL";
    private static final String ENV_USER = "COURSE_DB_USER";
    private static final String ENV_PASSWORD = "COURSE_DB_PASSWORD";

    /**
     * 学号精确匹配：使用 BINARY 比较，同时做到大小写敏感与尾随空格敏感。
     * 注意 COLLATE utf8mb4_bin 仍属 PAD SPACE 规则，会忽略尾随空格，故不能使用。
     */
    private static final String SQL_FIND_STUDENT_BY_ID =
            "SELECT student_id, student_name, password "
            + "FROM student_account WHERE student_id = BINARY ?";

    private static final String SQL_FIND_ALL_COURSES =
            "SELECT course_id, course_name, teacher_name, credits, capacity, remaining "
            + "FROM course ORDER BY course_id";

    /**
     * 保持 public 无参构造；构造时不清空或重建数据库，连接推迟到查询时建立。
     */
    public CourseDao() {
    }

    /**
     * 按学号精确查询实验账号信息；找不到、null 或空字符串时返回 null。
     * 本方法不校验密码。
     */
    public StudentAccount findStudentById(String studentId) {
        try (Connection connection = openConnection();
             PreparedStatement statement = connection.prepareStatement(SQL_FIND_STUDENT_BY_ID)) {
            // 防止数据库异常时请求长时间挂起
            statement.setQueryTimeout(5);
            statement.setString(1, studentId);
            try (ResultSet rs = statement.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }
                return new StudentAccount(
                        rs.getString("student_id"),
                        rs.getString("student_name"),
                        rs.getString("password"));
            }
        } catch (SQLException e) {
            throw new IllegalStateException("查询学生账号失败", e);
        }
    }

    /**
     * 返回全部课程（含满员课程），按 courseId 升序；无数据时返回空 List，不返回 null。
     */
    public List<Course> findAllCourses() {
        List<Course> courses = new ArrayList<>();
        try (Connection connection = openConnection();
             PreparedStatement statement = connection.prepareStatement(SQL_FIND_ALL_COURSES)) {
            statement.setQueryTimeout(5);
            try (ResultSet rs = statement.executeQuery()) {
                while (rs.next()) {
                    courses.add(new Course(
                            rs.getString("course_id"),
                            rs.getString("course_name"),
                            rs.getString("teacher_name"),
                            rs.getInt("credits"),
                            rs.getInt("capacity"),
                            rs.getInt("remaining")));
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException("查询课程列表失败", e);
        }
        return List.copyOf(courses);
    }

    /**
     * 每次查询独立建立连接，不在请求之间共享 Connection/Statement/ResultSet。
     * 连接配置统一取自 Tomcat 进程环境变量。
     */
    private Connection openConnection() throws SQLException {
        String url = System.getenv(ENV_URL);
        String user = System.getenv(ENV_USER);
        String password = System.getenv(ENV_PASSWORD);
        if (url == null || url.isBlank()) {
            throw new IllegalStateException("缺少数据库连接配置 " + ENV_URL);
        }
        loadDriver();
        return DriverManager.getConnection(url, user, password);
    }

    /**
     * 显式加载驱动，确保 WEB-INF/lib 中的驱动对 DriverManager 可见。
     */
    private static void loadDriver() {
        try {
            Class.forName("com.mysql.cj.jdbc.Driver");
        } catch (ClassNotFoundException e) {
            throw new IllegalStateException("未找到数据库驱动", e);
        }
    }
}

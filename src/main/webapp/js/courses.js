/**
 * 课程页：加载可选课程并渲染表格。
 * 401 时提示重新登录并返回登录页；空列表显示“暂无可选课程”。
 */
(function () {
    'use strict';

    var tbody = document.getElementById('course-rows');
    var statusText = document.getElementById('course-status');
    var emptyText = document.getElementById('course-empty');

    function cell(text) {
        var td = document.createElement('td');
        td.textContent = String(text);
        return td;
    }

    function render(courses) {
        tbody.replaceChildren();
        courses.forEach(function (course) {
            var tr = document.createElement('tr');
            tr.appendChild(cell(course.courseId));
            tr.appendChild(cell(course.courseName));
            tr.appendChild(cell(course.teacherName));
            tr.appendChild(cell(course.credits));
            tr.appendChild(cell(course.capacity));
            tr.appendChild(cell(course.remaining));
            tbody.appendChild(tr);
        });
    }

    function backToLogin(tip) {
        statusText.textContent = tip;
        emptyText.hidden = true;
        tbody.replaceChildren();
        window.setTimeout(function () {
            window.location.replace('index.html');
        }, 1500);
    }

    async function loadCourses() {
        try {
            var response = await fetch('./api/courses', { credentials: 'same-origin' });

            if (response.status === 401) {
                backToLogin('登录状态已失效，请重新登录…');
                return;
            }

            if (!response.ok) {
                statusText.textContent = '课程加载失败，请稍后重试';
                return;
            }

            var result = await response.json();
            if (!result || result.code !== 'SUCCESS') {
                statusText.textContent = '课程加载失败，请稍后重试';
                return;
            }

            var courses = Array.isArray(result.data) ? result.data : [];
            if (courses.length === 0) {
                emptyText.hidden = false;
                return;
            }

            emptyText.hidden = true;
            render(courses);
        } catch (networkError) {
            statusText.textContent = '网络异常，无法连接服务器';
        }
    }

    loadCourses();
})();

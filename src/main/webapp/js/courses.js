/**
 * 课程页交互：加载可选课程、统计汇总、表头排序、刷新、
 * 加载/空/错误状态与 401 引导。
 * 所有课程文本均通过 textContent 写入，不拼接 HTML。
 */
(function () {
    'use strict';

    var skeleton = document.getElementById('skeleton');
    var statusEl = document.getElementById('status');
    var emptyEl = document.getElementById('empty');
    var tableWrap = document.getElementById('table-wrap');
    var tbody = document.getElementById('course-rows');
    var statsEl = document.getElementById('stats');
    var statCount = document.getElementById('stat-count');
    var statCredits = document.getElementById('stat-credits');
    var statSeats = document.getElementById('stat-seats');
    var errorBox = document.getElementById('error-box');
    var errorText = document.getElementById('error-text');
    var retryButton = document.getElementById('retry-button');
    var updatedEl = document.getElementById('updated');
    var refreshButton = document.getElementById('refresh-button');

    var redirecting = false;
    var loading = false;
    var lastCourses = [];
    var sortKey = null;
    var sortDir = 1;

    function resetView() {
        skeleton.hidden = false;
        tableWrap.hidden = true;
        emptyEl.hidden = true;
        errorBox.hidden = true;
        statsEl.hidden = true;
        statusEl.textContent = '';
        statusEl.classList.remove('is-warn');
        updatedEl.hidden = true;
    }

    function showError(message) {
        skeleton.hidden = true;
        tableWrap.hidden = true;
        emptyEl.hidden = true;
        statsEl.hidden = true;
        errorText.textContent = message;
        errorBox.hidden = false;
    }

    function showEmpty() {
        skeleton.hidden = true;
        tableWrap.hidden = true;
        errorBox.hidden = true;
        statsEl.hidden = true;
        emptyEl.hidden = false;
    }

    function backToLogin(tip) {
        if (redirecting) {
            return;
        }
        redirecting = true;
        skeleton.hidden = true;
        tableWrap.hidden = true;
        emptyEl.hidden = true;
        errorBox.hidden = true;
        statusEl.textContent = tip;
        statusEl.classList.add('is-warn');
        window.setTimeout(function () {
            window.location.replace('index.html');
        }, 1500);
    }

    /* ---------------- 排序（纯前端展示，不改变接口数据） ---------------- */

    function sortCourses(courses) {
        if (!sortKey) {
            return courses.slice();
        }
        return courses.slice().sort(function (a, b) {
            var left = a[sortKey];
            var right = b[sortKey];
            if (typeof left === 'string') {
                return left.localeCompare(right, 'zh-CN') * sortDir;
            }
            return (left - right) * sortDir;
        });
    }

    function updateSortIndicators() {
        Array.prototype.forEach.call(document.querySelectorAll('th[data-sort]'), function (th) {
            if (th.dataset.sort === sortKey) {
                th.setAttribute('aria-sort', sortDir > 0 ? 'ascending' : 'descending');
            } else {
                th.setAttribute('aria-sort', 'none');
            }
        });
    }

    function bindSorting() {
        Array.prototype.forEach.call(document.querySelectorAll('th[data-sort] .sort'), function (button) {
            button.addEventListener('click', function () {
                var key = button.parentElement.dataset.sort;
                if (sortKey === key) {
                    sortDir = -sortDir;
                } else {
                    sortKey = key;
                    sortDir = 1;
                }
                updateSortIndicators();
                if (!loading && lastCourses.length) {
                    render(lastCourses);
                }
            });
        });
    }

    /* ---------------- 渲染 ---------------- */

    function cell(label, content, className) {
        var td = document.createElement('td');
        td.dataset.label = label;
        if (className) {
            td.className = className;
        }
        if (typeof content === 'string') {
            td.textContent = content;
        } else {
            td.appendChild(content);
        }
        return td;
    }

    function codeCell(code) {
        var span = document.createElement('span');
        span.className = 'code';
        span.textContent = String(code);
        return cell('课程编号', span);
    }

    function nameCell(name) {
        var span = document.createElement('span');
        span.className = 'course-name';
        span.textContent = String(name);
        return cell('课程名称', span);
    }

    function teacherCell(name) {
        var text = String(name || '');
        var wrap = document.createElement('span');
        wrap.className = 'teacher';

        var avatar = document.createElement('i');
        avatar.className = 'avatar';
        avatar.setAttribute('aria-hidden', 'true');
        avatar.textContent = Array.from(text)[0] || '?';

        var label = document.createElement('span');
        label.textContent = text;

        wrap.appendChild(avatar);
        wrap.appendChild(label);
        return cell('教师姓名', wrap);
    }

    function seatsCell(remaining, capacity) {
        var number = Number(remaining);
        var total = Number(capacity);
        var percent = total > 0 ? Math.round((number / total) * 100) : 0;
        percent = Math.max(0, Math.min(100, percent));

        var wrap = document.createElement('div');
        wrap.className = 'seats';

        var value = document.createElement('span');
        value.className = 'seats-num';
        value.textContent = String(number);

        var bar = document.createElement('span');
        bar.className = 'progress' + (percent >= 50 ? '' : percent >= 20 ? ' is-mid' : ' is-low');
        bar.setAttribute('aria-hidden', 'true');

        var fill = document.createElement('i');
        fill.style.width = percent + '%';
        bar.appendChild(fill);

        wrap.appendChild(value);
        wrap.appendChild(bar);
        return cell('剩余名额', wrap);
    }

    function render(courses) {
        var sorted = sortCourses(courses);

        tbody.replaceChildren();
        sorted.forEach(function (course) {
            var tr = document.createElement('tr');
            tr.appendChild(codeCell(course.courseId));
            tr.appendChild(nameCell(course.courseName));
            tr.appendChild(teacherCell(course.teacherName));
            tr.appendChild(cell('学分', String(course.credits), 'num'));
            tr.appendChild(cell('课程容量', String(course.capacity), 'num'));
            tr.appendChild(seatsCell(course.remaining, course.capacity));
            tbody.appendChild(tr);
        });

        var credits = courses.reduce(function (sum, course) {
            return sum + (Number(course.credits) || 0);
        }, 0);
        var seats = courses.reduce(function (sum, course) {
            return sum + (Number(course.remaining) || 0);
        }, 0);

        statCount.textContent = String(courses.length);
        statCredits.textContent = String(credits);
        statSeats.textContent = String(seats);

        skeleton.hidden = true;
        tableWrap.hidden = false;
        statsEl.hidden = false;
        updatedEl.textContent = '更新于 ' + new Date().toLocaleTimeString('zh-CN', { hour12: false });
        updatedEl.hidden = false;
    }

    /* ---------------- 加载 ---------------- */

    async function loadCourses() {
        if (loading) {
            return;
        }
        loading = true;
        refreshButton.disabled = true;
        resetView();

        try {
            var response = await fetch('./api/courses', { credentials: 'same-origin' });

            if (response.status === 401) {
                backToLogin('登录状态已失效，正在返回登录页…');
                return;
            }

            if (!response.ok) {
                showError('课程加载失败（HTTP ' + response.status + '），请稍后重试。');
                return;
            }

            var result = await response.json();
            if (!result || result.code !== 'SUCCESS' || !Array.isArray(result.data)) {
                showError('课程数据格式异常，请稍后重试。');
                return;
            }

            lastCourses = result.data;
            if (result.data.length === 0) {
                showEmpty();
                return;
            }

            render(result.data);
        } catch (networkError) {
            showError('网络异常，无法连接服务器。');
        } finally {
            loading = false;
            refreshButton.disabled = false;
        }
    }

    retryButton.addEventListener('click', loadCourses);
    refreshButton.addEventListener('click', loadCourses);
    bindSorting();
    updateSortIndicators();
    loadCourses();
})();

/**
 * 登录页：调用登录接口，成功后跳转课程页。
 * 结果以 HTTP 状态码与响应中的 code 为准，不依赖 message 文本。
 */
(function () {
    'use strict';

    var form = document.getElementById('login-form');
    var errorBox = document.getElementById('login-error');
    var submitButton = document.getElementById('login-button');

    function showError(text) {
        errorBox.textContent = text;
        errorBox.hidden = false;
    }

    function clearError() {
        errorBox.textContent = '';
        errorBox.hidden = true;
    }

    form.addEventListener('submit', async function (event) {
        event.preventDefault();
        clearError();

        var studentId = document.getElementById('studentId').value;
        var password = document.getElementById('password').value;

        submitButton.disabled = true;
        try {
            var response = await fetch('./api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
                },
                body: new URLSearchParams({
                    studentId: studentId,
                    password: password
                }),
                credentials: 'same-origin'
            });

            var result = null;
            try {
                result = await response.json();
            } catch (parseError) {
                result = null;
            }

            if (response.status === 200 && result && result.code === 'SUCCESS') {
                window.location.href = 'courses.html';
                return;
            }

            if (result && typeof result.message === 'string' && result.message.length > 0) {
                showError(result.message);
            } else if (response.status === 400) {
                showError('学号和密码不能为空');
            } else {
                showError('登录失败，请稍后重试');
            }
        } catch (networkError) {
            showError('网络异常，无法连接服务器');
        } finally {
            submitButton.disabled = false;
        }
    });
})();

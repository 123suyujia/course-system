/**
 * 登录页交互
 * 结果以 HTTP 状态码与响应 code 为准，不依赖 message 文本。
 */
(function () {
    'use strict';

    var form = document.getElementById('login-form');
    var studentIdInput = document.getElementById('studentId');
    var passwordInput = document.getElementById('password');
    var studentIdHint = document.getElementById('studentId-hint');
    var passwordHint = document.getElementById('password-hint');
    var errorBox = document.getElementById('login-error');
    var submitButton = document.getElementById('login-button');
    var submitLabel = submitButton.querySelector('.btn-label');
    var spinner = submitButton.querySelector('.spinner');
    var toggleButton = document.getElementById('toggle-password');
    var submitting = false;

    function fieldOf(input) {
        return input.closest('.field');
    }

    function setFieldInvalid(input, hint, invalid) {
        fieldOf(input).classList.toggle('is-invalid', invalid);
        hint.hidden = !invalid;
        input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    }

    function clearErrors() {
        setFieldInvalid(studentIdInput, studentIdHint, false);
        setFieldInvalid(passwordInput, passwordHint, false);
        errorBox.hidden = true;
        errorBox.textContent = '';
    }

    function showAlert(message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
    }

    function validate() {
        var firstInvalid = null;

        var missingId = studentIdInput.value.trim() === '';
        setFieldInvalid(studentIdInput, studentIdHint, missingId);
        if (missingId) {
            firstInvalid = studentIdInput;
        }

        var missingPassword = passwordInput.value === '';
        setFieldInvalid(passwordInput, passwordHint, missingPassword);
        if (missingPassword && !firstInvalid) {
            firstInvalid = passwordInput;
        }

        if (firstInvalid) {
            firstInvalid.focus();
        }
        return firstInvalid === null;
    }

    function setLoading(loading) {
        submitting = loading;
        submitButton.disabled = loading;
        spinner.hidden = !loading;
        submitLabel.textContent = loading ? '登录中…' : '登录';
    }

    toggleButton.addEventListener('click', function () {
        var showing = passwordInput.type === 'text';
        passwordInput.type = showing ? 'password' : 'text';
        toggleButton.setAttribute('aria-pressed', showing ? 'false' : 'true');
        toggleButton.setAttribute('aria-label', showing ? '显示密码' : '隐藏密码');
        passwordInput.focus();
    });

    [studentIdInput, passwordInput].forEach(function (input) {
        input.addEventListener('input', function () {
            if (input === studentIdInput) {
                setFieldInvalid(input, studentIdHint, false);
            } else {
                setFieldInvalid(input, passwordHint, false);
            }
            errorBox.hidden = true;
        });
    });

    form.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (submitting) {
            return;
        }
        clearErrors();
        if (!validate()) {
            return;
        }

        setLoading(true);
        try {
            var response = await fetch('./api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
                },
                body: new URLSearchParams({
                    studentId: studentIdInput.value,
                    password: passwordInput.value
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
                showAlert(result.message);
            } else if (response.status === 400) {
                showAlert('学号和密码不能为空');
            } else {
                showAlert('登录失败，请稍后重试');
            }
            passwordInput.select();
        } catch (networkError) {
            showAlert('网络异常，无法连接服务器，请稍后重试');
        } finally {
            if (window.location.pathname.indexOf('courses.html') === -1) {
                setLoading(false);
            }
        }
    });
})();

package edu.course.controller;

import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;

/**
 * 本层辅助类：按公共契约输出 JSON 响应。
 * 不引入任何 JSON 库，字符串按 JSON 规范转义。
 */
final class Json {

    private Json() {
    }

    /**
     * 统一响应格式：{"code":..,"message":..,"data":..}
     *
     * @param dataJson 已序列化好的 JSON 片段；null 表示 JSON null
     */
    static void write(HttpServletResponse response, int status,
                      String code, String message, String dataJson) throws IOException {
        StringBuilder body = new StringBuilder(256);
        body.append("{\"code\":").append(quote(code))
            .append(",\"message\":").append(quote(message))
            .append(",\"data\":").append(dataJson == null ? "null" : dataJson)
            .append('}');

        response.setStatus(status);
        response.setCharacterEncoding("UTF-8");
        response.setContentType("application/json;charset=UTF-8");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("X-Frame-Options", "DENY");
        response.setHeader("Referrer-Policy", "no-referrer");
        response.getWriter().write(body.toString());
    }

    /**
     * 合法 JSON 字符串字面量：转义双引号、反斜杠与控制字符。
     */
    static String quote(String value) {
        if (value == null) {
            return "null";
        }
        StringBuilder sb = new StringBuilder(value.length() + 16);
        sb.append('"');
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                case '\b' -> sb.append("\\b");
                case '\f' -> sb.append("\\f");
                default -> {
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
                }
            }
        }
        return sb.append('"').toString();
    }
}

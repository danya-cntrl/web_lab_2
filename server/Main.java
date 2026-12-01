package server;

import com.fastcgi.FCGIInterface;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class Main {
    private static final Set<Double> ALLOWED_R = Set.of(1.0, 1.5, 2.0, 2.5, 3.0);

    private static final List<String> RESULTS = new ArrayList<>();

    public static void main(String[] args) {
        FCGIInterface fastCgi = new FCGIInterface();

        while (fastCgi.FCGIaccept() >= 0) {
            String path = System.getProperty("REQUEST_URI", "").split("\\?", 2)[0];
            if ("/history".equals(path)) {
                handleHistory();
            } else {
                handleRequest();
            }
        }
    }

    private static void handleHistory() {
        String method = System.getProperty("REQUEST_METHOD", "");
        if ("DELETE".equals(method)) {
            RESULTS.clear();
        } else if (!"GET".equals(method)) {
            sendJson("405 Method Not Allowed", "{\"error\":\"Используйте GET или DELETE\"}", "GET, DELETE");
            return;
        }

        sendJson("200 OK", "[" + String.join(",", RESULTS) + "]");
    }

    private static void handleRequest() {
        long startTime = System.nanoTime();

        try {
            Map<String, String> params = parseQuery(System.getProperty("QUERY_STRING", ""));

            int x = Integer.parseInt(params.get("x"));
            double y = parseDecimal(params.get("y"));
            double r = parseDecimal(params.get("r"));

            if (x < -5 || x > 3 || y <= -5 || y >= 3 || !ALLOWED_R.contains(r)) {
                throw new IllegalArgumentException("Координаты или радиус вне допустимого диапазона");
            }

            boolean inside = isInside(x, y, r);
            Instant checkedAt = Instant.now();
            double elapsedMs = (System.nanoTime() - startTime) / 1_000_000.0;

            String json = String.format(Locale.ROOT,
                    "{\"x\":%d,\"y\":%s,\"r\":%s,\"inside\":%b,\"time\":\"%s\",\"elapsedMs\":%.3f}",
                    x, y, r, inside, checkedAt, elapsedMs);

            RESULTS.add(json);
            sendJson("200 OK", json);
        } catch (IllegalArgumentException error) {
            sendJson("400 Bad Request", "{\"error\":\"Проверьте значения X, Y и R\"}");
        }
    }

    private static Map<String, String> parseQuery(String query) {
        Map<String, String> params = new HashMap<>();

        for (String part : query.split("&", -1)) {
            String[] pair = part.split("=", 2);
            if (pair.length != 2) {
                throw new IllegalArgumentException("Некорректный параметр запроса");
            }

            String name = URLDecoder.decode(pair[0], StandardCharsets.UTF_8);
            String value = URLDecoder.decode(pair[1], StandardCharsets.UTF_8).trim();

            if (params.putIfAbsent(name, value) != null) {
                throw new IllegalArgumentException("Параметр передан несколько раз");
            }
        }

        if (!params.keySet().equals(Set.of("x", "y", "r"))) {
            throw new IllegalArgumentException("Ожидаются параметры X, Y и R");
        }

        return params;
    }

    private static double parseDecimal(String value) {
        String normalized = value.replace(',', '.');

        if (!normalized.matches("-?\\d+(\\.\\d+)?")) {
            throw new IllegalArgumentException("Некорректное число");
        }

        double number = Double.parseDouble(normalized);
        if (!Double.isFinite(number)) {
            throw new IllegalArgumentException("Число должно быть конечным");
        }

        return number;
    }

    private static boolean isInside(double x, double y, double r) {
        return isInsideCircle(x, y, r)
                || isInsideRect(x, y, r)
                || isInsideTriangle(x, y, r);
    }

    private static boolean isInsideCircle(double x, double y, double r) {
        return x <= 0 && y >= 0 && x * x + y * y <= r * r;
    }

    private static boolean isInsideRect(double x, double y, double r) {
        return x >= -r / 2 && x <= 0 && y >= -r && y <= 0;
    }

    private static boolean isInsideTriangle(double x, double y, double r) {
        return x >= 0 && x <= r && y >= (x - r) / 2 && y <= 0;
    }

    private static void sendJson(String status, String json) {
        sendJson(status, json, null);
    }

    private static void sendJson(String status, String json, String allowedMethods) {
        System.out.println("Status: " + status);
        if (allowedMethods != null) {
            System.out.println("Allow: " + allowedMethods);
        }
        System.out.println("Content-Type: application/json; charset=UTF-8");
        System.out.println("Cache-Control: no-store");
        System.out.println();
        System.out.print(json);
        System.out.flush();
    }
}
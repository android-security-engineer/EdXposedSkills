package com.elderdrivers.edxp.agent.serialize;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Array;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.IdentityHashMap;

/**
 * 把任意 Java 对象安全地转成 org.json 可承载的值,回传给 AI Agent。
 *
 * <p>核心约束:<strong>绝不抛异常、绝不 OOM、绝不无限递归</strong>。任何越界都截断并打标记。
 * <ul>
 *   <li>基本类型 / 包装 / String → JSON 原生值(直观易读)。</li>
 *   <li>数组 → JSON 数组,超长截断;{@code byte[]} 给长度 + 前若干字节 hex。</li>
 *   <li>复杂对象 → {@code {class, toString, identityHash[, fields]}}。</li>
 *   <li>循环引用 → {@code {cycle:true, ...}};预算(深度/节点/字段/串长)用尽即截断。</li>
 * </ul>
 *
 * <p>每个待序列化的值应新建一个实例(预算独立)。非线程安全。
 */
public final class ValueSerializer {

    private static final int MAX_DEPTH = 2;
    private static final int MAX_ARRAY = 64;
    private static final int MAX_FIELDS = 32;
    private static final int MAX_STRING = 4096;
    private static final int MAX_NODES = 500;
    private static final int MAX_BYTES = 128; // byte[] 最多 hex 前 128 字节

    private final boolean includeFields;
    private final IdentityHashMap<Object, Boolean> seen = new IdentityHashMap<>();
    private int nodes = 0;

    public ValueSerializer(boolean includeFields) {
        this.includeFields = includeFields;
    }

    /** 顶层入口。任何异常都被吞掉并转成一个描述性字符串。 */
    public Object toJson(Object o) {
        try {
            return convert(o, MAX_DEPTH);
        } catch (Throwable t) {
            return "…(serialization error: " + t.getClass().getSimpleName() + ")";
        }
    }

    private Object convert(Object o, int depth) {
        if (++nodes > MAX_NODES) {
            return "…(truncated: node budget exceeded)";
        }
        if (o == null) {
            return JSONObject.NULL;
        }
        if (o instanceof String) {
            return capString((String) o);
        }
        if (o instanceof Boolean || o instanceof Number) {
            return o; // org.json 直接承载
        }
        if (o instanceof Character) {
            return o.toString();
        }
        Class<?> c = o.getClass();
        if (c.isArray()) {
            return convertArray(o, depth);
        }
        return convertObject(o, depth);
    }

    private Object convertArray(Object arr, int depth) {
        Class<?> comp = arr.getClass().getComponentType();
        if (comp == byte.class) {
            return convertBytes((byte[]) arr);
        }
        int len = Array.getLength(arr);
        JSONArray out = new JSONArray();
        int n = Math.min(len, MAX_ARRAY);
        for (int i = 0; i < n; i++) {
            if (nodes > MAX_NODES) {
                break;
            }
            out.put(wrap(convert(Array.get(arr, i), depth - 1)));
        }
        if (len > MAX_ARRAY) {
            JSONObject tail = new JSONObject();
            put(tail, "truncated", true);
            put(tail, "length", len);
            out.put(tail);
        }
        return out;
    }

    private Object convertBytes(byte[] b) {
        JSONObject o = new JSONObject();
        put(o, "class", "byte[]");
        put(o, "length", b.length);
        int n = Math.min(b.length, MAX_BYTES);
        StringBuilder hex = new StringBuilder(n * 2);
        for (int i = 0; i < n; i++) {
            hex.append(Character.forDigit((b[i] >> 4) & 0xF, 16));
            hex.append(Character.forDigit(b[i] & 0xF, 16));
        }
        put(o, "hex", hex.toString());
        if (b.length > MAX_BYTES) {
            put(o, "truncated", true);
        }
        return o;
    }

    private Object convertObject(Object o, int depth) {
        if (seen.containsKey(o)) {
            JSONObject cyc = new JSONObject();
            put(cyc, "class", o.getClass().getName());
            put(cyc, "cycle", true);
            put(cyc, "identityHash", System.identityHashCode(o));
            return cyc;
        }
        JSONObject out = new JSONObject();
        put(out, "class", o.getClass().getName());
        put(out, "identityHash", System.identityHashCode(o));
        put(out, "toString", safeToString(o));

        if (includeFields && depth > 0) {
            seen.put(o, Boolean.TRUE);
            JSONObject fields = new JSONObject();
            int count = 0;
            for (Field f : declaredFields(o.getClass())) {
                if (count >= MAX_FIELDS || nodes > MAX_NODES) {
                    break;
                }
                if (Modifier.isStatic(f.getModifiers())) {
                    continue;
                }
                try {
                    f.setAccessible(true);
                    put(fields, f.getName(), wrap(convert(f.get(o), depth - 1)));
                    count++;
                } catch (Throwable ignored) {
                    // 某些字段可能因隐藏 API 限制不可访问,跳过
                }
            }
            put(out, "fields", fields);
            seen.remove(o);
        }
        return out;
    }

    private Field[] declaredFields(Class<?> c) {
        try {
            return c.getDeclaredFields();
        } catch (Throwable t) {
            return new Field[0];
        }
    }

    private Object capString(String s) {
        if (s.length() <= MAX_STRING) {
            return s;
        }
        return s.substring(0, MAX_STRING) + "…(+" + (s.length() - MAX_STRING) + " chars)";
    }

    private String safeToString(Object o) {
        try {
            String s = o.toString();
            if (s == null) {
                return "null";
            }
            return s.length() <= MAX_STRING ? s : s.substring(0, MAX_STRING) + "…";
        } catch (Throwable t) {
            return "<toString threw " + t.getClass().getSimpleName() + ">";
        }
    }

    /** org.json 的容器不接受任意 Object;把已转好的值确保为可承载类型。 */
    private Object wrap(Object v) {
        return v == null ? JSONObject.NULL : v;
    }

    private static void put(JSONObject o, String k, Object v) {
        try {
            o.put(k, v);
        } catch (Throwable ignored) {
        }
    }
}

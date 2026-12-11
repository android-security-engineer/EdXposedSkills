package com.elderdrivers.edxp.agent.hook;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 一次被捕获的方法调用记录。所有值在捕获时即已序列化为 org.json 承载类型
 * (见 {@link com.elderdrivers.edxp.agent.serialize.ValueSerializer}),因此本记录是
 * 自包含快照,不持有目标 App 对象的引用(不会 pin 内存、不会拿到已被改写的值)。
 */
public final class Invocation {

    long seq;                 // 由 InvocationBuffer 分配
    final String hookId;
    final String phase;       // 目前恒为 "after"(同时含入参与返回值/异常)
    final int tid;
    final long ts;
    final Object args;        // JSONArray 或 null
    final Object result;      // 已序列化值 或 null
    final Object thisObject;  // 已序列化值 或 null
    final Object throwable;   // 字符串 或 null
    final Object stack;       // JSONArray 或 null

    Invocation(String hookId, String phase, int tid, long ts,
               Object args, Object result, Object thisObject, Object throwable, Object stack) {
        this.hookId = hookId;
        this.phase = phase;
        this.tid = tid;
        this.ts = ts;
        this.args = args;
        this.result = result;
        this.thisObject = thisObject;
        this.throwable = throwable;
        this.stack = stack;
    }

    public JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("seq", seq);
            o.put("hookId", hookId);
            o.put("phase", phase);
            o.put("tid", tid);
            o.put("ts", ts);
            if (args != null) o.put("args", args);
            if (result != null) o.put("result", result);
            if (thisObject != null) o.put("thisObject", thisObject);
            if (throwable != null) o.put("throwable", throwable);
            if (stack != null) o.put("stack", stack);
        } catch (Throwable ignored) {
        }
        return o;
    }

    static JSONArray emptyArray() {
        return new JSONArray();
    }
}

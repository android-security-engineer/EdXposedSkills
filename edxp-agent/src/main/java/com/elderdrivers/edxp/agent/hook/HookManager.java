package com.elderdrivers.edxp.agent.hook;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Member;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import de.robv.android.xposed.XC_MethodHook;
import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.XposedHelpers;

/**
 * 安装 / 卸载 hook,并维护 hookId → {@link HookRecord} 表。
 * 方法解析(重载消歧)委托给 {@link XposedHelpers#findMethodExact}/{@code findConstructorExact},
 * 它们支持把字符串类名当参数类型。
 */
public final class HookManager {

    private final ClassLoader classLoader;
    private final InvocationBuffer buffer;
    private final Map<String, HookRecord> hooks = new ConcurrentHashMap<>();
    private final AtomicInteger counter = new AtomicInteger();

    public HookManager(ClassLoader classLoader, InvocationBuffer buffer) {
        this.classLoader = classLoader;
        this.buffer = buffer;
    }

    /**
     * 安装 hook。{@code methodName} 为 {@code null} 或 {@code "<init>"} 时 hook 构造函数。
     * {@code paramTypes} 是类型名字符串数组,用于消歧重载。
     */
    public JSONObject hook(String className, String methodName, JSONArray paramTypes,
                           boolean capArgs, boolean capResult, boolean capThis, boolean capStack) {
        Object[] params = toParamArray(paramTypes);
        Member member = resolve(className, methodName, params);

        String hookId = "h" + counter.incrementAndGet();
        CaptureCallback cb = new CaptureCallback(hookId, capArgs, capResult, capThis, capStack, buffer);
        XC_MethodHook.Unhook unhook = XposedBridge.hookMethod(member, cb);

        String target = member.toString();
        hooks.put(hookId, new HookRecord(hookId, unhook, target, System.currentTimeMillis()));

        JSONObject o = new JSONObject();
        try {
            o.put("hookId", hookId);
            o.put("target", target);
        } catch (Throwable ignored) {
        }
        return o;
    }

    private Member resolve(String className, String methodName, Object[] params) {
        if (methodName == null || methodName.isEmpty() || "<init>".equals(methodName)) {
            return XposedHelpers.findConstructorExact(className, classLoader, params);
        }
        return XposedHelpers.findMethodExact(className, classLoader, methodName, params);
    }

    public boolean unhook(String hookId) {
        HookRecord rec = hooks.remove(hookId);
        if (rec == null) {
            return false;
        }
        rec.unhook.unhook();
        return true;
    }

    public JSONArray listHooks() {
        JSONArray arr = new JSONArray();
        for (HookRecord rec : hooks.values()) {
            JSONObject o = new JSONObject();
            try {
                o.put("hookId", rec.hookId);
                o.put("target", rec.target);
                o.put("captureCount", buffer.countFor(rec.hookId));
                o.put("createdAt", rec.createdAt);
            } catch (Throwable ignored) {
            }
            arr.put(o);
        }
        return arr;
    }

    private static Object[] toParamArray(JSONArray paramTypes) {
        if (paramTypes == null) {
            return new Object[0];
        }
        Object[] out = new Object[paramTypes.length()];
        for (int i = 0; i < paramTypes.length(); i++) {
            out[i] = paramTypes.optString(i);
        }
        return out;
    }
}

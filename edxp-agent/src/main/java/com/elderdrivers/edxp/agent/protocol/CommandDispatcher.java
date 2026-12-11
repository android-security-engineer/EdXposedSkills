package com.elderdrivers.edxp.agent.protocol;

import android.os.Build;

import com.elderdrivers.edxp.agent.hook.HookManager;
import com.elderdrivers.edxp.agent.hook.InvocationBuffer;
import com.elderdrivers.edxp.agent.reflect.ReflectionOps;
import com.elderdrivers.edxp.agent.security.Policy;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 把一条 JSON 请求分发到相应处理器并生成 JSON 响应。
 *
 * <p>协议信封:
 * <pre>
 *   请求:{ "id":"uuid", "cmd":"hook_method", "params":{...} }
 *   成功:{ "id":"uuid", "ok":true,  "result":{...} }
 *   失败:{ "id":"uuid", "ok":false, "error":{"code":"E_...","message":"..."} }
 * </pre>
 *
 * <p>白名单式分发:未知命令 → {@code E_UNKNOWN_CMD}。会产生副作用的 mutate 命令
 * (call_*/set_policy)在只读策略下一律 {@code E_POLICY} 拒绝。所有异常都被兜住,
 * 绝不让 worker 线程因单条坏请求而崩溃。
 */
public final class CommandDispatcher {

    /** 本模块声明兼容的 Xposed apiCode(见 gradle.properties)。 */
    private static final int API_CODE = 93;

    private final String pkg;
    private final String proc;
    private final int pid;
    private final ReflectionOps reflect;
    private final HookManager hooks;
    private final InvocationBuffer buffer;
    private final Policy policy;

    public CommandDispatcher(String pkg, String proc, int pid, ReflectionOps reflect,
                             HookManager hooks, InvocationBuffer buffer, Policy policy) {
        this.pkg = pkg;
        this.proc = proc;
        this.pid = pid;
        this.reflect = reflect;
        this.hooks = hooks;
        this.buffer = buffer;
        this.policy = policy;
    }

    public String handle(String raw) {
        String id = null;
        try {
            JSONObject req = new JSONObject(raw);
            id = req.has("id") ? req.optString("id") : null;
            String cmd = req.optString("cmd", "");
            JSONObject params = req.optJSONObject("params");
            if (params == null) {
                params = new JSONObject();
            }
            Object result = dispatch(cmd, params);
            return ok(id, result);
        } catch (CommandException ce) {
            return err(id, ce.code, ce.getMessage());
        } catch (Throwable t) {
            return err(id, "E_INTERNAL", String.valueOf(t));
        }
    }

    private Object dispatch(String cmd, JSONObject p) throws Exception {
        switch (cmd) {
            case "describe":
                return describe();
            case "find_class":
                return reflect.findClass(require(p, "className"));
            case "list_methods":
                return reflect.listMethods(require(p, "className"), p.optBoolean("declaredOnly", false));
            case "hook_method":
                return hookMethod(p);
            case "unhook": {
                JSONObject o = new JSONObject();
                o.put("removed", hooks.unhook(require(p, "hookId")));
                return o;
            }
            case "list_hooks": {
                JSONObject o = new JSONObject();
                o.put("hooks", hooks.listHooks());
                return o;
            }
            case "get_invocations":
                return buffer.collect(
                        p.has("hookId") ? p.optString("hookId") : null,
                        p.optLong("sinceSeq", 0),
                        Math.max(1, Math.min(p.optInt("limit", 100), 1000)));

            // ── Phase 4 预留:会运行目标 App 代码 / 修改行为,只读策略下拒绝 ──
            case "call_method":
            case "call_static_method":
            case "set_policy":
                if (!policy.isMutateAllowed()) {
                    throw new CommandException("E_POLICY",
                            "mutating command '" + cmd + "' disabled (read-only policy); requires Phase 4 token handshake");
                }
                throw new CommandException("E_NOT_IMPLEMENTED", "'" + cmd + "' not implemented yet");

            default:
                throw new CommandException("E_UNKNOWN_CMD", "unknown command: " + cmd);
        }
    }

    private JSONObject describe() throws Exception {
        JSONObject o = new JSONObject();
        o.put("package", pkg);
        o.put("process", proc);
        o.put("pid", pid);
        o.put("sdk", Build.VERSION.SDK_INT);
        o.put("apiCode", API_CODE);
        JSONObject pol = new JSONObject();
        pol.put("mutate", policy.isMutateAllowed());
        o.put("policy", pol);
        return o;
    }

    private JSONObject hookMethod(JSONObject p) throws Exception {
        String className = require(p, "className");
        String methodName = p.has("methodName") ? p.optString("methodName") : null;
        JSONArray paramTypes = p.optJSONArray("paramTypes");
        JSONObject cap = p.optJSONObject("capture");
        if (cap == null) {
            cap = new JSONObject();
        }
        boolean capArgs = cap.optBoolean("args", true);
        boolean capResult = cap.optBoolean("result", true);
        boolean capThis = cap.optBoolean("thisObject", false);
        boolean capStack = cap.optBoolean("stackTrace", false);
        return hooks.hook(className, methodName, paramTypes, capArgs, capResult, capThis, capStack);
    }

    private static String require(JSONObject p, String key) throws CommandException {
        String v = p.has(key) ? p.optString(key) : null;
        if (v == null || v.isEmpty()) {
            throw new CommandException("E_BAD_PARAM", "missing required param: " + key);
        }
        return v;
    }

    private String ok(String id, Object result) {
        JSONObject o = new JSONObject();
        try {
            if (id != null) o.put("id", id);
            o.put("ok", true);
            o.put("result", result);
        } catch (Throwable ignored) {
        }
        return o.toString();
    }

    private String err(String id, String code, String message) {
        JSONObject o = new JSONObject();
        try {
            if (id != null) o.put("id", id);
            o.put("ok", false);
            JSONObject e = new JSONObject();
            e.put("code", code);
            e.put("message", message);
            o.put("error", e);
        } catch (Throwable ignored) {
        }
        return o.toString();
    }

    /** 携带机器可读错误码的受控异常。 */
    static final class CommandException extends Exception {
        final String code;

        CommandException(String code, String message) {
            super(message);
            this.code = code;
        }
    }
}

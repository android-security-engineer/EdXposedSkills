package com.elderdrivers.edxp.agent.hook;

import android.os.Process;

import com.elderdrivers.edxp.agent.serialize.ValueSerializer;

import org.json.JSONArray;

import de.robv.android.xposed.XC_MethodHook;

/**
 * 每个 hook 一个实例。在方法返回(或抛异常)后捕获一条 {@link Invocation}。
 *
 * <p>只 override {@code afterHookedMethod}:此时入参({@code param.args})仍可读,同时能拿到
 * 返回值 / 异常,故一次调用记录成一条最完整的记录。Xposed 保证原方法抛异常时 after 仍被调用。
 *
 * <p><strong>实现取舍</strong>:在捕获点<em>即时</em>做浅序列化并存快照(而非计划中的
 * 惰性 WeakReference)。序列化预算很小(深度≤2、节点≤500),开销可控;换来的是 AI 拉取时
 * 一定拿到捕获瞬间的真实值,不会因对象被 GC / 改写而得到空数据或 stale。
 * 捕获逻辑运行在 App 命中方法的线程上,任何异常都被吞掉,绝不影响目标 App 正常执行。
 */
public class CaptureCallback extends XC_MethodHook {

    private static final int MAX_STACK = 32;

    private final String hookId;
    private final boolean capArgs;
    private final boolean capResult;
    private final boolean capThis;
    private final boolean capStack;
    private final InvocationBuffer buffer;

    public CaptureCallback(String hookId, boolean capArgs, boolean capResult,
                           boolean capThis, boolean capStack, InvocationBuffer buffer) {
        this.hookId = hookId;
        this.capArgs = capArgs;
        this.capResult = capResult;
        this.capThis = capThis;
        this.capStack = capStack;
        this.buffer = buffer;
    }

    @Override
    protected void afterHookedMethod(MethodHookParam param) {
        try {
            Object args = null;
            if (capArgs && param.args != null) {
                JSONArray a = new JSONArray();
                for (Object arg : param.args) {
                    a.put(new ValueSerializer(true).toJson(arg));
                }
                args = a;
            }
            Object result = capResult ? new ValueSerializer(true).toJson(param.getResult()) : null;
            Object thisObj = (capThis && param.thisObject != null)
                    ? new ValueSerializer(true).toJson(param.thisObject) : null;
            Object thr = param.hasThrowable() ? safeThrowable(param.getThrowable()) : null;
            Object stack = capStack ? buildStack() : null;

            buffer.add(new Invocation(hookId, "after", Process.myTid(),
                    System.currentTimeMillis(), args, result, thisObj, thr, stack));
        } catch (Throwable ignored) {
            // 捕获失败绝不能传播回目标 App
        }
    }

    private static Object safeThrowable(Throwable t) {
        try {
            return t.getClass().getName() + ": " + t.getMessage();
        } catch (Throwable x) {
            return "<throwable>";
        }
    }

    private static Object buildStack() {
        try {
            StackTraceElement[] elems = new Throwable().getStackTrace();
            JSONArray arr = new JSONArray();
            int emitted = 0;
            for (StackTraceElement e : elems) {
                String cls = e.getClassName();
                // 跳过 Xposed / 本模块的框架帧,只留目标 App 的调用栈
                if (cls.startsWith("de.robv.android.xposed")
                        || cls.startsWith("com.elderdrivers.edxp.agent")) {
                    continue;
                }
                arr.put(e.toString());
                if (++emitted >= MAX_STACK) {
                    break;
                }
            }
            return arr;
        } catch (Throwable t) {
            return null;
        }
    }
}

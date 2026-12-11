package com.elderdrivers.edxp.agent;

import android.os.Process;

import com.elderdrivers.edxp.agent.server.AgentServer;

import java.util.concurrent.atomic.AtomicBoolean;

import de.robv.android.xposed.IXposedHookLoadPackage;
import de.robv.android.xposed.XposedBridge;
import de.robv.android.xposed.callbacks.XC_LoadPackage.LoadPackageParam;

/**
 * Xposed 模块入口(见 {@code assets/xposed_init})。
 *
 * <p>代码在每个被授予作用域的目标 App 进程内、由 zygote fork 后执行。这里只做一件事:
 * 在本进程内启动<strong>唯一</strong>一个 {@link AgentServer},对外暴露 abstract socket,
 * 供主机侧 MCP Server 通过 {@code adb forward} 驱动运行时插桩。
 *
 * <p>{@link #handleLoadPackage} 在同一进程可能被多次回调(每个加载的包一次),用
 * {@link AtomicBoolean} 保证 server 只起一次。绝不阻塞:server 自己在 daemon 线程里 accept。
 */
public class AgentEntry implements IXposedHookLoadPackage {

    private static final AtomicBoolean STARTED = new AtomicBoolean(false);

    @Override
    public void handleLoadPackage(LoadPackageParam lpparam) {
        if (!STARTED.compareAndSet(false, true)) {
            return;
        }
        try {
            int pid = Process.myPid();
            XposedBridge.log("[edxp-agent] handleLoadPackage pkg=" + lpparam.packageName
                    + " proc=" + lpparam.processName + " pid=" + pid);
            AgentServer server = new AgentServer(
                    lpparam.packageName, lpparam.processName, pid, lpparam.classLoader);
            server.start();
        } catch (Throwable t) {
            // 决不让插桩后端的问题波及目标 App 启动
            XposedBridge.log("[edxp-agent] start failed: " + t);
        }
    }
}

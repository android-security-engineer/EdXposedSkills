package com.elderdrivers.edxp.agent.server;

import android.net.LocalServerSocket;
import android.net.LocalSocket;

import com.elderdrivers.edxp.agent.hook.HookManager;
import com.elderdrivers.edxp.agent.hook.InvocationBuffer;
import com.elderdrivers.edxp.agent.protocol.CommandDispatcher;
import com.elderdrivers.edxp.agent.protocol.Frame;
import com.elderdrivers.edxp.agent.reflect.ReflectionOps;
import com.elderdrivers.edxp.agent.security.Policy;

import java.io.InputStream;
import java.io.OutputStream;

import de.robv.android.xposed.XposedBridge;

/**
 * 每个目标进程一个:在 abstract namespace 上监听,把每条连接的请求交给
 * {@link CommandDispatcher}。
 *
 * <p>Socket 名:{@code edxp-agent@<packageName>@<processName>@<pid>}。用 abstract
 * (非文件系统)命名空间避免 SELinux 文件标签问题,进程退出时内核自动回收。主机侧靠
 * {@code adb forward tcp:<port> localabstract:<name>} 打通。
 *
 * <p>accept 线程与每条连接的 worker 都是 daemon,绝不阻塞 App 主流程;任何异常都被
 * 兜住并只写 logcat,不向目标 App 传播。
 */
public final class AgentServer {

    /** abstract socket 名前缀,主机侧发现时据此 grep {@code /proc/net/unix}。 */
    public static final String PREFIX = "edxp-agent";

    private final String socketName;
    private final CommandDispatcher dispatcher;

    private volatile boolean running;
    private LocalServerSocket serverSocket;

    public AgentServer(String pkg, String proc, int pid, ClassLoader classLoader) {
        InvocationBuffer buffer = new InvocationBuffer(512);
        ReflectionOps reflect = new ReflectionOps(classLoader);
        HookManager hooks = new HookManager(classLoader, buffer);
        Policy policy = new Policy();
        this.dispatcher = new CommandDispatcher(pkg, proc, pid, reflect, hooks, buffer, policy);
        this.socketName = PREFIX + "@" + pkg + "@" + proc + "@" + pid;
    }

    /** 绑定 socket 并起 daemon accept 线程。失败只记 logcat,不抛出。 */
    public void start() {
        try {
            serverSocket = new LocalServerSocket(socketName); // abstract namespace
        } catch (Throwable t) {
            XposedBridge.log("[edxp-agent] bind failed for " + socketName + ": " + t);
            return;
        }
        running = true;
        Thread t = new Thread(this::acceptLoop, "edxp-agent-accept");
        t.setDaemon(true);
        t.start();
        XposedBridge.log("[edxp-agent] listening @" + socketName);
    }

    private void acceptLoop() {
        while (running) {
            final LocalSocket client;
            try {
                client = serverSocket.accept();
            } catch (Throwable t) {
                if (running) {
                    XposedBridge.log("[edxp-agent] accept error: " + t);
                }
                continue;
            }
            Thread w = new Thread(() -> serve(client), "edxp-agent-conn");
            w.setDaemon(true);
            w.start();
        }
    }

    private void serve(LocalSocket client) {
        try {
            InputStream in = client.getInputStream();
            OutputStream out = client.getOutputStream();
            String req;
            while ((req = Frame.read(in)) != null) {
                String resp = dispatcher.handle(req);
                Frame.write(out, resp);
            }
        } catch (Throwable ignored) {
            // 连接被对端关闭或出错,静默结束这条 worker
        } finally {
            try {
                client.close();
            } catch (Throwable ignored) {
            }
        }
    }
}

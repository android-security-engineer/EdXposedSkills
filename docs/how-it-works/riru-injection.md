# Riru 注入与 zygote

> 解答上一章留下的悬念:**为什么「注入 zygote」能活,而「替换 app_process」不能?**
>
> 参考目录:`edxp-core/src/main/cpp/main`、`edxp-core/src/main/cpp/edxp_context.cpp`、`config_manager.cpp`。

## zygote 是谁

Android 里**所有** Java 进程的共同祖先。系统开机后:

1. init 启动 **zygote**(在 Android 里通常是 `zygote` / `zygote64`)
2. zygote 预加载大量 framework class(float 页面显示:JVM/ART)
3. 之后**所有 app / system_server** 都通过 fork 从 zygote 分裂出来

所以「进入 zygote」≈「进入一切 Java 进程」。这是所有 hook 框架的第一性原理。

## Magisk + Riru 的注入链路

一次典型的注入:

```
开机
 └─ Magisk 初始化:挂载 modules,执行 post-fs-data.sh / service.sh
     └─ Riru(另一个 Magisk 模块)让 zygote 在 RTLD_NEXT 的加载链中
        加载到 EdXposed 的 libriru_edxp.so
         └─ dlopen(libriru_edxp.so) → 调用其注册的 init 函数
             └─ EdXposed 接管:inline hook fork 系列函数
```

Magisk 特性:模块通过 `magisk --install-module` 安装后,以「magisk overlay」的形式影响 zygote 的 native 加载。Riru 负责把「任意自定义 so 送进 zygote」这件事工具化,**EdXposed 只需要把自己实现成 Riru 模块**即可。

## 为什么注入能扛住 OTA

回到历史谜题:

| 方案 | 动作 | 升级兼容 |
| --- | --- | --- |
| 替换 app_process | 改写 `/system/bin/app_process` | ❌ 系统升级 hash 校验、分区被保护 → 直接坏 |
| Riru 注入 | 运行时 `dlopen` 加载自定义 so | ✅ 不改系统文件,卸载 Magisk/Riru 即还原 |

一句话:**替换是「改系统」,注入是「在系统之上加一层」,后者的可卸载性是它能存在的理由。**

## native 侧做了什么(伪代码级别)

`libriru_edxp.so` 内部其实非常克制:

```cpp
// ① 保存原始函数指针 & 环境
static void* orig_nativeForkAndSpecialize = nullptr;

// ② 自定义实现
static void my_nativeForkAndSpecialize(...) {
    // 调原始实现,拿到 child pid
    pid = orig_nativeForkAndSpecialize(...);
    if (pid == 0) {
        // 我们是子进程(新生应用进程)
        init_java_bridge();          // 反射调用 core/Main.main
    }
    return pid;
}

// ③ 安装 hook
void register() {
    inline_hook(nativeForkAndSpecialize, &my_nativeForkAndSpecialize);
    inline_hook(nativeForkSystemServer,  &my_forkSystemServer);
}
```

> 💡 用一个实现换两个结论:
> 1. **不碰业务逻辑** —— 只 hook fork 出口,不加戏。
> 2. **桥接点单一** —— native → Java 只有一个入口,容易查。
>
> inline_hook 宿主用的底层库是 **Dobby**(`external/Dobby` 子模块),Native 层的 inline 细节见 [YAHFA 与 SandHook 的底层差异](/knowledge/yahfa-vs-sandhook)。

## edxp_context:注入上下文

`edxp_context.cpp` 关注「我在哪、我什么版本、我能做什么」:

- 记录注入的 **ABI / SDK level**
- 记录 **module apk 路径、首选应用目录**(用于搜作用域配置与模块)
- 通过 `config_manager` 读取 `/data/adb/edxp` 与 `/data/misc/...` 下的配置

参考阅读: [作用域与配置系统](/how-it-works/scopes-config)。

## 潜在坑:zygote 里的裸环境

- 注入发生在 system classloader 就绪、但任何 app 的 classloader 不存在时 → 桥接反射必须用系统类,不能引用刚 hook 的目标类的 Class。
- fork 后的多线程风险:fork 只复制调用线程,任何锁持有状态都要在 fork 处理里显式考虑(框架用了 `atfork` / 谨慎的顺序处理)。

---

**下一步**: [YAHFA / SandHook 双引擎](/how-it-works/hook-engines)
# 运行时主流程

> 这是全框架的「脊椎」。看懂这条流的每一站,后面所有源码章节都顺了。

## 高层的 5 步

```
 ① Riru 把 libriru_edxp.so 注入 zygote(加载 → 初始化)
 ② native 侧 hook 住 nativeForkAndSpecialize / nativeForkSystemServer
 ③ fork 出新进程的瞬间,native → Java 桥接,进入 Java 入口
 ④ EdxpImpl 选定引擎(YAHFA / SandHook),Router 驱动生命周期
 ⑤ 每个应用 / system_server 进程启动时加载各自作用域内的模块
```

## 逐站拆解

### ① Native 注入与初始化

参考文件:`edxp-core/src/main/cpp/main/main.cpp`、`edxp_context.cpp`。

- 作为 Riru 模块,so 有一个约定的导出符号供 Riru 调用(如 `init`)。
- 此时 `zygote` 即将 fork,`edxp_context` 记录注入上下文(ABI、版本、路径)。
- `main.cpp` 的职责只有一个:**把 nativeForkAndSpecialize / nativeForkSystemServer 换成自己的实现**。

```cpp
// 伪代码示意:用自己的函数替换 fork 钩子
inline_hook(nativeForkAndSpecialize, my_fork_and_specialize);
inline_hook(nativeForkSystemServer,    my_fork_system_server);
```

### ② fork 时的「出生点」

新的 app / system_server 进程都诞生于 `zygote` 的 fork。EdXposed 在自己实现的 fork 函数里:

1. 先调用原始 fork(子进程出生);
2. 在**子进程**上下文里完成「出生礼物」:初始化 Java 侧入口(通过反射调用 `core/Main.main()` 之类的方法);
3. 随后才 return 给 zygote 的去 fork 流程。

这一步是关键:原生层的桥接让 Java 层的框架「出生即运行」,天然继承 zygote 里所有 class(`system` classloader 已就绪)。

### ③ Java 入口:选定引擎

参考文件:`edxp-common/src/main/java/com/elderdrivers/riru/edxp/core/Main.java`。

`Main.java` 的静态初始化块干一件事——**loadEdxpImpls**:

```java
// 伪代码示意
static {
    if (tryLoad("SandHookEdxpImpl")) {   // 优先 SandHook
        useSandHook();
    } else {
        useYahfa();                       // 任何一个失败就退 YAHFA
    }
}
```

选定结果封装成 `EdxpImpl`(定义在 `core/EdxpImpl.java`,常量 `YAHFA=1`/`SANDHOOK=2`)。它对外暴露两样东西:

- **Proxy**:per-process 的 fork 回调(fork 事件发生后该干嘛)
- **Router**:hook 生命周期的编排者

> 💡 设计意图:引擎是可插拔的。你在 `edxp-common` 里写框架逻辑,双引擎各自实现 `EdxpImpl`,不出现在公共逻辑里。

### ④ Router:框架的导演

参考文件:
- 接口:`edxp-common/.../proxy/Router.java`
- 基类:`edxp-common/.../proxy/BaseRouter.java`
- 变体实现:`edxp-yahfa/.../core/YahfaRouter.java`、`edxp-sandhook/.../core/SandhookRouter.java`

`BaseRouter` 把生命周期编排成一条固定流水线:

```
prepare                 ← 校验配置、确认运行环境
installBootstrapHooks   ← 安装框架自身要用的 bootstrap hook(见下)
loadModulesSafely       ← 依据作用域加载模块
startBootstrapHook / startSystemServerHook
                        ← 进入主循环,await 各进程的启动事件
```

### ⑤ Bootstrap Hooks:把模块送进每个进程

模块不是在 zygote 里一次性加载的,而是**每个应用的进程各自加载自己的模块**。这靠的是框架对 Android 内部机制的一层 hook:

- **第一个 bootstrap**:hook `LoadedApk` 相关流程 —— 应用进程起来后,系统要加载它的 apk 资源与 classloader,EdXposed 在这条必经之路上插入「加载模块」的逻辑。
- **第二个 bootstrap**:hook `ActivityThread#handleBindApplication` —— 应用开始绑定 `Application`,此时主 classloader 已就绪、是注入模块到该进程的正确时刻。
- **SystemServer 进程**则有独立的 `SystemMain` / `StartBootstrapServices` 钩子,让 system_server 也能加载模块。

参考文件:
- hook 逻辑实现:`_hooker/impl/HandleBindApp`、`StartBootstrapServices`、`SystemMain`
- 每个进程要不要装哪些钩子:由 `entry/*/{App,Sys}BootstrapHookInfo` / `SysInnerHookInfo` 声明

## 同步关系图

```
           zygote 进程                        应用进程 X(新 fork)
 ┌───────────────────────────┐         ┌──────────────────────────────┐
 │ Riru 注入 so              │         │                              │
 │ native fork hook          ├─fork──▶ │ 出生(子进程)                 │
 │ → Java 入口 Main          │         │  handleBindApplication hook  │
 │ → EdxpImpl / Router       │         │   → 加载作用域内的模块        │
 │ → 常驻,等待下一次 fork    │         │   → 模块拿到 lpparam/classloader│
 └───────────────────────────┘         └──────────────────────────────┘
```

## 一句话总结

**native 负责「出生即接管」,Java 负责「套路化加载」,Router 是套路的总导演,bootstrap hook 是套路射进每个进程的箭。**

---

**下一步**: [Riru 注入与 zygote](/how-it-works/riru-injection)
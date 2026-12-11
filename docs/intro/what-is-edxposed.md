# 站在全局看 EdXposed

> 阅读本文后你将能回答:**EdXposed 是什么、不是什么、跑在什么位置。**

## 一句话定义

> **EdXposed 是一个基于 Riru 注入的 Android ART Hook 框架,完整兼容 Xposed 模块 API,面向 Android 8.0 ~ 11。**

把它拆开看,每个词都有分量:

| 组成部分 | 含义 |
| --- | --- |
| **Riru 注入** | 它本身是一个 Riru 模块,被打包成 Magisk 可刷入的 zip,运行时被注入到 `zygote`(所有 Android 应用的父进程) |
| **ART** | 它不是 hook Java 层字节码的玩具,而是在 ART(Android Runtime)执行层上动手脚的框架 |
| **Hook 框架** | 允许你在不了解、不修改目标应用的前提下,插入、替换、观察它的方法调用 |
| **兼容 Xposed API** | 模块开发者继续写 `XposedHelpers.findAndHookMethod(...)`,API 与官方 Xposed / LSPosed 生态保持一致 |

## 它跑在哪里

这张图是全局锚点,后面所有章节都会反复引用:

```
        你的 Android 设备(已 Root,已装 Magisk)
   ┌─────────────────────────────────────────────┐
   │                                             │
   │  zygote(系统启动后第一个 Java 进程)           │
   │   └─ Riru 注入 libriru_edxp.so ────────────┐ │
   │        │                                  │ │
   │        ▼                                  │ │
   │   native 钩子:hook fork 系列调用           │ │
   │        │                                  │ │
   │        ▼                                  │ │
   │   Java 入口 core/Main → 选定 EdxpImpl     │ │
   │        │                                  │ │
   │        ▼                                  │ │
   │   Router 驱动生命周期 → 加载 Xposed 模块   │ │
   │                                              │
   │  每个新进程(应用 / system_server)出生时      │
   │  都在自己的进程空间里被注入模块代码           │
   └─────────────────────────────────────────────┘
```

**关键点**:所有模块逻辑都运行在**被 hook 的那个应用自己的进程**里,而不是某个中心进程。也就是说,模块代码的 `static` 状态、线程、内存都在目标应用的沙箱里,这也是 Xposed 生态“插件即代码”的本质。

## 它不是用来干什么的

在往下之前先把边界画清楚:

- **不是沙盒/容器**:它不会隔离应用,恰恰相反,它是想让模块代码能进入更多进程。
- **不是反调试**:框架本身无意隐藏自己;它更侧重于“可观察、可修改”。
- **不是病毒**:它需要用户显式 root + 显式安装模块 + 显式开启作用域,每个环节都要求用户操作。
- **不是通用虚拟机 boy**:受限于 ART 版本,它只支持 Android 8.0 ~ 11(详见历史章节为何有这个范围)。

## 仓库里有什么(第一眼)

主仓库是一个多模块 Gradle 工程,核心模块:

| 模块 | 角色 |
| --- | --- |
| `edxp-core` | 打包根 + C++ 原生(Riru 模块本体),最终产出的 Magisk zip 由它组装 |
| `edxp-common` | 共享 Java 框架:入口、进程路由、hook 编排(框架的头脑) |
| `xposed-bridge` | `de.robv.android.xposed.*` API 兼容层(模块编译所依赖) |
| `edxp-yahfa` / `edxp-sandhook` | 两种可互换的 hook 引擎实现 |
| `edxp-service` | 给安装在设备上的管理 APP 用的服务接口 |
| `dexmaker` / `dalvikdx` | 运行时动态合成字节码的库(为每个 hook 点生成适配类) |
| `hiddenapi-stubs` | 编译期引用的隐藏 API 存根 |

> 📎 更细的模块依赖见 [代码架构 - 模块依赖地图](/architecture/module-map)。

## 一分钟旅程预览

一个「已经装好 EdXposed + 一个模块」的设备上,一整个过程大致是:

1. Android 开机,Magisk 启动早期把 Riru 及 EdXposed 的 so 注入 zygote。
2. EdXposed 原生层 hook 住 fork 调用,使每个新进程出生时都能拿到控制权。
3. Java 层入口初始化框架,选好引擎(YAHFA 或 SandHook)。
4. 每个应用进程启动时,框架加载「作用域允许列表」内的模块。
5. 模块里的 `handleLoadPackage` 拿到 `XposedHelpers` 等一切,开始 hook 目标方法。

---

**下一步**: [它解决什么问题?](/intro/why-hook)
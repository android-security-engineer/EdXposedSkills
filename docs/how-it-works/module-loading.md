# 模块加载机制

> 本章回答:**一个模块是从什么时候、以什么身份、进入哪个进程的?**
>
> 参考目录:`edxp-common/src/main/java/com/elderdrivers/riru/edxp/_hooker/`、`entry/`。

## 模块不是装一次就全局生效

模块 apk 安装到设备后,它只是个普通 apk。真正让它「进进程」的是三件事:

```
① 它出现在作用域允许列表里(配置决定)     → 见《作用域与配置系统》
② 它所在的应用进程出生                  → 见《运行时主流程》
③ 框架在该进程里执行它                   → 本章
```

模块的字节码在**目标应用自己的进程**里执行,与目标应用共享 classloader(模块通常通过 `lpparam.classLoader` 拿到),这正是模块能 hook 目标类的前提。

## 单进程内的模块加载流程

框架在进程内做的事,按序大致是:

```
hook 了 LoadedApk 流程(拿到了目标 apk 的 classloader 句柄)
  → hook 了 ActivityThread#handleBindApplication
     ↓ (Application 开始绑定,主 classloader 就绪)
  → 解析配置,得到「本进程作用域内的模块列表」
     ↓
  → 遍历模块:用独立 classloader 加载模块 apk
     ↓
  → 找到模块入口类(如 MetaInfo).handleLoadPackage(lpparam, isFirstApp)
     ↓
  → 模块开始自己 findAndHookMethod …
```

## Bootstrap：框架的“自带钩子”

模块加载建立在框架自己的几个内部 hook 上,它们被统称为 **bootstrap hooks**。工程里它们被拆成两层:

| 层 | 文件位置 | 干什么 |
| --- | --- | --- |
| Hook 的类/方法 | 由 `entry/*/{App,Sys}BootstrapHookInfo`、`SysInnerHookInfo` 声明 | 声明要 hook `LoadedApk` / `handleBindApplication` / `SystemServer` 的哪些内部方法 |
| Hook 逻辑 | `_hooker/impl/HandleBindApp`、`StartBootstrapServices`、`SystemMain` | 真的去加载模块的代码 |

> 💡 `_hooker/impl/*` 是「框架自己的 hook 实现」;`_hooker/yahfa/*` 与 `sandhook/hooker/*` 是「把上面这些实现装进对应引擎」的变体包装。这就是为什么一个功能点会有多份文件。

为什么要 hook 这些点?

- `LoadedApk` 流出:拿到应用 apk / classloader 的时机,越早越好。
- `handleBindApplication`:应用主线程开始绑定 Application,此刻**该进程的 classloader 层已经稳定**,是最可靠的注入时机。
- `SystemServer` 的 `SystemMain` / `StartBootstrapServices`:让 system_server 也走同一套路径。

## loadModulesSafely：容错哲学

框架不会因为一个模块抛异常就炸掉整个进程,`loadModulesSafely` 的核心含义:

- 每个模块的 `handleLoadPackage` 单独 try/catch;
- 失败打日志、不影响后续模块;
- 模块自身的 findAndHookMethod 调用经 `DynamicBridge` 托管,异常同样被兜住。

## 一次 hook 的完整链路(模块视角)

```
模块代码:XposedHelpers.findAndHookMethod(...)
   ↓
xposed-bridge(对模块暴露的 API 层)
   ↓ 委托
DynamicBridge(按引擎选:yahfa/dexmaker 或 sandhook/.../methodgen)
   ↓ 生成新的 hooker 类(dexmaker/dalvikdx)
   ↓ 把 before/after 回调注册进引擎
原生引擎(YAHFA 或 SandHook + Dobby)
   ↓
目标 ArtMethod 的入口被改写 → 目标方法被调用 → 引擎先跑 before → 再跑原逻辑 → after
```

这个链路贯穿了后半程所有章节,记住它。

---

**下一步**: [作用域与配置系统](/how-it-works/scopes-config)
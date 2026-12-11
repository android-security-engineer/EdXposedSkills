# edxp-common:共享框架

> 这是**框架的大脑**:入口、进程路由、hook 编排都在这里。变体无关,无论 YAHFA 还是 SandHook,走的都是这套。
>
> 参考目录:`edxp-common/src/main/java/com/elderdrivers/riru/edxp/`。

## 一句话定位

> **edxp-common 是「不依赖任何引擎」的公共逻辑层。新增功能优先写这里,再通过 `EdxpImpl` / `Router` 把变体行为路由出去。**

## 它内部长什么样

```
edxp-common/
├── core/
│   ├── Main.java            # Java 入口,静态初始化 loadEdxpImpls
│   └── EdxpImpl.java        # 引擎抽象接口(常量 YAHFA=1 / SANDHOOK=2)
├── proxy/
│   ├── Router.java          # hook 生命周期驱动者
│   └── BaseRouter.java      # 生命周期基实现
├── _hooker/
│   ├── impl/                # 框架自己的 hook 实现(HandleBindApp 等)
│   ├── yahfa/               # 把实现装进 YAHFA 的包装
│   └── ...
├── config/
│   ├── ConfigManager.java
│   └── BaseEdxpConfig.java
└── entry/                   # App/Sys BootstrapHookInfo 声明
```

## 三个核心角色

### 1. `Main` — 进程的 Java 入口

Native 把控制权交到 Java 侧后的第一站,静态初始化时选定引擎(见 [双引擎](/how-it-works/hook-engines)):

```java
// 伪代码
static {
    loadEdxpImpls();   // 先试 SandHookEdxpImpl,失败回退 YAHFA
}
```

### 2. `EdxpImpl` — 引擎抽象

`edxp-common` 定义的接口,变体实现它。它暴露:

| 成员 | 职责 |
| --- | --- |
| `Proxy` | 每次 fork 出进程 / system_server 时的回调入口 |
| `Router` | 完整生命周期:`prepare → installBootstrapHooks → loadModulesSafely → startBootstrapHook / startSystemServerHook` |

**关键约束**:`edxp-common` 不直接引用任何引擎类,只引用接口。这就是「公共代码里不 switch 变体」的机制保障。

### 3. `Router` — 生命周期编排

`proxy/Router.java` + 基实现 `proxy/BaseRouter.java` 驱动整个注入生命周期:

```
prepare
  → installBootstrapHooks
  → loadModulesSafely
  → startBootstrapHook / startSystemServerHook
```

变体各自的 `YahfaRouter` / `SandhookRouter` 在基类之上叠加引擎差异。

## 框架自己的 hook 都住这里

`_hooker/impl/` 下的类(如 `HandleBindApp`、`StartBootstrapServices`、`SystemMain`)是**框架自身**的 hook 逻辑,不是给模块用的:

- 它们由 bootstrap hook 声明(`entry/*HookInfo`)选定类/方法;
- 再由 `_hooker/yahfa/*`、`sandhook/hooker/*` 装进对应引擎。

这就是为什么「一个功能点会有多份文件」——声明、实现、引擎包装各司其职。

## 配置也在这里

`config/ConfigManager.java` + `config/BaseEdxpConfig.java` 是 Java 侧配置入口,提供 `isModuleEnabled(pkg, modulePkg)` 一类作用域判断(详见 [作用域与配置](/how-it-works/scopes-config))。

---

**下一步**: [xposed-bridge:兼容 API 层](/architecture/xposed-bridge)
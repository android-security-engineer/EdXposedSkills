# 模块依赖地图

> 这一章给一张**可点击的**地图,把 gradle 多模块工程串起来。之后每一章讲一个模块。
>
> 参考文件:仓库根目录 `settings.gradle`、各模块 `build.gradle`。

## 一图看全局

```
                           ┌──────────────────────┐
                           │    edxp-core(打包根)  │
                           │  native Riru 模块     │
                           │  src/main/cpp (C/C++) │
                           │  收集 dex → Magisk zip │
                           └───────────┬──────────┘
                                       │ 依赖(收集产物)
        ┌──────────────┬───────────────┼────────────────┬──────────────┐
        ▼              ▼               ▼                ▼              ▼
 ┌─────────────┐ ┌────────────┐ ┌──────────────┐ ┌─────────────┐ ┌────────────┐
 │edxp-common  │ │xposed-bridge│ │edxp-yahfa   │ │edxp-sandhook│ │edxp-service│
 │ 共享框架     │ │ API 兼容层  │ │ 引擎 A(dex) │ │ 引擎 B(dex) │ │ 服务接口    │
 │ 入口/路由/编排│ │ 模块编译时   │ │             │ │             │ │ ServiceProxy│
 └─────────────┘ └────────────┘ └──────────────┘ └─────────────┘ └────────────┘
        │                │                ▲                ▲
        │                │                └──────┬─────────┘
        ▼                ▼                       ▼
 ┌─────────────┐ ┌──────────────┐        ┌──────────────┐
 │dexmaker     │ │dalvikdx      │        │sandhook-hooklib│
 │ 运行时 dex  │ │ 字节码引擎    │        │ SandHook 支持库 │
 │ 生成        │ │(动态合成类)   │        └──────────────┘
 └─────────────┘ └──────────────┘
        │
        ▼
 ┌─────────────┐
 │hiddenapi-stubs │  ← 编译期被 Xbootclasspath/p 前置
 └─────────────┘
```

## 角色分工速查表

| 模块 | 一句话角色 | 关键产出 / 特性 |
| --- | --- | --- |
| **edxp-core** | 最终魔法袋 | `libriru_edxp.so` + 全部 dex → `EdXposed-<version>-<variant>.zip` |
| **edxp-common** | 框架的头脑 | `Main`、`EdxpImpl`、`Router`、bootstrap hook 编排 |
| **xposed-bridge** | 兼容 API 面 | `de.robv.android.xposed.*` 全套,贴近上游 rovo89 |
| **edxp-yahfa** | 引擎 A | 动态生成 hooker 类 + 方法替换 |
| **edxp-sandhook** | 引擎 B | SandHook inline 路线 |
| **edxp-service** | 管理侧服务 | `ServiceProxy`、`PackageReceiver` |
| **dexmaker / dalvikdx** | 运行时 codegen | 为每个 hook 点合成类(引擎调用) |
| **hiddenapi-stubs** | 编译期补丁 | `framework-stub.jar` 前置到 bootclasspath |
| **sandhook-hooklib / sandhook-annotation** | 引擎 B 配套 | SandHook 运行时库与注解 |

## 两件容易迷路的事

### 1. 为什么 `dexmaker`、`dalvikdx`、变体模块都是 Android application 工程

它们被声明为 Android `application` 项目,目的不是打包 App,而是:

- 通过 `copyDex<Variant>` 任务把 dex 提取出来;
- 由 `edxp-core:prepareJars<Variant>` 依赖它,把 dex 收集进最终 zip。

### 2. 为什么几乎每个模块都有 `afterEvaluate { tasks.withType(JavaCompile) }`

因为 **hiddenapi-stubs** 要前置到编译期的 bootclasspath:

```groovy
afterEvaluate {
    tasks.withType(JavaCompile) {
        options.bootstrapClasspath = files(... /framework-stub.jar ...) +
                                     options.bootstrapClasspath
    }
}
```

这样源码里能直接引用隐藏 API 符号,编译期有、运行期靠框架豁免。(详见 [隐藏 API 的访问与规避](/knowledge/hidden-api))

## 依赖方向的一句话总结

> **引擎和 API 层都依赖「共享框架」,而「共享框架」不依赖任何引擎 —— 引擎是插槽,框架是主机。** 这就是为什么新增功能优先写 `edxp-common`、通过 `EdxpImpl`/`Router` 路由,而不是在公共逻辑里 switch 变体。

---

**下一步**: [edxp-core:打包根与原生入口](/architecture/edxp-core)
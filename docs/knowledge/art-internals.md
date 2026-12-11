# ART 运行时与执行模型

> 回答一个终极问题:**Android 8+ 上,一个 Java 方法到底是怎么被「执行」的?知道了执行模型,才知道 hook 该插在哪。**
>
> 本仓库只覆盖 Android 8.0 ~ 11(ART 9/10/11 时代)。

## ART 里的「方法」不是一个函数,是一个结构

在 ART 中,每个 Java 方法对应一个 **ArtMethod** 对象。它包含的不止是代码地址:

```
ArtMethod 结构(概念性)
├── declaring_class_    // 所属类
├── access_flags_      // 修饰符(public/static/…)
├── method_index_      // 索引
├── dex_method_index_  // DEX 里的索引
├── method_entry_point_      // ← hook 的靶心
├── native_method_entry_point_
└── ...
```

**关键**:一个方法「现在以什么方式执行」,由 `method_entry_point_` 决定:

- 指向 **JIT 编译产物** → 直接跑机器码(快);
- 指向 **解释器入口** → 交给解释器跑 dex(慢但省内存);
- 指向 **native stub** → 对 native 方法。

而「切换执行方式」(解释 ⇄ JIT)是 ART 的 `tiered compilation` 自动做的——**一个方法在进程生命周期里,入口可能被改好几次**。

## 这对 hook 意味着什么

YAHFA 的改造对象正是 `method_entry_point_`:把它指向我们合成的 stub,让「调用该方法」永远先到我们的代码。风险点:

- **JIT 刷新**:ART 随时可能把某方法重新 JIT,重写入口 → 框架需要在重新编译时**再挂一次**(这就是为什么框架要 hook 掉 `art::jit` 相关的编译入口,确保 stub 不被覆盖)。
- **相同签名方法**:同一 ArtMethod 可能对应多个入口字段(native / 非 native)。

SandHook 则绕过这些结构,直接在机器码层面改,反而更贴近「真正的执行」。

## before/after 在哪个层面实现

before 和 after 不是 ART 概念,是 **Xposed 框架自己的语义**。实现上是这样:

```
调用 Target.foo() 时(入口已被改):
  ┌─→ stub / hook 桩
  │     ① 执行 before(模块回调,可以 setResult 篡改)
  │     ② 调用原方法逻辑(原 ArtMethod / trampoline)
  │     ③ 执行 after(模块回调,可改返回值)
  └─→ 返回给调用方
```

关键点:

- `param.args` 在 before 里可改 → 原方法看到的是改后的参数;
- before 里 `setResult(x)` → 原逻辑**不再执行**,直接返回 x;
- after 里拿到 `param.getResult()` → 可修改最终返回值。

## 解释器 / JIT / AOT 三种执行方式

| 方式 | 何时用 | 特点 |
| --- | --- | --- |
| 解释器(interpreter) | 首次调用、冷启动、未到 JIT 阈值 | 慢、省内存,易被 hook |
| JIT | 高频方法到阈值后 | 快,但入口会变(对 hook 有干扰) |
| AOT(安装时编译) | 系统应用 / 预编译 | 更快,入口固定(但 zygote 环境少见) |

框架的 bootstrap hook 之所以要 hook ART 的编译相关入口,就是要应对「JIT 把入口覆盖回去」的问题。

## 为什么从 zygote 出生就要接管

所有 hook 必须在 **类被首次加载/编译之前** 就绪,否则入口已被固定为编译产物、再改成本更高。这就是为什么框架在 fork 出来、应用还没跑任何代码时就注入——时机越早,可 hook 的东西越多、越干净。

## 进一步阅读

- 动态合成的 hooker 类怎么写的:见 [运行时字节码生成](/knowledge/dex-generation)
- JIT 对 hook 的实际干扰案例:见 [疑难排查清单](/knowledge/troubleshooting)

---

**下一步**: [运行时字节码生成](/knowledge/dex-generation)
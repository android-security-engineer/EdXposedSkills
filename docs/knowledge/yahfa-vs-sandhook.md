# YAHFA 与 SandHook 的底层差异

> 工程视角的对比见 [双引擎](/how-it-works/hook-engines)。这里落到**实现原理**层面,把两条路线拆到指令级。
>
> 参考:`edxp-yahfa/`、`edxp-sandhook/`、`sandhook-hooklib/`。

## 两者的本质区别

```
目标:改掉 com.example.Target#foo()
                          ┌──────────────────────────────┐
   YAHFA(逻辑替换型)      │ ArtMethod 对象在 ART 里只是个结构 │
                          │  → 改它的 method_entry_point_   │
                          │    (改成我们生成的 stub)        │
                          └──────────────────────────────┘
                          ┌──────────────────────────────┐
   SandHook(inline 型)    │ 函数在内存里就是一段机器码       │
                          │  → 改写函数头几条指令,加跳板     │
                          │    (备份原指令,跳去回调,跳回)   │
                          └──────────────────────────────┘
```

一个改「对象字段」,一个改「机器码字节」——这是两条技术路线。

## YAHFA 的内部流程

1. 模块调 `findAndHookMethod("com.example.Target","foo",...)`;
2. 框架用 **dexmaker + dalvikdx** 动态合成一个新类 `com.elderdrivers.riru.edxp._hooker.<hash>_Hooker`:
   - 持有 before / after 回调;
   - 提供 stub 方法(一个静态入口)。
3. 拿到 `Target.foo` 对应的 **ArtMethod 结构**,把它的执行入口字段改写为指向 stub;
4. 目标方法被调用 → 实际执行的是 stub → stub 先跑 before,再决定是否调用原逻辑,再跑 after。

**特点**:

- 不触碰机器指令层,对 CPU 指令集(AArch64 / ARMv7 / x86)宽容;
- 每层调用多一层对象传递,性能略低但**稳定**;
- 对 jit 编译产物、隐藏 API 豁免等复杂场景更友好 → 默认引擎。

## SandHook 的内部流程

1. 解析目标方法,找到它当前的真实机器码入口(可能是 jit 编译产物,也可能是解释器/原生 stub);
2. 在入口处做 **inline hook**:
   - 备份开头若干条指令(存到 trampoline);
   - 用绝对跳转覆盖这些字节,跳到「桩函数」;
3. 桩函数负责:转发到我们的 Java 回调(before)→ 执行被备份的原指令(trampoline)→ 返回 → after;
4. 需要时还要处理函数没有足够空间放跳板的问题(用 `Dobby` 这类 inline hook 库做跳板/代码洞)。

**特点**:

- 性能好、贴近底层;
- 对 ARM/Thumb 指令长度、页可写性、跳转范围、中断/异常处理极挑剔;
- 个别 ROM / 指令集组合容易崩 → 框架默认先试它、失败回退 YAHFA。

## 「hook 注册表」与回调

两个引擎最终都要维护一张「目标方法 ↔ 回调」的表。动态生成的 hooker 类就是这个表里的 key,回调就是 value。before/after 的语义在 [ART 运行时与执行模型](/knowledge/art-internals) 里进一步展开。

## 选型决策树(改框架时)

```
要支持新平台(新指令集)?
   ├─ 先做 YAHFA(逻辑替换,指令无关)
   └─ SandHook 要处理该平台的指令编码,成本高
遇到某 ROM 崩?
   ├─ 先切 YAHFA 观察
   └─ 排查 SandHook 的 inline 细节
追求性能?
   └─ 优化 SandHook 的跳板/注册表
```

## 一句话记忆

> **YAHFA 换掉「方法的入口指针」;SandHook 改掉「方法的指令本身」。前者兼容、后者生猛。**

---

**下一步**: [ART 运行时与执行模型](/knowledge/art-internals)
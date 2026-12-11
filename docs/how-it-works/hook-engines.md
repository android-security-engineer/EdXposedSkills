# YAHFA / SandHook 双引擎

> 本章回答:**一个 Java 方法到底是怎么被“替换掉实现”的?为什么要有两套?**
>
> 参考目录:`edxp-yahfa/`、`edxp-sandhook/`、`sandhook-hooklib/`。

## 先说结论:两种路线

```
目标:  let hook(GCDebugUtil::dump) = custom
┌──────────────────────────────────────────────────────────┐
│ 路线 A:YAHFA     把方法的入口记录抄一份,抹掉原逻辑,     │
│                 方法调用时先跑到我们的 hooker 再决定     │
│                                                          │
│ 路线 B:SandHook  直接在机器指令层面改写函数开头几个字节  │
│                 (inline hook),插一条跳板到我们的代码   │
└──────────────────────────────────────────────────────────┘
```

两种路线各有利弊,于是框架把两者都做成「引擎」,启动时按设备选一个。

## YAHFA:逻辑替换型

- **思路**:不追求通用 inline,而是精确地替换「目标方法的 `ArtMethod` 结构里的执行入口」。
- **做法**:
  1. 用 dexmaker 动态生成一个新类 `Meow<name>`(实际上是 hooker 类),包含 before/after 逻辑;
  2. 把目标 `ArtMethod` 的某些字段(入口点、native 标志)改成指向我们生成的 stub;
  3. 于是目标方法被调用 = 我们的钩子被调用。
- **好处**:不碰机器指令层,对指令集/CPU 细节宽容 → 兼容性最好,一直是默认引擎。
- **代价**:每次调用多一环对象/上下文传递,性能比纯 inline 略低。

## SandHook:Inline 型

- **思路**:纯 native inline hook。找到目标方法的机器码入口,在函数头部写跳板。
- **做法**:
  1. 解析目标方法(含 jit 编译产物)拿到真实入口地址;
  2. 备份开头几条指令;
  3. 覆盖成「跳到 hook 函数(经跳板/桩块)」;
  4. 执行完回调后再跳回原函数剩余指令。
- **好处**:性能好、贴近底层。
- **代价**:对 ARM/Thumb 指令长度、跳转范围、可写页等挑剔,个别 ROM / 指令集上容易崩。

## 框架如何二选一

核心在 `core/Main.java` 的 `loadEdxpImpls`:

```java
// 伪代码:优先 SandHook,失败回退 YAHFA
EdxpImpl impl;
try {
    impl = (EdxpImpl) Class.forName("com.elderdrivers.riru.edxp.sandhook.core.SandHookEdxpImpl")
              .getDeclaredConstructor().newInstance();
} catch (Throwable t) {
    impl = new YahfaEdxpImpl();   // 兜底
}
```

`EdxpImpl` 接口(常量 `YAHFA=1` / `SANDHOOK=2`)包装两样:

- **Proxy**:fork 回调,告诉框架「每次拿到一个新进程(或 system_server)要执行的入口」
- **Router**:生命周期编排(`prepare → installBootstrapHooks → loadModulesSafely → startXxxHook`)

变体实现:
- `edxp-yahfa/.../core/YahfaRouter.java`
- `edxp-sandhook/.../core/SandhookRouter.java`

## 走到最后一步:动态字节码

无论哪个引擎,最终「每个 hook 点都需要一段定制 Java 类」,这段类不能在编译期预知(目标是运行期告诉你 `findAndHookMethod("任何类","任何方法")`)→ 必须**运行时生成**:

- 生成器:`dexmaker` + `dalvikdx`(**运行时本次会话动态合成 dex**)
- 变体实现:
  - YAHFA 的 `DynamicBridge`(`edxp-yahfa/.../yahfa/dexmaker`)
  - SandHook 的 methodgen(`edxp-sandhook/.../methodgen`)
- 产物:一个 class 的 hooker,它实现了 `before/after` 回调并被引擎登记进「hook 注册表」

> 🔬 想看更底层的字节码与指令,跳到 [运行时字节码生成](/knowledge/dex-generation) 与 [ART 运行时与执行模型](/knowledge/art-internals)。

## 怎么选引擎(给模块开发者的建议)

- 默认:开箱即用 SandHook,失败自动退 YAHFA。
- 遇到「某些模块闪退」:手动切到 YAHFA 观察。
- 追求稳定:直接固定 YAHFA。
- 制造环境 / 逆向调试:优先 YAHFA(兼容)或单开一个机型隔离测试。

---

**下一步**: [模块加载机制](/how-it-works/module-loading)
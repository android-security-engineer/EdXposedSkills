# 隐藏 API 的访问与规避

> 这是 EdXposed 能 hook 系统内部方法的关键支撑之一。**没有它,连框架自己都编不过去。**
>
> 参考模块:`hiddenapi-stubs/`(编译期)、`android.security` 豁免链路(运行期)。

## 问题:Android 8 起,系统 API 分「可见」与「隐藏」

从 Android 9(Pie)正式、Android 8 雏形开始,Google 把 framework 里大量符号标为 hidden(非 SDK):

- **公开 API**:可自由调用。
- **hidden API(非 SDK API)**:普通应用调用会抛 `NoSuchMethodError`(未豁免)或需要 `hiddenapi` 豁免。

模块/框架要 hook 的恰恰很多是 hidden 的(如 `ActivityThread`、`LoadedApk` 内部)。于是有两道坎:

1. **编译期**:源码里写 `ActivityThread.handleBindApplication` → 普通 SDK 里**没有这个符号** → 编不过。
2. **运行期**:即使编译过,运行调用也可能被 hidden api 策略拦。

## 编译期:hiddenapi-stubs 伪造「类存在」

`hiddenapi-stubs` 模块做的事:声明一个 `framework-stub.jar`,里面**只含签名、没有实现**地写满了 hidden 符号。然后每个模块编译时用 `-Xbootclasspath/p:` 把它**前置到 bootclasspath**:

```groovy
afterEvaluate {
    tasks.withType(JavaCompile) {
        options.bootstrapClasspath = files(stubJar) + options.bootstrapClasspath
    }
}
```

效果:编译期「假装」这些 hidden 符号是 SDK 的一部分 → 通过编译。

> 这就是为什么几乎每个模块 `build.gradle` 都有那个 `afterEvaluate { JavaCompile }` 块。
> 缺符号时,**往 hiddenapi-stubs 加 stub**,而不是改 `compileSdkVersion`。

## 运行期:框架豁免 + 反射

即使编译过了,运行期直接调用 hidden API 仍可能被拦。框架的应对:

- 以 **system / root 身份**运行,hiddenapi 策略对系统进程、有豁免的应用放宽;
- 大部分 hook 走 **native + ArtMethod 改写**,绕开 Java 层面的调用检查;
- 需要 Java 反射拿 hidden 类时,框架/模块借助「豁免白名单」或直接操作 ART 内部结构。

## 各环节的关系图

```
源码引用 hidden 符号
   │
   ├─ 编译期: hiddenapi-stubs 提供签名 → 能编译
   │
   ├─ 运行期: 目标进程里,框架以特权身份注入
   │         + hook 走 native 改写 → 绕开 Java 检查
   │
   └─ 模块代码: 尽量通过 XposedHelpers / 反射获取,而非直接调用
```

## 给模块作者的实操建议

- **能走公开 API 就别碰 hidden**——维持兼容性。
- 要 hook hidden 方法时:
  1. 目标进程内用 `XposedHelpers.findClass("android.app.ActivityThread", ...)`(绕过编译期);
  2. 不要直接 `ActivityThread.someHiddenMethod()`;
  3. hook 点用字符串传参即可。
- 你自己写的框架代码引用 hidden 符号 → 在 `hiddenapi-stubs` 加 stub。

## 一句话记忆

> **编译期用 `hiddenapi-stubs` 骗过 javac,运行期用「特权注入 + native 改写」绕过 hiddenapi 策略。**

---

**下一步**: [疑难排查清单](/knowledge/troubleshooting)
# xposed-bridge:兼容 API 层

> 这一层决定了**模块开发者眼里**的 EdXposed 长什么样:他们 import 的还是 `de.robv.android.xposed.*`,和 2012 年的 Xposed 时代没有区别。
>
> 参考目录:`xposed-bridge/`。

## 为什么需要一层 bridge

Xposed 生态的模块(成千上万)都按 `de.robv.android.xposed.*` 这套接口写:

```java
import de.robv.android.xposed.IXposedHookLoadPackage;
import de.robv.android.xposed.XposedHelpers;
import de.robv.android.xposed.callbacks.XC_LoadPackage;

public class MyModule implements IXposedHookLoadPackage {
    public void handleLoadPackage(XC_LoadPackage.LoadPackageParam lpparam) {
        XposedHelpers.findAndHookMethod(
            "android.app.Activity", "onResume",
            new XC_MethodHook() {
                @Override protected void beforeHookedMethod(MethodHookParam param) {}
            });
    }
}
```

**要让老模块原样跑起来,框架必须原样提供这套 API** —— 这就是 `xposed-bridge` 的全部意义:贴着 rovo89 上游 `XposedBridge` 的兼容层。

## 它包含什么

`xposed-bridge` 提供 `de.robv.android.xposed.*` 命名空间下的全套公开类:

| 类别 | 代表类 |
| --- | --- |
| 入口接口 | `IXposedHookLoadPackage`、`IXposedHookZygoteInit` |
| 核心桥 | `XposedBridge`、`XposedHelpers` |
| 回调基类 | `XC_MethodHook`(before/after)、`XC_MethodReplacement` |
| 参数对象 | `XC_MethodHook.MethodHookParam`、`XC_LoadPackage.LoadPackageParam` |
| 辅助工具 | `XposedHelpers`(findAndHookMethod / findClass 等)、`de.robv.android.xposed.XC_MethodHook` |

模块编译时依赖的是这里;运行时真正执行的是引擎那边,桥只是「翻译 + 转发」的前台。

## 模块到引擎:一条委托链

模块调 `XposedHelpers.findAndHookMethod(...)` 后,实际走的是:

```
xposed-bridge(API 前台)
   ↓ 委托
DynamicBridge(变体实现:yahfa/dexmaker 或 sandhook/.../methodgen)
   ↓ 运行时生成 hooker 类(dexmaker/dalvikdx)
原生引擎(YAHFA / SandHook)把 ArtMethod 入口改写
```

> ⚠️ `DynamicBridge` 在不同引擎目录里各有一份同名实现 —— 名字相同、实现不同。找代码时注意路径(`edxp-yahfa/.../yahfa/dexmaker/` vs `edxp-sandhook/.../methodgen/`)。

## 兼容层的取舍

- **贴近上游**:尽量不改模块可见语义,`before/after`、参数语义与老 Xposed 一致。
- **内部可变**:引擎、字节码生成、路由都可以换 —— 只要不破坏这套 API 面。

**一句话**:桥这层锁死的是「模块契约」,放开的是「实现方式」。

---

**下一步**: [构建与打包](/architecture/build-packaging)
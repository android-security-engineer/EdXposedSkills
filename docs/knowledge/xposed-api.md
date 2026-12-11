# Xposed API 全景

> 本章给模块开发的一张 API 地图。从「一个 Hello World 模块」讲起,到会踩的每个坑。
>
> 配套可运行示例见 [示例:从空壳到第一个模块](/knowledge/example-first-module)。

## 模块长什么样

一个 Xposed 模块 = 一个普通 APK + 两个特征:

1. `AndroidManifest.xml` 里声明 `xposedmodule` 为 true 的 meta-data;
2. 实现 `IXposedHookLoadPackage`(常用)或 `IXposedHookZygoteInit`。

```java
public class MainHook implements IXposedHookLoadPackage {
    @Override
    public void handleLoadPackage(XC_LoadPackage.LoadPackageParam lpparam) {
        // 只在目标进程里做
        if (!lpparam.packageName.equals("com.example.target")) return;

        XposedHelpers.findAndHookMethod(
            "com.example.target.MainActivity",
            lpparam.classLoader,
            "onResume",
            new XC_MethodHook() {
                @Override protected void beforeHookedMethod(MethodHookParam param) {
                    Log.i("MyModule", "onResume called!");
                }
            });
    }
}
```

## 入口接口

| 接口 | 何时触发 | 典型用途 |
| --- | --- | --- |
| `IXposedHookLoadPackage` | 目标应用每个进程初始化时 | 90% 的模块只写这个 |
| `IXposedHookZygoteInit` | zygote 阶段(fork 之前) | 预置全局状态、给所有进程共享的东西 |
| (进阶)CMD/SystemServer    | 系统服务进程 | hook 系统服务 |

> ⚠️ `handleLoadPackage` 在**应用的每个进程**都会触发(主进程、`:`号子进程、远程 service 进程),自己按 `lpparam.packageName` / `processName` 过滤。

## 核心类速查

| 类 | 干什么 |
| --- | --- |
| `XposedBridge` | 全局桥:日志、hook 注册底层(low-level) |
| `XposedHelpers` | 高频工具箱(findAndHookMethod / findClass / setStaticField / callMethod …) |
| `XC_MethodHook` | before/after 回调 |
| `XC_MethodReplacement` | 直接替换方法返回(隐藏原实现) |
| `XC_MethodHook.MethodHookParam` | 方法参数容器:thisObject、args、getResult / setResult |
| `XC_LoadPackage.LoadPackageParam` | 进程上下文:packageName、classLoader、processName |

## 高频 API 三件套

### 1. `findAndHookMethod`

```java
XposedHelpers.findAndHookMethod(
    "com.example.Target",          // 类名(String 按需加载) 或 Class
    lpparam.classLoader,            // 从哪加载类(记得传!)
    "methodName",                   // 方法名
    Object.class,                   // 方法参数类型(可多个)
    new XC_MethodHook() { ... });   // 回调
```

关键坑:
- 传了 `Class` 就不用传 classLoader;传 String 时务必带 classLoader,否则 ClassNotFound。
- 方法重载按**参数类型列表**区分;类型是基本类型时要写 `int.class` 而不是 `Integer.class`。

### 2. `beforeHookedMethod` / `afterHookedMethod`

```java
new XC_MethodHook() {
    @Override
    protected void beforeHookedMethod(MethodHookParam param) { ... }
    @Override
    protected void afterHookedMethod(MethodHookParam param) { ... }
}
```

- before:在方法**真正执行前**骗参数、改返回值(`setResult`)。
- after:在方法执行后**拿到真实返回值**,再修改或记录。

### 3. `findAndHookConstructor` / 静态字段

```java
XposedHelpers.findAndHookConstructor("com.example.Target", lpparam.classLoader, ...);
XposedHelpers.setStaticObjectField(clazz, "sField", value);
Object v = XposedHelpers.getStaticObjectField(clazz, "sField");
```

## 回调的执行次序

多个 hook 挂在同一方法上,按**注册顺序**执行 before,逆序执行 after。可以用 `XposedBridge.hookAllMethods` 一次 hook 同名所有重载。

## 模块不可用时的自诊

- 目标应用没重启 → 重新启动目标进程。
- `LSPosed`/`Xposed` 图标里没勾选模块 → 检查作用域。
- `handleLoadPackage` 压根没执行 → 看 logcat 里框架日志,确定模块是否被加载(system 级别)。
- 一直 `ClassNotFound` → classLoader 传对了吗?

## 推荐阅读

- 深入 before/after 语义:见 [ART 运行时与执行模型](/knowledge/art-internals)
- 动态生成 hooker 类:见 [运行时字节码生成](/knowledge/dex-generation)

---

**下一步**: [示例:从空壳到第一个模块](/knowledge/example-first-module)
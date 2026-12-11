# 示例:从空壳到第一个模块

> 一个「能跑」的最小 Xposed 模块,从清单到 hook,一步步来。假设环境里已有 Android SDK。

## 工程骨架

一个最简 Android 工程 + `app` 模块:

```
MyModule/
├── app/
│   ├── build.gradle
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── java/com/example/mymodule/MainHook.java
│       └── res/
└── build.gradle / settings.gradle
```

## 1. AndroidManifest 声明「我是模块」

```xml
<application android:name="...">
    <meta-data
        android:name="xposedmodule"
        android:value="true" />
    <meta-data
        android:name="xposeddescription"
        android:value="在 MainActivity.onResume 上打日志" />
    <meta-data
        android:name="xposedminversion"
        android:value="82" />
</application>
```

三个 meta-data:
- `xposedmodule` = true → 被识别为模块(出现在框架作用域列表里);
- `xposeddescription` → 列表里显示的说明;
- `xposedminversion` → 最低 API 版本(写 `82` 兼容常见发行版)。

> 模块本体**不需要**任何 activity。它就是个带 meta-data 的 apk,逻辑全在入口类。

## 2. 实现入口类

```java
package com.example.mymodule;

import android.util.Log;
import de.robv.android.xposed.IXposedHookLoadPackage;
import de.robv.android.xposed.XC_MethodHook;
import de.robv.android.xposed.XposedHelpers;
import de.robv.android.xposed.callbacks.XC_LoadPackage;

public class MainHook implements IXposedHookLoadPackage {
    private static final String TAG = "MyModule";
    private static final String TARGET = "com.example.target";

    @Override
    public void handleLoadPackage(XC_LoadPackage.LoadPackageParam lpparam) {
        // 只处理目标应用
        if (!lpparam.packageName.equals(TARGET)) return;

        XposedHelpers.findAndHookMethod(
            "com.example.target.MainActivity",
            lpparam.classLoader,
            "onResume",
            new XC_MethodHook() {
                @Override
                protected void beforeHookedMethod(MethodHookParam param) {
                    Log.i(TAG, TARGET + " onResume 被调用了");
                }
            });
    }
}
```

## 3. 编译时依赖(build.gradle 片段)

```groovy
dependencies {
    // 对模块来说,Xposed API 是 compileOnly —— 运行时由框架提供
    compileOnly 'de.robv.android.xposed:api:82'
    compileOnly 'de.robv.android.xposed:api:82:sources'
}
```

> `compileOnly` 很关键:不要把 Xposed API 打进 apk,否则运行时类冲突。

## 4. 打包与安装

```bash
./gradlew :app:assembleRelease
# 把 apk 装到已刷 EdXposed 的设备
adb install app/build/outputs/apk/release/app-release.apk
```

## 5. 在框架里启用

1. 打开 EdXposed Manager / LSPosed 一类的管理端;
2. 在模块列表勾选 `MyModule`;
3. 作用域勾选目标应用 `com.example.target`;
4. **重启目标应用**(不是重开,是杀进程)。
5. logcat 里出现 `MyModule onResume 被调用了` → 成功。

## 常见错误排查

| 现象 | 原因 |
| --- | --- |
| 模块列表里看不到 | meta-data 没写 / 框架作用域没扫到(重启管理端) |
| handleLoadPackage 没执行 | 作用域没勾、模块没启用、目标没重启 |
| ClassNotFound: com.example.target... | classLoader 参数没传 |
| 方法挂不上且无报错 | 方法签名(参数类型)写错,或类还没被加载到 `classLoader` |

---

**下一步**: [YAHFA 与 SandHook 的底层差异](/knowledge/yahfa-vs-sandhook)
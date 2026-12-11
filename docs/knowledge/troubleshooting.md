# 疑难排查清单

> 按「现象 → 概率排序 → 具体动作」组织。框架加载、模块不生效、崩溃、构建四类。
>
> 排查永远先看 **logcat**:框架日志一般带 `edxp` / `Xposed` 前缀。

## 一、模块装了但完全不生效

| 现象 | 概率排序 | 动作 |
| --- | --- | --- |
| 目标应用没重启 | ★★★ | 杀进程,重新打开目标应用(fork 才加载) |
| 作用域没勾 | ★★☆ | 管理端 → 模块 → 作用域 → 勾目标应用 |
| 模块没启用 | ★★☆ | 管理端勾选模块本体 |
| `xposedminversion` 过高 | ★☆☆ | 降到 82 |
| manifest meta-data 缺失 | ★☆☆ | 检查 `xposedmodule=true` |
| 目标应用是系统应用且受保护 | ★☆☆ | 系统作用域单独处理 |

动作统一开头:清 logcat → 重启目标 → 过滤 `edxp`。

## 二、`ClassNotFound` / 方法挂不上

| 现象 | 原因与动作 |
| --- | --- |
| `ClassNotFound: com.example.X` | 目标类还没被加载:改用 `XposedHelpers.findClass(..., classLoader)` 延迟获取;或目标进程根本没有该类 |
| `找不到方法`(HookError) | 方法签名写错(参数类型、返回类型、重载);用 `XposedBridge.log` 打印所有重载核对 |
| hook 了但 before 没触发 | 方法没被调用(路径判断错了),或被别的模块抢先 `setResult` 了 |

## 三、框架/进程崩溃(多为引擎问题)

- **特征**:杀目标应用时 100% 崩,或只有某个 ROM 崩。
- **优先动作**:在配置里把引擎切到 **YAHFA**,重启观察。
  - 不崩了 → SandHook 在该机型/指令集不兼容。
- 仍崩 → 看 logcat 的 `backtrace`,定位是 native 段(引擎、Dobby)还是 Java 段。
- 某模块一勾选就崩 → 单独禁用该模块验证;多半是该模块 hook 姿势不兼容。

## 四、release 构建后才出现的运行时错误

| 现象 | 原因 |
| --- | --- |
| `NoSuchMethod` / `ClassNotFound`(release only) | **ProGuard 把类/方法删了**:确认该类是否被 `KeepAll`/`KeepMembers` 覆盖,或补 `proguard-rules.pro` keep 规则 |
| 反射找不到 native 里引用的类 | native 侧按名字找的类也要 keep |
| `@Keep` 没生效 | 检查混淆规则作用域与 keep 指令语法 |

> 记住这条铁律:release 有 `minifyEnabled true`,任何「被名字引用」的东西都要显式 keep。

## 五、构建问题

| 现象 | 原因与动作 |
| --- | --- |
| NDK 找不到 | `gradle.properties` 里 pinned `22.0.7026061`,安装对应版本或改 pin |
| Dobby 相关错误 | `git submodule update --init --recursive` |
| 编译 tip 报符号缺失 | 给 `hiddenapi-stubs` 加 stub(见 [隐藏 API](/knowledge/hidden-api)) |
| zip 产物里少了 dex | `prepareJars<Variant>` / `copyDex<Variant>` 链路:先看任务依赖是否被跳过 |
| 刷机后模块列表空 | 确认 `template_override` 模板完整、模块 zip 校验(.s)通过 |

## 六、通用排查姿势

```
1. adb logcat -c            清空
2. 复现操作                  重启目标 / 勾选模块
3. adb logcat | grep -E "edxp|Xposed|AndroidRuntime"
4. 区分 框架日志 / 模块日志 / 崩溃堆栈
5. 用二分法:禁用一半模块,缩小范围
```

## 结束语

EdXposed 是系统级注入,「没有测试套件、只能刷机验证」——所以**日志纪律**比什么都重要。花三分钟把 logcat 过滤练熟,比读三天文档有用。

---

这是本教学站的**终点**,也是你动手的开始。回头路:从 [它是谁](/intro/what-is-edxposed) 再走一遍,或直接去 [产品首页](/) 看全景。
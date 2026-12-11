# 构建与打包

> 本章串起「源码长什么样 → 怎么编出 EdXposed zip」。适合想动手改、或排查构建问题的人。
>
> 参考:根目录 `build.gradle`、`settings.gradle`、`gradle.properties`、`edxp-core/build.gradle`。

## 构建前置条件

| 条件 | 说明 |
| --- | --- |
| Android SDK | 编译 Android 工程必需 |
| NDK `22.0.7026061` | **钉死**在 `gradle.properties`,不要乱改 |
| Dobby 子模块 | `git submodule update --init --recursive` 必须先跑 |
| 网络 | 拉 gradle 依赖 |

> 本仓库是 Android 工程,需要完整 SDK 环境;纯 Node/前端沙箱编不出 zip。

## 版本怎么定

版本在根 `build.gradle`:

```groovy
buildVersionName = "..."   // 例:0.5.6
buildVersionCode = ...     // 例:somedigital
```

- 本地构建用这里的值;
- **CI(AppVeyor / GitHub Actions)会用环境变量覆盖**这两者。

另有 `apiCode`(在 `gradle.properties`):向模块上报的 Xposed API level。

## 两条构建命令

```bash
# 调试 + 发布两个变体
./gradlew zipRelease zipDebug

# 只要 release
./gradlew :edxp-core:zipRelease
```

产出都在 `edxp-core/release/EdXposed-<version>-<variant>.zip`。

## 打包到底发生了什么

`edxp-core` 的打包任务 `prepareJars<Variant>` 会收集:

1. **各模块的 dex jar**(由 `copyDex<Variant>` 从各 application 工程里抠出来):
   - `edxp-common` 逻辑
   - `xposed-bridge` API
   - `edxp-yahfa` / `edxp-sandhook`(两个引擎的 dex)!
   - `edxp-service`、`dexmaker` 等
2. **native 产物** `libriru_edxp.so`(每个 ABI 一份)
3. **模板骨架** `template_override/` 的内容(customize.sh / service.sh / post-fs-data.sh / module.prop.tpl / sepolicy)
4. 为关键文件生成 **SHA-256 侧车文件(`.s`)**

然后全部收进一个 Magisk 模块 zip。

## 变体的意义

- **variant**:debug / release。
- **release 会开 `minifyEnabled true`(ProGuard)** —— 这就是为什么 `KeepAll`/`KeepMembers`/`proguard-rules.pro` 如此重要:被反射、被 native 调用、暴露给模块的类,**release 下没被 keep 就没了**,运行时表现为 `NoSuchMethod` / `ClassNotFound`,且只在 release 出现。排这类问题时先想到 keep 规则。

## 刷机部署

```bash
./gradlew :edxp-core:flashRelease            # push + magisk --install-module
./gradlew :edxp-core:flashAndRebootRelease   # 刷完重启
```

验证方式只有一个:**logcat**。没有测试套件。改完记得 `reboot` 才能让 zygote 重新 fork 出带框架的进程。

## 常见构建问题速查

| 症状 | 大概率原因 |
| --- | --- |
| 找不到 NDK | 版本没对上 `22.0.7026061` |
| Dobby 相关报错 | 没跑 `git submodule update --init --recursive` |
| 编译 tip 报符号缺失 | hiddenapi 存根没生效 / 需要加 stub 到 `hiddenapi-stubs` |
| release 版运行时 NoSuchMethod | keep 规则漏了,见上文 minify 说明 |

---

**代码架构一篇至此结束**。接下来进入 [知识点与细节](/knowledge/xposed-api):自底向上把 Xposed API、ART、字节码、隐蔽 API、疑难排查讲透。
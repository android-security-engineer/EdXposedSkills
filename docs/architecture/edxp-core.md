# edxp-core:打包根与原生入口

> 这是**最终产物**所在地:一个可刷入的 Magisk zip。理解它 = 理解整个工程如何收敛。

## 这个模块的三重身份

1. **Native 本体**:`src/main/cpp` 下的 C/C++(CMake 构建),产 `libriru_edxp.so`,是真正被 Riru 加载进 zygote 的东西。
2. **打包根**:它的 `build.gradle` 负责把**所有其他模块的 dex jar** + 各 ABI 的 so 收进 `template_override/`,再 zip 成最终模块包。
3. **模板载体**:`template_override/` 里是 Magisk 模块骨架(`customize.sh`、`service.sh`、`post-fs-data.sh`、`module.prop.tpl`、sepolicy),会被**原样**拷贝进 zip,并生成 SHA-256 侧车文件(`.s`)。

## 构建与产出

```bash
# 前置:拉取 Dobby 子模块
git submodule update --init --recursive

# 构建两个变体(debug / release)
./gradlew zipRelease zipDebug

# 只构建 release
./gradlew :edxp-core:zipRelease
```

产物路径:`edxp-core/release/EdXposed-<version>-<variant>.zip`。

> ⚠️ **本仓库要求** NDK `22.0.7026061`(pinned in `gradle.properties`),不要擅自改 `compileSdkVersion` 或 NDK 版本。

## 部署到真机

Gradle 任务按变体自动生成(`edxp-core/build.gradle`):

```bash
./gradlew :edxp-core:flashRelease        # push + magisk --install-module(经 adb)
./gradlew :edxp-core:flashAndRebootRelease   # 刷完自动重启
```

> 这里**没有测试套件 / lint / run target** —— 这是运行在 zygote 内的系统级注入代码,验证方式是刷机 + 看 logcat。别指望能跑单测。

## Native 侧的关键文件

| 文件 | 职责 |
| --- | --- |
| `cpp/main/main.cpp` | Riru 模块入口:初始化、hook fork 系列 |
| `cpp/main/edxp_context.cpp` | 注入上下文(ABI、版本、路径) |
| `cpp/config_manager.cpp` | 读 `/data/adb/edxp` 与 `/data/misc/...` 配置,定作用域 |

`config_manager.cpp` 顶部有一段完整的路径/配置注释 —— **改作用域、安装器、模块启停逻辑前先读它**。

## 收尾的哲学

`edxp-core` 自己写的逻辑很少,它的存在主要是「**组装与分发**」:

- native 只做「出生即接管」;
- 业务全在 `edxp-common`;
- 引擎全是插槽;
- 它只管把这一切**编成一个能装的 zip**。

**这就是为什么改新功能时,你的手应该伸向 `edxp-common` 而不是 `edxp-core`。**

---

**下一步**: [edxp-common:共享框架](/architecture/edxp-common)
# 作用域与配置系统

> 本章回答:**框架怎么知道「哪个模块给哪个应用生效」?配置放哪、谁在读?**
>
> 参考文件:`edxp-core/src/main/cpp/config_manager.cpp`(native 读取),`edxp-common/.../config/ConfigManager.java`、`config/BaseEdxpConfig.java`(Java 侧)。

## 配置分两层读

EdXposed 的配置横跨 native 与 Java 两侧,但**源头一致**:

| 路径 | 用途 |
| --- | --- |
| `/data/adb/edxp` | Magisk 模块作用域 / 安装器配置(老路径) |
| `/data/misc/$misc_path/...` | 实例所用 misc 数据分区路径(新分发形态) |

`config_manager.cpp` 顶部有一段很完整的路径文档注释——**改这块代码前先读它**。

## 作用域模型:黑名单 + 白名单

模块默认对**所有应用生效**显然是危险的,框架用两层过滤器控制:

```
模块 → 作用于哪些进程?
  │
  ├─ 白名单(module_scope/whitelist)
  │    只对列出的包名生效
  │
  └─ 全局默认 → 再从黑名单排除(blacklist)
       排除某些系统包 / 敏感进程
```

决定「某进程要不要加载某模块」时,核心是一张「包名 ↔ 模块」的匹配表,由安装器(如 `EdXposed Manager` 一类管理 App)写入配置。

## 哪个 App 有资格写配置:installer 概念

配置里还记录**安装器包名**与**版本**,作用:

- 只有被识别的安装器能合法读写作用域;
- 防止另一个普通 App 篡改配置(属于权限模型的一环)。

## Java 侧读取流程

`ConfigManager.java` / `BaseEdxpConfig.java` 做的事:

```java
// 伪代码:读取 + 缓存 + 解析
ConfigManager cfg = ...;
cfg.isModuleEnabled(pkg, modulePkg);   // 作用域判断的关键 API
cfg.getInstallerPkg();                  // 安装器包名
```

关键行为:

- 配置**在读时分发给需要的模块**;每次 fork 前(或配置变更事件)重读,避免长期缓存失效。
- `BaseEdxpConfig` 提供具体实现,`ConfigManager` 是统一入口,防止各处散读。

## 作用域判断失败怎么办(常见坑)

- 现象:模块已勾选,却不生效。
- 排查顺序:
  1. 是不是**新装了模块没重启进程**?(模块列表变化要重启目标应用)
  2. 目标包名拼写/大小写错误?
  3. 是否被黑名单命中?
  4. 配置路径权限 / 属主问题(不是 root 写入的)。
- 详见 [疑难排查清单](/knowledge/troubleshooting)。

## 配置的一切最终落到 native

因为 fork 发生在 native,「要不要给这个 fork 出的进程装模块」的隐私判断也在 native 侧完成(`config_manager.cpp`),Java 侧只是把同源配置捞出来给模块用。**理解这条「native 决定 → Java 执行」的分工,是读懂框架的一半。**

---

**下一步**: [代码架构](/architecture/module-map)
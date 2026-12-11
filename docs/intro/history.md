# 从 Xposed 到 EdXposed 的历史

> 理解一段技术史,是理解「为什么长成这样」的最快方式。

## 2012:rovo89 的 Xposed 革命

`XposedFramework` 开创了「安装 App -> 刷入框架 -> 插件即生效」的玩法。它的核心思路非常早年:

- 替换系统里的 `app_process` 二进制,在 `zygote` 启动的**最早期**就接管,然后 `XposedBridge.main()` 被调用
- 自此,zygote 分裂出的**所有**进程,都先天带着 Xposed 环境
- 模块通过 `XposedInstaller` 安装与勾选

在那个年代这是天才的设计:一个可替换的二进制,换来了整个生态。

## 2017-2018:Android 8 的转折点

Android 8 (Oreo) 对 ART 做了大规模重构(这就是后来 Android 9 开始官方对齐 ART 的序章)。关键变化:

1. **ART 走向所谓「深度定制」**:方法执行的入口、解释器与编译器的分工大幅调整。
2. **系统镜像 hash / 分区变化**:OTA 升级路径被保护,`app_process` 没人敢换。
3. **对「替换系统二进制」零容忍**。

于是经典的 `Xposed v87` 停在 Android 7。官方 Xposed 死在了这个断崖上。

## 2018-2019:Riru 与「端到端」方案的塌缩

社区开始两条路线分岔:

- **RikkaApps 的 Riru**:不再替换二进制,而是在 Magisk 体系内,借 `magisk` 的初始化阶段把自定义 so 注入 zygote 的 DLL 加载器,以此获得与替换 binary 同等的「进 zygote」能力。**注入方式从「替换」变成「挂载 + 调用 dlopen」。**
- **Xposed 的整体思路需要被重新实现**:注入拿到了,但 hook 引擎全部重写。

EdXposed 就是在「Riru 进 zygote + 新编译的 hook 引擎」这套骨架下诞生的。它由 `Microg`(rvit 的团队)、`turlock` 等维护,目标是**把 Android 7 时代积累的 Xposed 模块,原样带到 Android 8~11**。

## 双引擎:YAHFA 与 SandHook 的分工

实现「hook 一个 Java 方法」,在 ART 层面有两条主流路线,EdXposed 干脆两条都做,让用户按设备兼容性选择:

| 引擎 | 实现路线 | 特点 |
| --- | --- | --- |
| **YAHFA** | 基于「dex 方法替换 + ArtMethod 宽度适配」 | 实现相对简单、对机型宽容度好、长期作为默认 |
| **SandHook** | 基于「Inline Hook + 入口点改写」 | 性能更强,但对指令集细节要求苛刻,坏机器上可能崩 |

框架启动时会在 `core/Main` 里**尝试加载 SandHookEdxpImpl,失败则回退 YAHFA**,这就是「双引擎」的本质:默认安全,能冲就冲。

## 2020 之后:格局分化与 EdXposed 的位置

- **LSPosed**:基于 Riru v2(Zygisk)的新实现,API 新、活得很旺。
- **太极 / Taichi**:单应用 hook,不走系统注入,强调免 root 场景。
- **EdXposed**:停留在 Android 8~11 的黄金兼容带,代码结构清清爽爽,是全套 Xposed 兼容框架里**最适合读源码学习的一版**——这也是本站选它做教材的原因之一。

> 📖 引申思考:为什么官方 Xposed 的「替换 app_process」会死,而 Riru 的「注入 zygote」能活?本质是**能否经受 OTA 与签名校验**。这个问题在 [Riru 注入原理](/how-it-works/riru-injection) 里有答案。

---

**下一步**: [适用场景与能力边界](/intro/positioning)
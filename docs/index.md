---
layout: home

hero:
  name: EdXposed
  text: 兼容 Xposed API 的 ART Hook 框架
  tagline: 从「它是什么」到「架构与原理的每一行」,一套完整的系统化教学文档
  actions:
    - theme: brand
      text: 开始学习
      link: /intro/what-is-edxposed
    - theme: alt
      text: 查看架构
      link: /architecture/module-map
    - theme: alt
      text: GitHub
      link: https://github.com/ElderDrivers/EdXposed

features:
  - icon: 🎯
    title: 它是什么
    details: 定义、定位、能力边界与适用场景,30 分钟建立整体认知。
    link: /intro/what-is-edxposed
  - icon: ⚙️
    title: 它是如何解决问题的
    details: 从 zygote 注入到模块加载,拆解运行时主流程与双引擎原理。
    link: /how-it-works/runtime-flow
  - icon: 🧱
    title: 代码架构
    details: 一张模块依赖图 + 逐模块讲解,看懂 gradle 工程里每一块拼图。
    link: /architecture/module-map
  - icon: 🔬
    title: 原理与知识点
    details: ART 执行模型、隐藏 API、inline hook、字节码生成……把细节拆到底。
    link: /knowledge/art-internals
  - icon: 📦
    title: 构建与刷入
    details: 从源码到 Magisk zip 的完整链路,以及真机验证方法。
    link: /architecture/build-packaging
  - icon: 🔧
    title: 疑难排查
    details: 常见坑位与 logcat 排查清单,少走弯路。
    link: /knowledge/troubleshooting
---

::: tip 两个站点分工
本站(<code>/docs</code>)是教学文档;定制化产品首页在仓库的 <code>website/</code> 目录(React + AntD 构建)。本站聚焦「讲清楚原理」,首页负责「展示与导航」。
:::
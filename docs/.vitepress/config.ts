import { defineConfig } from 'vitepress'

// 部署约定见仓库根目录 deploy/nginx.conf:
// 根路径  /      → website 产物(React 定制首页)
// 子路径  /docs/ → 本 VitePress 产物
// 因此本站 base 必须固定为 /docs/。
// 本地联调:website dev 在 5173,本站 dev 在 5174(见 website/vite.config.ts 的 proxy)。
// “返回网站首页”指向本地 5173;正式部署时请将 WEBSITE_HOME 改为产品首页地址,例如 'https://your.domain/'。
const WEBSITE_HOME = process.env.WEBSITE_HOME || 'http://localhost:5173/'

export default defineConfig({
  lang: 'zh-CN',
  title: 'EdXposed',
  description: '兼容 Xposed API 的 Android ART Hook 框架 —— 从是什么到原理的系统化教学',

  // 文档站挂在 /docs 子路径下
  base: '/docs/',
  cleanUrls: true,
  lastUpdated: true,
  outDir: '.vitepress/dist',

  head: [
    ['link', { rel: 'icon', href: '/docs/favicon.svg' }],
    ['meta', { name: 'theme-color', content: '#0b1020' }],
  ],

  markdown: {
    theme: { light: 'github-light', dark: 'one-dark-pro' },
    lineNumbers: true,
  },

  themeConfig: {
    logo: { src: '/docs/favicon.svg', width: 26, height: 26 },
    nav: [
      { text: '入门', link: '/intro/what-is-edxposed' },
      { text: '原理', link: '/how-it-works/runtime-flow' },
      { text: '架构', link: '/architecture/module-map' },
      { text: '知识点', link: '/knowledge/art-internals' },
      { text: '产品首页', link: WEBSITE_HOME, external: true, target: '_self' },
    ],
    sidebar: {
      '/intro/': [
        {
          text: '入门',
          items: [
            { text: '站在全局看 EdXposed', link: '/intro/what-is-edxposed' },
            { text: '它解决什么问题', link: '/intro/why-hook' },
            { text: '从 Xposed 到 EdXposed 的历史', link: '/intro/history' },
            { text: '适用场景与能力边界', link: '/intro/positioning' },
          ],
        },
      ],
      '/how-it-works/': [
        {
          text: '原理与机制',
          items: [
            { text: '运行时主流程', link: '/how-it-works/runtime-flow' },
            { text: 'Riru 注入与 zygote', link: '/how-it-works/riru-injection' },
            { text: 'YAHFA / SandHook 双引擎', link: '/how-it-works/hook-engines' },
            { text: '模块加载机制', link: '/how-it-works/module-loading' },
            { text: '作用域与配置系统', link: '/how-it-works/scopes-config' },
          ],
        },
      ],
      '/architecture/': [
        {
          text: '代码架构',
          items: [
            { text: '模块依赖地图', link: '/architecture/module-map' },
            { text: 'edxp-core:打包根与原生入口', link: '/architecture/edxp-core' },
            { text: 'edxp-common:共享框架', link: '/architecture/edxp-common' },
            { text: 'xposed-bridge:API 兼容层', link: '/architecture/xposed-bridge' },
            { text: '构建、打包与部署', link: '/architecture/build-packaging' },
          ],
        },
      ],
      '/knowledge/': [
        {
          text: '知识点与细节',
          items: [
            { text: 'Xposed API 全景', link: '/knowledge/xposed-api' },
            { text: '示例:从空壳到第一个模块', link: '/knowledge/example-first-module' },
            { text: 'YAHFA 与 SandHook 的底层差异', link: '/knowledge/yahfa-vs-sandhook' },
            { text: 'ART 运行时与执行模型', link: '/knowledge/art-internals' },
            { text: '运行时字节码生成', link: '/knowledge/dex-generation' },
            { text: '隐藏 API 的访问与规避', link: '/knowledge/hidden-api' },
            { text: '疑难排查清单', link: '/knowledge/troubleshooting' },
          ],
        },
      ],
    },
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    lastUpdated: { text: '最后更新', formatOptions: { dateStyle: 'short', timeStyle: 'short' } },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
          modal: {
            noResultsText: '没有找到相关结果',
            resetButtonTitle: '清除查询',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
          },
        },
      },
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/ElderDrivers/EdXposed' }],
    footer: {
      message: '基于 VitePress 构建 —— 双站并存教学体系的一部分',
      copyright: 'Copyright © 2026 EdXposedSkills',
    },
  },
})
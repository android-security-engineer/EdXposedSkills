import { Col, Flex, Row, Tag } from 'antd'

/** 架构分层:每层一张卡片 */
const LAYERS: Array<{
  name: string
  zh: string
  subs: Array<{ key: string; desc: string }>
  accent?: string
}> = [
  {
    name: 'User Modules',
    zh: '用户 Xposed 模块',
    subs: [
      { key: '任意安装的 .apk', desc: 'LinkIt / GravityBox / Edge Module…' },
      { key: '调用 Xposed API', desc: 'findAndHookMethod / hookAllMethods …' },
    ],
  },
  {
    name: 'xposed-bridge',
    zh: 'API 兼容层',
    subs: [
      { key: 'XposedBridge / XposedHelpers', desc: '兼容上游 rovo89 官方 API' },
      { key: 'XC_* 回调体系', desc: 'before / after / replace 全套钩子类型' },
    ],
  },
  {
    name: 'edxp-common',
    zh: '共享框架',
    subs: [
      { key: 'Main 入口 · EdxpImpl 选择', desc: '运行时选定 YAHFA 或 SandHook' },
      { key: 'Router 生命周期', desc: 'prepare → bootstrap hooks → 模块加载' },
      { key: 'ConfigManager', desc: '作用域黑白名单 / 安装器管理' },
    ],
  },
  {
    name: 'Engine Hookers',
    zh: 'Hook 引擎层',
    subs: [
      { key: 'edxp-yahfa', desc: '基于 dex 复写 + inline,侧重兼容' },
      { key: 'edxp-sandhook', desc: '基于 SandHook 稳定实现' },
    ],
    accent: 'dual',
  },
  {
    name: 'edxp-core',
    zh: 'Riru 原生模块(打包根)',
    subs: [
      { key: 'libriru_edxp.so', desc: 'C++ hook 住 fork 调用' },
      { key: '收集各模块 dex → Magisk zip', desc: '模板化 Magisk 模块安装' },
    ],
  },
  {
    name: 'zygote / ART',
    zh: '宿主运行时',
    subs: [
      { key: 'nativeForkAndSpecialize', desc: '在进程分裂点注入' },
      { key: 'Dobby inline hook', desc: '线程上下文无关的稳定插桩' },
    ],
  },
]

const RUNTIME_STEPS = [
  { n: '01', t: 'Riru 注入', d: 'Magisk 启动后率先把 libriru_edxp.so 加载进 zygote' },
  { n: '02', t: '原生 fork 钩子', d: 'native 侧 hook 住 nativeForkAndSpecialize 等调用' },
  { n: '03', t: 'Java 入口', d: 'core/Main 静态初始化选定 SandHook / YAHFA 的 EdxpImpl' },
  { n: '04', t: 'Router 驱动', d: 'prepare → installBootstrapHooks → loadModulesSafely' },
  { n: '05', t: '逐进程注入', d: '每个应用与 system_server 起步时加载作用域内模块' },
]

function Arrow({ label }: { label?: string }) {
  return (
    <Flex justify="center" align="center" style={{ padding: '2px 0', color: '#6b92ff' }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 12, marginRight: 8, color: '#5f6c9a' }}>
        {label ?? ''}
      </span>
      <svg width="18" height="14" viewBox="0 0 18 14" fill="none">
        <path d="M1 7h13m0 0l-4-4m4 4l-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Flex>
  )
}

export default function Architecture() {
  return (
    <section className="dark-section section" id="architecture" style={{ padding: '96px 0' }}>
      <div className="container">
        <div className="section-head" style={{ maxWidth: 820 }}>
          <p className="section-kicker" style={{ color: '#6b92ff' }}>
            Architecture
          </p>
          <h2 className="section-title">从模块依赖到运行时的完整图景</h2>
          <p className="section-desc">
            一个 Xposed 模块的调用,会穿过「API 兼容层 → 共享框架 → Hook
            引擎 → 原生桥接」四层,最终落到 ART
            的方法上。每一层都在本站文档里有逐文件的讲解。
          </p>
        </div>

        <Flex justify="center" wrap gap={2}>
          {/* 分层架构图 */}
          <div style={{ width: 560, minWidth: 320 }}>
            {LAYERS.map((layer, i) => (
              <div key={layer.name}>
                <div
                  className="glass-card"
                  style={{
                    padding: '14px 20px',
                    textAlign: 'center',
                    borderColor:
                      layer.accent === 'dual'
                        ? 'rgba(0,201,167,0.5)'
                        : 'rgba(255,255,255,0.12)',
                  }}
                >
                  <Flex justify="center" align="center" gap={10} wrap>
                    <span style={{ color: '#f3f6ff', fontWeight: 700, fontSize: 15, fontFamily: 'var(--mono)' }}>
                      {layer.name}
                    </span>
                    <span style={{ color: '#7a88b8', fontSize: 12.5 }}>{layer.zh}</span>
                    {i === 0 && (
                      <Tag color="gold" style={{ marginInlineStart: 4 }}>
                        宿主
                      </Tag>
                    )}
                  </Flex>
                  <div style={{ color: '#93a1c8', fontSize: 12.5, marginTop: 6, lineHeight: 1.6 }}>
                    {layer.subs.map((s) => (
                      <div key={s.key}>
                        <b style={{ color: '#c9d4f5', fontWeight: 600 }}>{s.key}</b>
                        <span> — {s.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {i < LAYERS.length - 1 && <Arrow />}
              </div>
            ))}
          </div>
        </Flex>

        {/* 运行时流程 */}
        <div style={{ marginTop: 72 }}>
          <h3
            style={{
              color: '#f3f6ff',
              fontSize: 21,
              fontWeight: 700,
              margin: '0 0 6px',
              textAlign: 'center',
            }}
          >
            一次系统启动,EdXposed 如何把模块送进每个进程
          </h3>
          <p style={{ textAlign: 'center', color: '#7a88b8', margin: '0 0 34px', fontSize: 14 }}>
            这就是整套框架的运行时主线,文档会逐环节展开
          </p>
          <Row gutter={[18, 18]}>
            {RUNTIME_STEPS.map((s) => (
              <Col xs={24} sm={12} lg={24 / 5} key={s.n}>
                <div
                  className="glass-card"
                  style={{ padding: 18, height: '100%', borderColor: 'rgba(255,255,255,0.10)' }}
                >
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 13, color: '#6b92ff', marginBottom: 8 }}>
                    {s.n}
                  </div>
                  <div style={{ color: '#eef2ff', fontWeight: 600, fontSize: 15, marginBottom: 6 }}>
                    {s.t}
                  </div>
                  <div style={{ color: '#93a1c8', fontSize: 12.5, lineHeight: 1.7 }}>{s.d}</div>
                </div>
              </Col>
            ))}
          </Row>
        </div>
      </div>
    </section>
  )
}
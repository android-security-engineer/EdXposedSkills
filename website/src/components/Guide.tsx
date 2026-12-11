import { Card, Col, Flex, Row, Button } from 'antd'
import { ReadOutlined, ArrowRightOutlined } from '@ant-design/icons'

const STEPS = [
  {
    n: '第一步',
    title: '它是什么',
    desc: '定义、定位与适用场景:一个基于 Riru 的 ART Hook 框架,兼容 Xposed API,支持 Android 8.0 ~ 11。快速建立整体认知。',
    href: '/docs/intro/what-is-edxposed',
  },
  {
    n: '第二步',
    title: '它如何解决问题',
    desc: '从注入点到模块加载:zygote 注入、双引擎原理、Router 生命周期、作用域与配置。读懂核心机制。',
    href: '/docs/how-it-works/runtime-flow',
  },
  {
    n: '第三步',
    title: '原理与知识点细节',
    desc: 'ART / 字节码 / hidden API / Dobby inline hook / 构建与打包……把每一个技术细节逐层拆解,达到能自己改框架的水平。',
    href: '/docs/knowledge/art-internals',
  },
]

export default function Guide() {
  return (
    <section className="section" id="guide" style={{ background: 'var(--bg-soft)', paddingTop: 8 }}>
      <div className="container">
        <div className="section-head">
          <p className="section-kicker">Learning Path</p>
          <h2 className="section-title">跟着这条路径,把 EdXposed 学透</h2>
          <p className="section-desc">
            文档站按“认知 → 机制 → 原理”组织,每一篇都由浅入深、可独立阅读。
            不需要任何前置知识,从零起步。
          </p>
        </div>

        <Row gutter={[24, 24]}>
          {STEPS.map((s, i) => (
            <Col xs={24} md={8} key={s.title}>
              <Card
                hoverable
                className="light-card"
                style={{ height: '100%', border: 'none', boxShadow: 'none' }}
                styles={{ body: { padding: 28 } }}
              >
                <Flex vertical gap={14} style={{ height: '100%' }}>
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 999,
                      background: 'linear-gradient(135deg, var(--primary), var(--accent))',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: 16,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {i + 1}
                  </div>
                  <div style={{ color: 'var(--ink-3)', fontFamily: 'var(--mono)', fontSize: 13 }}>{s.n}</div>
                  <div style={{ fontSize: 19, fontWeight: 700 }}>{s.title}</div>
                  <div style={{ color: 'var(--ink-2)', fontSize: 14, lineHeight: 1.8, flex: 1 }}>{s.desc}</div>
                  <Button
                    type="link"
                    href={s.href}
                    icon={<ArrowRightOutlined />}
                    iconPosition="end"
                    style={{ paddingInline: 0, alignSelf: 'flex-start' }}
                  >
                    进入本章
                  </Button>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>

        <Flex justify="center" style={{ marginTop: 48 }}>
          <Button
            type="primary"
            size="large"
            icon={<ReadOutlined />}
            href="/docs/"
            style={{ height: 46, paddingInline: 32, fontSize: 15 }}
          >
            前往文档站,开始系统学习
          </Button>
        </Flex>
      </div>
    </section>
  )
}
import { Card, Col, Flex, Row, Typography } from 'antd'
import {
  FrownOutlined,
  QuestionCircleOutlined,
  BulbOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons'

const CARDS = [
  {
    icon: <FrownOutlined style={{ fontSize: 26, color: 'var(--danger)' }} />,
    title: '痛点一:Xposed 传统路线断裂',
    desc: 'Android 8 之后,官方 Xposed 无法再通过替换 app_process 提供通用 hook。ART 深度定制、A/B 分区、OTA 升级都让“装框架”变得越来越重,模块开发者失去了稳定的运行底座。',
  },
  {
    icon: <QuestionCircleOutlined style={{ fontSize: 26, color: 'var(--warn)' }} />,
    title: '痛点二:Hook 本身很难',
    desc: '要 hook 任意应用的方法,必须同时解决三层问题:native inline hook 跨版本兼容、Java 层动态生成字节码、以及访问系统隐藏 API。任何一层做不好,模块就跑不起来。',
  },
  {
    icon: <BulbOutlined style={{ fontSize: 26, color: 'var(--accent)' }} />,
    title: 'EdXposed 的答案',
    desc: '借 Riru 以轻量方式注入 zygote,复用 Dobby 做 inline hook,提供 YAHFA / SandHook 双引擎;上层完整复刻 Xposed API,让成千上万个既有模块几乎零改动直接运行。',
  },
]

export default function Problem() {
  return (
    <section className="section" id="problem">
      <div className="container">
        <div className="section-head">
          <p className="section-kicker">Why</p>
          <h2 className="section-title">它解决了一个什么问题</h2>
          <p className="section-desc">
            没有 hook,就无法在不修改应用的前提下观察和改变系统行为。理解 EdXposed 的价值,
            要先看清 Xposed 生态曾经的困境与它给出的解法。
          </p>
        </div>

        <Row gutter={[24, 24]}>
          {CARDS.map((c, i) => (
            <Col xs={24} md={8} key={c.title}>
              <Card
                className="light-card"
                style={{ height: '100%', border: 'none', boxShadow: 'none' }}
                styles={{ body: { padding: 28 } }}
              >
                <Flex vertical gap={16}>
                  <Flex align="center" gap={12}>
                    <div
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 14,
                        background: 'var(--bg-soft)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {c.icon}
                    </div>
                    <Typography.Text style={{ color: 'var(--ink-3)', fontFamily: 'var(--mono)', fontSize: 13 }}>
                      0{i + 1}
                    </Typography.Text>
                  </Flex>
                  <Typography.Title level={4} style={{ margin: 0, fontSize: 18 }}>
                    {c.title}
                  </Typography.Title>
                  <Typography.Paragraph style={{ color: 'var(--ink-2)', fontSize: 14.5, lineHeight: 1.8, margin: 0 }}>
                    {c.desc}
                  </Typography.Paragraph>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>

        <Flex
          align="center"
          justify="center"
          gap={12}
          wrap
          style={{ marginTop: 36, color: 'var(--ink-2)', fontSize: 14 }}
        >
          <span>传统 Xposed</span>
          <ArrowRightOutlined style={{ color: 'var(--danger)' }} />
          <span>瓶颈:替换 app_process · 单引擎 · 与 OTA 冲突</span>
          <ArrowRightOutlined style={{ color: 'var(--primary)' }} />
          <span>
            EdXposed:<b>Riru 注入 + 双引擎 + 兼容 API</b>
          </span>
        </Flex>
      </div>
    </section>
  )
}
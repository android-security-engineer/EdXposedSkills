import { Card, Col, Flex, Row, Typography } from 'antd'
import {
  ApiOutlined,
  SwapOutlined,
  RocketOutlined,
  ControlOutlined,
  AppstoreOutlined,
  ToolOutlined,
} from '@ant-design/icons'

const FEATURES = [
  {
    icon: <ApiOutlined />,
    title: 'Xposed API 完全兼容',
    desc: 'XposedBridge、XposedHelpers、XC_MethodHook 全套 API,模块开发者零迁移成本。',
  },
  {
    icon: <SwapOutlined />,
    title: 'YAHFA / SandHook 双引擎',
    desc: '运行时自由切换,兼顾兼容性与稳定性,应对不同 Android 版本的差异。',
  },
  {
    icon: <RocketOutlined />,
    title: 'Riru 原生注入',
    desc: '无需替换 app_process,通过 Magisk + Riru 轻量寄生在 zygote,与系统更新解耦。',
  },
  {
    icon: <ControlOutlined />,
    title: '精细作用域控制',
    desc: '黑白名单机制决定哪些应用加载哪些模块,粒度到包名与进程。',
  },
  {
    icon: <AppstoreOutlined />,
    title: '系统进程同样可 hook',
    desc: 'system_server 与普通应用一视同仁,支撑 SystemUI、锁屏等系统级定制。',
  },
  {
    icon: <ToolOutlined />,
    title: '面向教学的完整剖析',
    desc: '不只是工具:从 ART 原理到隐藏 API 规避,本站把每一个机制讲透,并可插桩扩展。',
  },
]

export default function Features() {
  return (
    <section className="section" id="features">
      <div className="container">
        <div className="section-head">
          <p className="section-kicker">Features</p>
          <h2 className="section-title">它凭什么站得住</h2>
          <p className="section-desc">
            工程上,EdXposed 用一套精心设计的模块链解决“通用 hook 很难”的问题;
            教学上,本站把这套设计拆开来讲,确保你看得懂、用得来、也改得起。
          </p>
        </div>

        <Row gutter={[24, 24]}>
          {FEATURES.map((f) => (
            <Col xs={24} sm={12} lg={8} key={f.title}>
              <Card
                hoverable
                className="light-card"
                style={{ height: '100%', border: 'none', boxShadow: 'none' }}
                styles={{ body: { padding: 26 } }}
              >
                <Flex vertical gap={14}>
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 13,
                      background: 'linear-gradient(135deg, rgba(79,124,255,0.16), rgba(79,124,255,0.05))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 23,
                      color: 'var(--primary)',
                    }}
                  >
                    {f.icon}
                  </div>
                  <Typography.Title level={4} style={{ margin: 0, fontSize: 17 }}>
                    {f.title}
                  </Typography.Title>
                  <Typography.Paragraph
                    style={{ color: 'var(--ink-2)', fontSize: 14, lineHeight: 1.75, margin: 0 }}
                  >
                    {f.desc}
                  </Typography.Paragraph>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      </div>
    </section>
  )
}
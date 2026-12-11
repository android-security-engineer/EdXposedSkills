import { Button, Flex, Layout, Typography } from 'antd'
import { GithubOutlined, ReadOutlined } from '@ant-design/icons'

const NAV_LINKS = [
  { label: '问题', href: '#problem' },
  { label: '架构', href: '#architecture' },
  { label: '特性', href: '#features' },
  { label: '学习路径', href: '#guide' },
]

const GITHUB = 'https://github.com/ElderDrivers/EdXposed'

export default function NavBar() {
  return (
    <Layout.Header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        height: 64,
        padding: '0 24px',
        background: 'rgba(11, 16, 32, 0.85)',
        backdropFilter: 'blur(14px)',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
      }}
    >
      <Flex
        align="center"
        justify="space-between"
        style={{ maxWidth: 1180, margin: '0 auto', height: '100%' }}
      >
        <Flex align="center" gap={10}>
          <img src="/favicon.svg" alt="EdXposed" width={28} height={28} />
          <Typography.Text
            strong
            style={{
              color: '#f3f6ff',
              fontSize: 17,
              letterSpacing: 0.5,
            }}
          >
            EdXposed
            <Typography.Text
              style={{
                color: '#7a88b8',
                fontSize: 13,
                marginLeft: 10,
                fontWeight: 400,
              }}
            >
              系统化教学站
            </Typography.Text>
          </Typography.Text>
        </Flex>

        <Flex align="center" gap={6} style={{ flexWrap: 'wrap' }}>
          {NAV_LINKS.map((l) => (
            <Button
              key={l.href}
              type="text"
              href={l.href}
              style={{ color: '#c3cdf0', fontSize: 14 }}
            >
              {l.label}
            </Button>
          ))}
          <Button
            type="primary"
            ghost
            icon={<ReadOutlined />}
            href="/docs/"
            style={{ borderColor: 'rgba(91,140,255,0.6)' }}
          >
            阅读文档
          </Button>
          <Button
            type="text"
            href={GITHUB}
            target="_blank"
            icon={<GithubOutlined />}
            style={{ color: '#c3cdf0' }}
          />
        </Flex>
      </Flex>
    </Layout.Header>
  )
}
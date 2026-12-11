import { Col, Flex, Row } from 'antd'
import { GithubOutlined, ReadOutlined, CodeOutlined } from '@ant-design/icons'

const GITHUB = 'https://github.com/ElderDrivers/EdXposed'

type LinkItem = { label: string; href: string; external?: boolean }

const COLS: { title: string; links: LinkItem[] }[] = [
  {
    title: '学习',
    links: [
      { label: '文档首页', href: '/docs/' },
      { label: '它是什么', href: '/docs/intro/what-is-edxposed' },
      { label: '运行时流程', href: '/docs/how-it-works/runtime-flow' },
      { label: 'ART 原理', href: '/docs/knowledge/art-internals' },
    ],
  },
  {
    title: '项目',
    links: [
      { label: 'edxp-core(打包根)', href: '/docs/architecture/module-map' },
      { label: 'edxp-common', href: '/docs/architecture/edxp-common' },
      { label: 'xposed-bridge', href: '/docs/architecture/xposed-bridge' },
      { label: '构建与刷入', href: '/docs/architecture/build-packaging' },
    ],
  },
  {
    title: '链接',
    links: [
      { label: 'GitHub 仓库', href: GITHUB, external: true },
      { label: 'Riru(注入宿主)', href: 'https://github.com/RikkaApps/Riru', external: true },
      { label: 'Dobby(inline hook)', href: 'https://github.com/jmpews/Dobby', external: true },
    ],
  },
]

export default function Footer() {
  return (
    <footer
      style={{
        background: 'var(--bg-deep)',
        color: '#7a88b8',
        padding: '56px 0 32px',
        borderTop: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <div className="container">
        <Row gutter={[24, 32]}>
          <Col xs={24} md={8}>
            <Flex align="center" gap={10} style={{ marginBottom: 14 }}>
              <img src="/favicon.svg" alt="EdXposed" width={30} height={30} />
              <span style={{ color: '#f3f6ff', fontSize: 17, fontWeight: 700 }}>EdXposed</span>
            </Flex>
            <p style={{ fontSize: 13.5, lineHeight: 1.9, margin: '0 0 16px', color: '#5f6c9a' }}>
              一个兼容 Xposed API 的 ART Hook 框架教学站。
              <br />
              从是什么到原理,把 Android Hook 讲清楚。
            </p>
            <Flex gap={14} style={{ color: '#7a88b8', fontSize: 18 }}>
              <a href={GITHUB} target="_blank" rel="noreferrer" aria-label="GitHub" style={{ color: 'inherit' }}>
                <GithubOutlined />
              </a>
              <a href="/docs/" aria-label="文档" style={{ color: 'inherit' }}>
                <ReadOutlined />
              </a>
              <span style={{ color: 'inherit', cursor: 'default' }}>
                <CodeOutlined />
              </span>
            </Flex>
          </Col>

          {COLS.map((c) => (
            <Col xs={12} md={5} key={c.title}>
              <div style={{ color: '#c9d4f5', fontWeight: 600, fontSize: 14, marginBottom: 14 }}>{c.title}</div>
              <Flex vertical gap={8}>
                {c.links.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    target={l.external ? '_blank' : undefined}
                    rel={l.external ? 'noreferrer' : undefined}
                    style={{ color: '#5f6c9a', fontSize: 13, textDecoration: 'none' }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#8ab8ff')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = '#5f6c9a')}
                  >
                    {l.label}
                  </a>
                ))}
              </Flex>
            </Col>
          ))}
        </Row>

        <div
          style={{
            marginTop: 44,
            paddingTop: 22,
            borderTop: '1px solid rgba(255,255,255,0.06)',
            fontSize: 12.5,
            color: '#4a557d',
            textAlign: 'center',
          }}
        >
          EdXposedSkills © 2026 · 双站并存:React 定制首页 + VitePress 教学文档
        </div>
      </div>
    </footer>
  )
}
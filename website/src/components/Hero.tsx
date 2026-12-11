import { Button, Flex, Tag } from 'antd'
import {
  ReadOutlined,
  GithubOutlined,
  ThunderboltFilled,
  ArrowRightOutlined,
} from '@ant-design/icons'

const STATS = [
  { value: 'Android 8 ~ 11', label: '系统版本支持' },
  { value: '100%', label: 'Xposed API 兼容' },
  { value: '双引擎', label: 'YAHFA / SandHook' },
  { value: '0 改动', label: '既有模块直接运行' },
]

const GITHUB = 'https://github.com/ElderDrivers/EdXposed'

export default function Hero() {
  return (
    <section
      className="dark-section"
      style={{
        position: 'relative',
        overflow: 'hidden',
        padding: '96px 0 72px',
      }}
    >
      {/* 背景装饰光斑 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(560px 380px at 78% 18%, rgba(79,124,255,0.22), transparent 62%),' +
            'radial-gradient(480px 360px at 12% 82%, rgba(0,201,167,0.13), transparent 60%)',
          pointerEvents: 'none',
        }}
      />

      <div className="container" style={{ position: 'relative' }}>
        <Flex
          gap={48}
          align="center"
          justify="space-between"
          wrap
          style={{ marginBottom: 64 }}
        >
          {/* 左侧文案 */}
          <div style={{ flex: '1 1 460px', minWidth: 320 }}>
            <Tag
              icon={<ThunderboltFilled style={{ color: '#ffca85' }} />}
              style={{
                background: 'rgba(255,202,133,0.12)',
                border: '1px solid rgba(255,202,133,0.35)',
                color: '#ffca85',
                borderRadius: 999,
                padding: '4px 14px',
                marginBottom: 20,
              }}
            >
              基于 Riru 注入 · 兼容 Xposed API
            </Tag>

            <h1
              style={{
                fontSize: 52,
                lineHeight: 1.12,
                fontWeight: 800,
                margin: '0 0 18px',
                letterSpacing: 0.5,
                color: '#f6f9ff',
              }}
            >
              EdXposed
              <span style={{ color: 'var(--primary-2)', fontSize: 34, marginLeft: 14 }}>
                Android Hook 框架
              </span>
            </h1>

            <p
              style={{
                fontSize: 17,
                lineHeight: 1.9,
                color: '#b9c4ea',
                margin: '0 0 30px',
                maxWidth: 560,
              }}
            >
              一个由 Riru 注入 zygote 的 ART 运行时 Hook 框架,让开发者可以在
              <b style={{ color: '#e7eeff' }}>不修改任何应用</b>的前提下观察与改变系统与应用的运行行为。
              <br />
              本站从“它是什么”讲起,一路深入架构、原理与代码细节,是一套完整的系统化课程。
            </p>

            <Flex gap={14} wrap>
              <Button
                type="primary"
                size="large"
                icon={<ReadOutlined />}
                iconPosition="end"
                href="/docs/"
                style={{ height: 46, paddingInline: 28, fontSize: 15 }}
              >
                开始学习
              </Button>
              <Button
                size="large"
                ghost
                icon={<GithubOutlined />}
                href={GITHUB}
                target="_blank"
                style={{
                  height: 46,
                  paddingInline: 24,
                  fontSize: 15,
                  borderColor: 'rgba(255,255,255,0.35)',
                  color: '#dfe8ff',
                }}
              >
                GitHub
              </Button>
              <Button
                size="large"
                type="text"
                href="#architecture"
                icon={<ArrowRightOutlined />}
                style={{ color: '#8ab8ff', fontSize: 15 }}
              >
                先看架构
              </Button>
            </Flex>
          </div>

          {/* 右侧代码终端 */}
          <div
            className="glass-card"
            style={{
              flex: '1 1 440px',
              minWidth: 320,
              padding: '18px 0 0',
              overflow: 'hidden',
            }}
          >
            <Flex
              align="center"
              justify="space-between"
              style={{ padding: '0 18px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}
            >
              <Flex gap={8}>
                <span style={{ width: 11, height: 11, borderRadius: 99, background: '#ff5d6c' }} />
                <span style={{ width: 11, height: 11, borderRadius: 99, background: '#ffb74d' }} />
                <span style={{ width: 11, height: 11, borderRadius: 99, background: '#00c9a7' }} />
              </Flex>
              <span style={{ color: '#5f6c9a', fontFamily: 'var(--mono)', fontSize: 12 }}>
                module-example / HookSample.java
              </span>
            </Flex>
            <div className="code-block" style={{ padding: '18px 20px 26px' }}>
              <span className="code-dim">// Xposed 模块里的一段典型 Hook —— 无需改动任何应用</span>{'\n'}
              <span className="code-fn">XposedHelpers</span>.findAndHookMethod({'\n'}
              {'    '}<span className="code-str">"com.android.systemui.statusbar.policy.Clock"</span>,{'\n'}
              {'    '}lpparam.classLoader,{'\n'}
              {'    '}<span className="code-str">"updateClock"</span>,{'\n'}
              {'    '}new <span className="code-key">XC_MethodHook</span>() {'{'}{'\n'}
              {'        '}@Override{'\n'}
              {'        '}protected void afterHookedMethod({'\n'}
              {'                '}<span className="code-fn">MethodHookParam</span> param) throws Throwable {'{'}{'\n'}
              {'            '}<span className="code-key">// 观察 / 拦截 / 修改返回结果</span>{'\n'}
              {'            '}trace(param);{'\n'}
              {'        '}{'}'}{'\n'}
              {'    '}{'}'}{');'}
            </div>
          </div>
        </Flex>

        {/* 统计条 */}
        <Flex
          gap={24}
          justify="space-between"
          wrap
          className="glass-card"
          style={{ padding: '22px 30px' }}
        >
          {STATS.map((s, i) => (
            <Flex key={s.label} align="center" gap={16} style={{ padding: '4px 0' }}>
              <div
                style={{
                  width: 2,
                  height: 30,
                  background: 'rgba(107,146,255,0.55)',
                  borderRadius: 2,
                }}
              />
              <div>
                <div
                  style={{
                    color: '#f3f6ff',
                    fontSize: 21,
                    fontWeight: 700,
                    lineHeight: 1.2,
                  }}
                >
                  {s.value}
                </div>
                <div style={{ color: '#7a88b8', fontSize: 13, marginTop: 2 }}>{s.label}</div>
              </div>
              {i === STATS.length - 1 ? null : null}
            </Flex>
          ))}
        </Flex>
      </div>
    </section>
  )
}
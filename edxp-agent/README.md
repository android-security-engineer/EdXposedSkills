# edxp-agent —— 让 AI Agent 可编程驱动 EdXposed 运行时插桩

`edxp-agent` 是一个**标准 Xposed 模块**,它把 EdXposed 的核心能力——运行时 hook 任意 App 的任意 Java 方法、拦截参数/返回值/调用栈/异常——通过一条 JSON 协议暴露到设备外,交给主机上的 **MCP Server** 调度。于是 AI Agent(如 Claude)可以用自然语言驱动动态分析:

> "看看这个 App 是怎么做签名校验的" → AI 自主 `find_class` / `list_methods` / `hook_method`,观察真实调用,迭代推进。

非常适合**授权范围内**的安全研究 / 逆向 / CTF 场景。

```
AI Agent (Claude) ──MCP tools──▶ MCP Server (主机, Node/TS)
                                     │  adb forward tcp:<port> localabstract:<name>
                                     ▼
                          edxp-agent 模块 (设备内每个目标进程)
                                     │  XposedBridge.hookMethod(...)
                                     ▼
                          目标 App 进程 (运行时拦截 args/result/栈/异常)
```

> ⚠️ **仅限授权测试**:只在你拥有或获明确授权的设备/App 上使用。这是把 App 内部运行时状态外泄给 AI 的强力工具。

---

## 组成

| 部分 | 位置 | 说明 |
| --- | --- | --- |
| 设备侧模块 | `edxp-agent/`(本目录) | 普通 Xposed 模块 APK。每个被授予作用域的进程内起一个 abstract-socket 服务。 |
| 主机侧 MCP Server | `../mcp-server/` | Node/TS。经 adb 发现进程、转发端口、把设备命令包装成 MCP 工具。 |

设备侧**不进** `edxp-core` 的 `zipRelease`——它不是框架的一部分,而是一个独立安装、按 EdXposed 作用域启用的模块。

---

## 一、构建

### 设备侧模块(APK)

```bash
# 在仓库根目录
./gradlew :edxp-agent:assembleDebug
# 产物:edxp-agent/build/outputs/apk/debug/edxp-agent-debug.apk
```

debug 构建不混淆,便于阅读 logcat 与排查;这就是推荐分发的构建。

### 主机侧 MCP Server

```bash
cd mcp-server
npm install
npm run build      # 产出 dist/
```

---

## 二、在设备上启用

1. 安装模块 APK:
   ```bash
   adb install -r edxp-agent/build/outputs/apk/debug/edxp-agent-debug.apk
   ```
2. 打开 **EdXposed Manager** → 模块列表启用 `edxp-agent` → 在**作用域**里勾选要分析的目标 App。
3. **强制停止并重启目标 App**(让 EdXposed 在新进程里注入模块)。
4. 确认注入成功:
   ```bash
   adb logcat | grep edxp-agent
   # 期望:[edxp-agent] handleLoadPackage pkg=... proc=... pid=...
   #       [edxp-agent] listening @edxp-agent@<pkg>@<proc>@<pid>
   ```

---

## 三、把 MCP Server 接入 Claude Code

在项目的 `.mcp.json`(或 Claude Desktop 的 MCP 配置)加入:

```jsonc
{
  "mcpServers": {
    "edxp-agent": {
      "command": "node",
      "args": ["/绝对路径/EdXposedSkills/mcp-server/dist/index.js"],
      "env": {
        // 可选:多设备时指定序列号;自定义 adb 路径
        // "ANDROID_SERIAL": "emulator-5554",
        // "ADB_PATH": "/opt/platform-tools/adb"
      }
    }
  }
}
```

或先用官方 Inspector 手动验证工具是否可列出/可调用:

```bash
cd mcp-server && npm run inspect
```

### 暴露的 MCP 工具

| 工具 | 作用 |
| --- | --- |
| `list_processes` | 列出设备内所有已加载 edxp-agent 的进程 |
| `connect_process` | 按 package(可选 process)连接,返回 `session` 句柄 |
| `disconnect_process` | 关闭会话、撤销 adb 转发 |
| `describe_process` | 进程信息 + 当前策略 |
| `find_class` | 查类是否存在(父类/接口) |
| `list_methods` | 列方法/构造(名字、参数类型、返回类型、修饰符) |
| `hook_method` | 装 hook 开始捕获,返回 `hookId` |
| `unhook` | 卸载 hook |
| `list_hooks` | 列出已装 hook 及捕获计数 |
| `get_invocations` | **增量**拉取捕获到的调用记录 |

典型对话流:`list_processes` → `connect_process` → `list_methods` 定位签名 → `hook_method` → 操作 App 触发 → `get_invocations` 读回 args/result。

---

## 四、通信协议(参考)

主机 ↔ 设备:**abstract socket + 4 字节大端长度前缀 + UTF-8 JSON body**。严格请求/响应,`id` 关联;**pull-only**,设备不主动推,主机轮询 `get_invocations`。

```jsonc
// 请求
{ "id": "uuid", "cmd": "hook_method", "params": { ... } }
// 成功
{ "id": "uuid", "ok": true,  "result": { ... } }
// 失败
{ "id": "uuid", "ok": false, "error": { "code": "E_NO_METHOD", "message": "..." } }
```

Socket 命名:`edxp-agent@<packageName>@<processName>@<pid>`(abstract 命名空间)。主机侧靠读 `/proc/net/unix` grep 该前缀来发现进程,再对具体名做 `adb forward tcp:0 localabstract:<name>`。

`hook_method` 的 `capture` 控制记录哪些字段,默认:
```jsonc
{ "args": true, "result": true, "thisObject": false, "stackTrace": false }
```

`get_invocations` 返回 `{ nextSeq, dropped, invocations:[...] }`:
- 每条记录含 `seq / hookId / phase / tid / ts / args / result / thisObject / throwable / stack`;
- `dropped > 0` 表示环形缓冲已淘汰过旧记录(拉取过慢),数据有缺口;
- MCP Server 自动记住每个 hook 的 `sinceSeq`,重复调用只回增量。

---

## 五、安全边界

1. **adb / root 是唯一入口**:只有能 `adb forward`(USB 调试 + 主机已授权)或 root 的人才能触达 App-uid 的 abstract socket;模块**不开任何网络监听**。
2. **默认只读**:`Policy.mutateAllowed = false`。改返回值(`setResult`)与主动调用(`call_*`)会跑 App 代码、有副作用,本轮一律 `E_POLICY` 拒绝(Phase 4 引入 token 握手后才可放开)。
3. **命令白名单**:未知 `cmd` → `E_UNKNOWN_CMD`;无 eval、无任意文件操作、无动态 dex 加载。
4. **资源上限**:定长环形缓冲、序列化预算(深度/大小/循环)封顶、worker 数受限,兼作 DoS 防护;捕获逻辑运行在 App 线程上,任何异常都被吞掉,绝不影响目标 App。
5. **序列化最小暴露**:复杂对象只给 `{class, toString(截断), identityHash, 浅字段}`,不深挖对象图。

---

## 六、后续(Phase 4,未实现)

- `call_method` / `call_static_method`:主动调用目标对象方法;
- hook 的 `mutate`:`setResult` / `setThrowable` 改写运行时行为;
- `set_policy` + `/data/local/tmp/edxp-agent.token` 握手,防同设备恶意 App 探测 abstract 名;
- 弱引用句柄表 + 字段惰性快照,支持深入对象图。

这些都已在协议/策略里预留位置,当前默认关闭。

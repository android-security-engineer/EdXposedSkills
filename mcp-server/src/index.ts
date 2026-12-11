#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { listProcesses } from "./discovery.js";
import { AgentConnection } from "./connection.js";

/**
 * EdXposed 运行时插桩后端的 MCP Server。
 *
 * AI Agent 通过这些工具:发现设备内已启用 edxp-agent 的进程 → 连接 → 反射查类/方法 →
 * 装 hook → 拉取捕获的调用(args/result/栈/异常)。全程只读:改返回值/主动调用属于
 * Phase 4,设备侧默认 E_POLICY 拒绝。
 *
 * 会话:connect_process 建立一条 AgentConnection 并返回 session 句柄;后续工具都带
 * session。进程退出/断连时对应会话失效。
 */

const sessions = new Map<string, AgentConnection>();

function sessionKey(pkg: string, pid: number): string {
  return `${pkg}#${pid}`;
}

function getSession(session: string): AgentConnection {
  const conn = sessions.get(session);
  if (!conn) {
    throw new Error(`unknown session '${session}'. Call connect_process first (or it may have disconnected).`);
  }
  return conn;
}

function ok(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

function fail(e: unknown) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: `Error: ${(e as Error).message}` }],
  };
}

const server = new McpServer({ name: "edxp-agent-mcp", version: "0.1.0" });

server.tool(
  "list_processes",
  "列出设备内所有已加载 edxp-agent 的目标进程(读 /proc/net/unix)。返回可用于 connect_process 的 package/process/pid。",
  {},
  async () => {
    try {
      const procs = await listProcesses();
      return ok(procs);
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "connect_process",
  "连接一个目标进程,建立会话。用 package 匹配;同一 package 多进程时可用 process 精确指定。返回 session 句柄供后续工具使用。",
  {
    package: z.string().describe("目标 App 包名,如 com.example.app"),
    process: z.string().optional().describe("进程名(可选);同包多进程时用于消歧"),
  },
  async ({ package: pkg, process: proc }) => {
    try {
      const procs = await listProcesses();
      const matches = procs.filter(
        (p) => p.packageName === pkg && (proc === undefined || p.processName === proc)
      );
      if (matches.length === 0) {
        throw new Error(`no edxp-agent process for package '${pkg}'${proc ? ` process '${proc}'` : ""}. Run list_processes to see available.`);
      }
      if (matches.length > 1) {
        const names = matches.map((m) => `${m.processName}(pid=${m.pid})`).join(", ");
        throw new Error(`multiple processes match '${pkg}': ${names}. Pass 'process' to disambiguate.`);
      }
      const target = matches[0];
      const key = sessionKey(target.packageName, target.pid);
      const existing = sessions.get(key);
      if (existing) return ok({ session: key, reused: true, process: target });

      const conn = await AgentConnection.connect(target);
      sessions.set(key, conn);
      return ok({ session: key, reused: false, process: target });
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "disconnect_process",
  "关闭会话并撤销 adb 端口转发。",
  { session: z.string() },
  async ({ session }) => {
    try {
      const conn = sessions.get(session);
      if (!conn) return ok({ closed: false, reason: "no such session" });
      await conn.close();
      sessions.delete(session);
      return ok({ closed: true });
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "describe_process",
  "返回目标进程信息:package/process/pid/sdk/apiCode 与当前策略(policy.mutate)。",
  { session: z.string() },
  async ({ session }) => {
    try {
      return ok(await getSession(session).request("describe"));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "find_class",
  "在目标进程的 ClassLoader 里查一个类是否存在,返回父类/接口/是否接口。",
  { session: z.string(), className: z.string() },
  async ({ session, className }) => {
    try {
      return ok(await getSession(session).request("find_class", { className }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "list_methods",
  "列出某个类的方法与构造函数(名字、参数类型、返回类型、修饰符),用于确定 hook 目标与重载签名。",
  {
    session: z.string(),
    className: z.string(),
    declaredOnly: z.boolean().optional().describe("true 只列本类声明的成员;false(默认)含继承的 public 成员"),
  },
  async ({ session, className, declaredOnly }) => {
    try {
      return ok(await getSession(session).request("list_methods", { className, declaredOnly: declaredOnly ?? false }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "hook_method",
  "在目标方法上装 hook,开始捕获调用。methodName 省略或 '<init>' 表示构造函数;有重载时用 paramTypes 精确指定签名。capture 控制记录哪些字段。返回 hookId。",
  {
    session: z.string(),
    className: z.string(),
    methodName: z.string().optional().describe("方法名;省略或 '<init>' 表示构造函数"),
    paramTypes: z.array(z.string()).optional().describe("参数类型全限定名数组,用于消歧重载,如 ['java.lang.String','int']"),
    capture: z
      .object({
        args: z.boolean().optional(),
        result: z.boolean().optional(),
        thisObject: z.boolean().optional(),
        stackTrace: z.boolean().optional(),
      })
      .optional()
      .describe("捕获项;默认 {args:true, result:true, thisObject:false, stackTrace:false}"),
  },
  async ({ session, className, methodName, paramTypes, capture }) => {
    try {
      return ok(
        await getSession(session).request("hook_method", {
          className,
          ...(methodName !== undefined ? { methodName } : {}),
          ...(paramTypes !== undefined ? { paramTypes } : {}),
          ...(capture !== undefined ? { capture } : {}),
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "unhook",
  "卸载一个 hook。",
  { session: z.string(), hookId: z.string() },
  async ({ session, hookId }) => {
    try {
      return ok(await getSession(session).request("unhook", { hookId }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "list_hooks",
  "列出当前会话已装的所有 hook 及各自捕获计数。",
  { session: z.string() },
  async ({ session }) => {
    try {
      return ok(await getSession(session).request("list_hooks"));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "get_invocations",
  "拉取捕获到的调用记录(增量)。带 hookId 时只回该 hook 且自动推进游标,重复调用只拿新记录;dropped>0 表示环形缓冲有淘汰。",
  {
    session: z.string(),
    hookId: z.string().optional(),
    limit: z.number().int().min(1).max(1000).optional().describe("单次最多返回条数,默认 100"),
  },
  async ({ session, hookId, limit }) => {
    try {
      return ok(await getSession(session).getInvocations(hookId, limit ?? 100));
    } catch (e) {
      return fail(e);
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[edxp-agent-mcp] ready on stdio");
}

// 退出时清理所有会话的端口转发
async function shutdown() {
  for (const [, conn] of sessions) {
    try {
      await conn.close();
    } catch {
      /* ignore */
    }
  }
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch((e) => {
  console.error("[edxp-agent-mcp] fatal:", e);
  process.exit(1);
});

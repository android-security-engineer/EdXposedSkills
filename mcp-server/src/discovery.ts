import { adbCat } from "./adb.js";

/** 一个在设备内监听的 edxp-agent 进程。 */
export interface AgentProcess {
  /** 完整 abstract socket 名(不含内核前缀 '@'),用于 `localabstract:`。 */
  socketName: string;
  packageName: string;
  processName: string;
  pid: number;
}

/** abstract socket 名前缀,须与设备侧 {@code AgentServer.PREFIX} 一致。 */
export const PREFIX = "edxp-agent";

/**
 * 从 `/proc/net/unix` 文本里解析出所有 edxp-agent 进程。
 *
 * adb forward 不支持通配 abstract 名,所以发现只能靠读内核暴露的 socket 表:
 * 内核把 abstract socket 的 path 以 '@' 前缀展示,我们据此 grep 出
 * `@edxp-agent@<pkg>@<proc>@<pid>` 并解析。导出为纯函数以便单测。
 */
export function parseProcNetUnix(text: string): AgentProcess[] {
  const out: AgentProcess[] = [];
  const seen = new Set<string>();
  for (const line of text.split("\n")) {
    // path 是行内最后一列;abstract socket 带前缀 '@'
    const m = line.match(/@(edxp-agent@[^\s]+)\s*$/);
    if (!m) continue;
    const socketName = m[1]; // 去掉内核前缀 '@' 后的真实名
    if (seen.has(socketName)) continue;

    const parts = socketName.split("@");
    // 期望:[PREFIX, packageName, processName, pid]
    if (parts.length !== 4 || parts[0] !== PREFIX) continue;
    const pid = parseInt(parts[3], 10);
    if (!Number.isInteger(pid)) continue;

    seen.add(socketName);
    out.push({ socketName, packageName: parts[1], processName: parts[2], pid });
  }
  return out;
}

export async function listProcesses(): Promise<AgentProcess[]> {
  const text = await adbCat("/proc/net/unix");
  return parseProcNetUnix(text);
}

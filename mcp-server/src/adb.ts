import { execFile } from "node:child_process";

/**
 * 极薄的 adb 封装。所有对设备的操作都经由 adb;本 server 自身不开任何网络监听,
 * 触达设备内 abstract socket 的唯一途径就是 USB 调试 + 主机已授权的 adb。
 */

const ADB = process.env.ADB_PATH || "adb";

export interface AdbResult {
  stdout: string;
  stderr: string;
}

export function adb(args: string[], timeoutMs = 15000): Promise<AdbResult> {
  const full = process.env.ANDROID_SERIAL ? ["-s", process.env.ANDROID_SERIAL, ...args] : args;
  return new Promise((resolve, reject) => {
    execFile(ADB, full, { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(`adb ${full.join(" ")} failed: ${stderr || err.message}`));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

/** 读取设备文件内容(用于 /proc/net/unix 发现)。 */
export async function adbCat(path: string): Promise<string> {
  const { stdout } = await adb(["shell", "cat", path]);
  return stdout;
}

/**
 * 建立 `tcp:0 -> localabstract:<name>` 转发,返回 adb 分配的本地端口。
 * 用 tcp:0 让 adb 挑空闲端口,避免与其他会话/进程抢端口。
 */
export async function forwardAbstract(name: string): Promise<number> {
  const { stdout } = await adb(["forward", "tcp:0", `localabstract:${name}`]);
  const port = parseInt(stdout.trim(), 10);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`unexpected adb forward output: ${JSON.stringify(stdout)}`);
  }
  return port;
}

/** 撤销某本地端口的转发。best-effort,失败只警告。 */
export async function removeForward(port: number): Promise<void> {
  try {
    await adb(["forward", "--remove", `tcp:${port}`]);
  } catch (e) {
    console.error(`[edxp-agent-mcp] failed to remove forward tcp:${port}: ${(e as Error).message}`);
  }
}

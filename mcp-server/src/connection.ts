import net from "node:net";
import { randomUUID } from "node:crypto";
import { forwardAbstract, removeForward } from "./adb.js";
import type { AgentProcess } from "./discovery.js";

/**
 * 一条到设备内某个 edxp-agent 进程的连接:管理 adb forward 生命周期、Frame 分帧、
 * 以及请求/响应的 id 关联。协议是 pull-only 的严格请求/响应,故一个 Map<id> 即可关联。
 *
 * 另外在此维护每个 hookId 的增量游标(sinceSeq),让上层 get_invocations 默认只回增量。
 */
export class AgentConnection {
  private readonly socket: net.Socket;
  private readonly port: number;
  private inbound = Buffer.alloc(0);
  private readonly pending = new Map<string, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  private readonly hookCursors = new Map<string, number>();
  private closed = false;

  readonly process: AgentProcess;

  private constructor(socket: net.Socket, port: number, proc: AgentProcess) {
    this.socket = socket;
    this.port = port;
    this.process = proc;
    socket.on("data", (chunk) => this.onData(chunk));
    socket.on("close", () => this.onClose(new Error("connection closed")));
    socket.on("error", (e) => this.onClose(e));
  }

  static async connect(proc: AgentProcess): Promise<AgentConnection> {
    const port = await forwardAbstract(proc.socketName);
    try {
      const socket: net.Socket = await new Promise((resolve, reject) => {
        const s = net.connect({ host: "127.0.0.1", port }, () => resolve(s));
        s.once("error", reject);
      });
      return new AgentConnection(socket, port, proc);
    } catch (e) {
      await removeForward(port);
      throw e;
    }
  }

  /** 发一条命令,resolve 为 result 对象,或以携带错误码的 Error reject。 */
  request(cmd: string, params: Record<string, unknown> = {}, timeoutMs = 15000): Promise<any> {
    if (this.closed) return Promise.reject(new Error("connection is closed"));
    const id = randomUUID();
    const body = JSON.stringify({ id, cmd, params });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`request '${cmd}' timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.writeFrame(body).catch((e) => {
        const p = this.pending.get(id);
        if (p) {
          this.pending.delete(id);
          p.reject(e as Error);
        }
      });
    });
  }

  /** get_invocations 便捷封装:自动带上并推进该 hook 的增量游标。 */
  async getInvocations(hookId: string | undefined, limit = 100): Promise<any> {
    const since = hookId ? this.hookCursors.get(hookId) ?? 0 : 0;
    const result = await this.request("get_invocations", {
      ...(hookId ? { hookId } : {}),
      sinceSeq: since,
      limit,
    });
    if (hookId && typeof result?.nextSeq === "number") {
      this.hookCursors.set(hookId, result.nextSeq);
    }
    return result;
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    try {
      this.socket.destroy();
    } catch {
      /* ignore */
    }
    await removeForward(this.port);
    for (const [, p] of this.pending) p.reject(new Error("connection closed"));
    this.pending.clear();
  }

  // ── framing ──────────────────────────────────────────────────────────
  private writeFrame(json: string): Promise<void> {
    const body = Buffer.from(json, "utf8");
    const header = Buffer.alloc(4);
    header.writeUInt32BE(body.length, 0);
    return new Promise((resolve, reject) => {
      this.socket.write(Buffer.concat([header, body]), (e) => (e ? reject(e) : resolve()));
    });
  }

  private onData(chunk: Buffer): void {
    this.inbound = Buffer.concat([this.inbound, chunk]);
    // 循环解出所有完整帧
    for (;;) {
      if (this.inbound.length < 4) return;
      const len = this.inbound.readUInt32BE(0);
      if (this.inbound.length < 4 + len) return;
      const body = this.inbound.subarray(4, 4 + len);
      this.inbound = this.inbound.subarray(4 + len);
      this.dispatch(body.toString("utf8"));
    }
  }

  private dispatch(text: string): void {
    let msg: any;
    try {
      msg = JSON.parse(text);
    } catch {
      console.error(`[edxp-agent-mcp] dropping unparseable frame: ${text.slice(0, 200)}`);
      return;
    }
    const p = msg?.id ? this.pending.get(msg.id) : undefined;
    if (!p) return; // 无主响应(超时后到达等),丢弃
    this.pending.delete(msg.id);
    if (msg.ok) {
      p.resolve(msg.result);
    } else {
      const code = msg?.error?.code ?? "E_UNKNOWN";
      const message = msg?.error?.message ?? "unknown error";
      p.reject(new Error(`[${code}] ${message}`));
    }
  }

  private onClose(err: Error): void {
    if (this.closed) return;
    this.closed = true;
    for (const [, p] of this.pending) p.reject(err);
    this.pending.clear();
    removeForward(this.port).catch(() => undefined);
  }
}

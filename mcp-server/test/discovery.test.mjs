import { test } from "node:test";
import assert from "node:assert/strict";
import { parseProcNetUnix, PREFIX } from "../dist/discovery.js";

// 样例 /proc/net/unix:含表头、无关 socket、两个 edxp-agent 进程(其一进程名带冒号)、
// 一个重复行(应去重)、一个前缀相近但不匹配的干扰项。
const SAMPLE = `Num       RefCount Protocol Flags    Type St Inode Path
0000000000000000: 00000002 00000000 00010000 0001 01 12300 /dev/socket/logdw
0000000000000000: 00000002 00000000 00010000 0001 01 12345 @edxp-agent@com.foo.bar@com.foo.bar@1234
0000000000000000: 00000002 00000000 00010000 0001 01 12346 @edxp-agent@com.foo.bar@com.foo.bar@1234
0000000000000000: 00000002 00000000 00010000 0001 01 12400 @edxp-agent@com.baz.app@com.baz.app:remote@5678
0000000000000000: 00000002 00000000 00010000 0001 01 12500 @edxp-agent-notreally@x@y@9
0000000000000000: 00000003 00000000 00000000 0001 03 12600 @androidsomethingelse
`;

test("解析出唯一的 edxp-agent 进程并去重", () => {
  const procs = parseProcNetUnix(SAMPLE);
  assert.equal(procs.length, 2);
});

test("正确解析 package/process/pid", () => {
  const procs = parseProcNetUnix(SAMPLE);
  const foo = procs.find((p) => p.packageName === "com.foo.bar");
  assert.ok(foo);
  assert.equal(foo.processName, "com.foo.bar");
  assert.equal(foo.pid, 1234);
  assert.equal(foo.socketName, `${PREFIX}@com.foo.bar@com.foo.bar@1234`);
});

test("进程名含冒号(私有进程)也能解析", () => {
  const procs = parseProcNetUnix(SAMPLE);
  const baz = procs.find((p) => p.packageName === "com.baz.app");
  assert.ok(baz);
  assert.equal(baz.processName, "com.baz.app:remote");
  assert.equal(baz.pid, 5678);
});

test("前缀相近的干扰项不被误配", () => {
  const procs = parseProcNetUnix(SAMPLE);
  assert.ok(!procs.some((p) => p.packageName === "x"));
});

test("空输入返回空数组", () => {
  assert.deepEqual(parseProcNetUnix(""), []);
});

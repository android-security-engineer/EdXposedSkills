package com.elderdrivers.edxp.agent.hook;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * 定长环形缓冲,存放捕获到的 {@link Invocation}。
 *
 * <p>每条记录有单调递增的 {@code seq}(从 1 开始),客户端用 {@code sinceSeq} 增量拉取
 * (首次传 0)。容量满后新记录覆盖最旧的;{@code collect} 时若客户端请求的区间已被覆盖,
 * 通过 {@code dropped} 如实上报,避免"静默丢数据看起来像没有调用"。所有方法线程安全
 * (capture 在 App 命中方法的线程,拉取在 worker 线程)。
 */
public final class InvocationBuffer {

    private final Invocation[] ring;
    private final int capacity;
    private long nextSeq = 1;          // 下一个要分配的 seq
    private long minAvailableSeq = 1;  // 当前仍保留在环里的最小 seq

    public InvocationBuffer(int capacity) {
        this.capacity = capacity;
        this.ring = new Invocation[capacity];
    }

    public synchronized void add(Invocation inv) {
        long assigned = nextSeq;
        inv.seq = assigned;
        ring[(int) (assigned % capacity)] = inv;
        nextSeq++;
        minAvailableSeq = Math.max(1, assigned - capacity + 1);
    }

    /**
     * 拉取 {@code seq > sinceSeq} 的记录(可选按 hookId 过滤),最多 {@code limit} 条。
     *
     * @return {@code {nextSeq, dropped, invocations:[...]}}。返回的 {@code nextSeq} 供下次作为
     * {@code sinceSeq};{@code dropped} 是因容量淘汰而客户端错过的记录数。
     */
    public synchronized JSONObject collect(String hookIdFilter, long sinceSeq, int limit) {
        long dropped = 0;
        long from = sinceSeq + 1;
        if (from < minAvailableSeq) {
            dropped = minAvailableSeq - from;
            from = minAvailableSeq;
        }
        List<Invocation> picked = new ArrayList<>();
        for (long s = from; s < nextSeq && picked.size() < limit; s++) {
            Invocation inv = ring[(int) (s % capacity)];
            if (inv == null || inv.seq != s) {
                continue; // 已被覆盖(理论上 from>=minAvailableSeq 后不该发生)
            }
            if (hookIdFilter != null && !hookIdFilter.equals(inv.hookId)) {
                continue;
            }
            picked.add(inv);
        }

        // 游标:若被 limit 截断,推进到最后一条纳入记录的 seq;否则(扫到末尾)推进到 nextSeq-1,
        // 这样即使 hookId 过滤后本次为空,下次也不会重复扫描已看过的区间。
        long cursor;
        if (picked.size() >= limit && !picked.isEmpty()) {
            cursor = picked.get(picked.size() - 1).seq;
        } else {
            cursor = nextSeq - 1;
        }
        if (cursor < sinceSeq) {
            cursor = sinceSeq;
        }

        JSONObject out = new JSONObject();
        try {
            JSONArray arr = new JSONArray();
            for (Invocation inv : picked) {
                arr.put(inv.toJson());
            }
            out.put("nextSeq", cursor);
            out.put("dropped", dropped);
            out.put("invocations", arr);
        } catch (Throwable ignored) {
        }
        return out;
    }

    /** 某个 hook 当前仍在环里的捕获数(用于 list_hooks 概览,近似值)。 */
    public synchronized int countFor(String hookId) {
        int c = 0;
        for (Invocation inv : ring) {
            if (inv != null && hookId.equals(inv.hookId)) {
                c++;
            }
        }
        return c;
    }
}

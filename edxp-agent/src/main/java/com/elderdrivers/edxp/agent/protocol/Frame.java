package com.elderdrivers.edxp.agent.protocol;

import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * 线上分帧:4 字节大端长度前缀 + UTF-8 JSON body。
 *
 * <p>不用换行分隔,是因为捕获数据里的 {@code toString()} / 栈帧本身可能含换行。
 */
public final class Frame {

    /** 单帧最大 16 MiB,防御异常/恶意长度前缀。 */
    public static final int MAX_FRAME = 16 * 1024 * 1024;

    private Frame() {
    }

    /**
     * 读一帧。返回 {@code null} 表示对端已正常关闭连接(读到 EOF 于帧边界)。
     *
     * @throws IOException 长度前缀或 body 被截断,或长度越界。
     */
    public static String read(InputStream in) throws IOException {
        int b1 = in.read();
        if (b1 == -1) {
            return null; // 干净关闭
        }
        int b2 = in.read();
        int b3 = in.read();
        int b4 = in.read();
        if ((b2 | b3 | b4) < 0) {
            throw new EOFException("truncated length prefix");
        }
        int len = (b1 << 24) | (b2 << 16) | (b3 << 8) | b4;
        if (len < 0 || len > MAX_FRAME) {
            throw new IOException("frame too large or negative: " + len);
        }
        byte[] buf = new byte[len];
        int off = 0;
        while (off < len) {
            int r = in.read(buf, off, len - off);
            if (r == -1) {
                throw new EOFException("truncated body: got " + off + "/" + len);
            }
            off += r;
        }
        return new String(buf, StandardCharsets.UTF_8);
    }

    /** 写一帧。对 {@code out} 加锁,允许多线程安全写同一连接。 */
    public static void write(OutputStream out, String json) throws IOException {
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        int len = body.length;
        byte[] header = new byte[]{
                (byte) (len >>> 24),
                (byte) (len >>> 16),
                (byte) (len >>> 8),
                (byte) len,
        };
        synchronized (out) {
            out.write(header);
            out.write(body);
            out.flush();
        }
    }
}

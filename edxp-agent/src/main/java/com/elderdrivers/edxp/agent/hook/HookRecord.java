package com.elderdrivers.edxp.agent.hook;

import de.robv.android.xposed.XC_MethodHook;

/** 一个已安装 hook 的元数据。 */
public final class HookRecord {
    public final String hookId;
    public final XC_MethodHook.Unhook unhook;
    public final String target;
    public final long createdAt;

    public HookRecord(String hookId, XC_MethodHook.Unhook unhook, String target, long createdAt) {
        this.hookId = hookId;
        this.unhook = unhook;
        this.target = target;
        this.createdAt = createdAt;
    }
}

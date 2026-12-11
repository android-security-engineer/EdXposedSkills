package com.elderdrivers.edxp.agent.security;

/**
 * 安全策略门控。
 *
 * <p>默认<strong>只读</strong>:改返回值(setResult/setThrowable)与主动调用(call_*)
 * 会运行目标 App 代码、产生副作用,属于危险操作,默认拒绝。本轮(只读闭环)始终为
 * {@code false};放开需等 Phase 4 引入 token 握手后由 {@code set_policy} 控制。
 */
public final class Policy {

    private volatile boolean mutateAllowed = false;

    public boolean isMutateAllowed() {
        return mutateAllowed;
    }

    public void setMutateAllowed(boolean allowed) {
        this.mutateAllowed = allowed;
    }
}

# 入口类由框架反射加载,必须保留类名与无参构造。
-keep class com.elderdrivers.edxp.agent.AgentEntry { *; }

# 协议命令通过反射/名字分发,保留全部实现以免命令名被混淆。
-keep class com.elderdrivers.edxp.agent.** { *; }

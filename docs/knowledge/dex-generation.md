# 运行时字节码生成

> 这一章解释一个「听起来不可能」的机制:**hook 目标直到运行时才知道,代码哪来?答案是在运行时现场合成。**
>
> 参考目录:`dexmaker/`、`dalvikdx/`,引擎目录下 `.../dexmaker/`、`.../methodgen/`。

## 为什么非要运行时生成

`findAndHookMethod("任何类","任何方法",...)` 的第一个参数是字符串。编译期,框架根本不知道要 hook 谁 → **不可能提前写好 hooker 类**。

于是有了这套现场拼装:

```
模块: "我要 hook com.example.Target#foo()"
   ↓
DynamicBridge
   ↓
  用 dexmaker + dalvikdx 在内存里动态构造一个类:
   class <随机名>_Hooker {
       static void handleHookedMethod(...) {  // before / after 回调
           ...
       }
   }
   ↓
  把生成的类加载进内存,注册到引擎
```

## dexmaker 与 dalvikdx 分工

| 库 | 干什么 | 类比 |
| --- | --- | --- |
| `dalvikdx` | 低级 DEX 文件读写/字节码指令构造 | 汇编器 |
| `dexmaker` | 更友好的 API 在运行时造 Java 类并产出 dex | 高级编译器前端 |

它俩是谷歌 `dexmaker` 的 vendored 版本,被**打进 zip、随框架运行**。

## 生成一个 hooker 类的大致步骤

```java
// 伪代码(概念性)
DexMaker maker = new DexMaker();
// 定义类:packageName.类名 = hook 目标 + hash
TypeId<?> hooker = maker.declare(typeName, MODIFIER_PUBLIC, Object.class);
// 生成一个静态方法,签名和回调一致
MethodId<?> m = hooker.method(PUBLIC | STATIC, returnType, "handleHookedMethod", paramTypes);
maker.invoke(...);  // 在这个方法里写上:调回调.before / 调原方法 / 调回调.after
Class<?> generated = maker.generateAndLoad(classLoader, dexDir);
```

要点:

- 类名带 **hash**,避免每次 hook 生成同名类冲突;
- 生成后**立即加载**,交给引擎注册;
- 生成的代码里会包含对「原方法」的调用路径——这就是为什么 before 可以拦截、after 可以拿返回值。

## 变体之间的差异

| 变体 | 生成 hooker 的实现位置 |
| --- | --- |
| YAHFA | `edxp-yahfa/.../yahfa/dexmaker/DynamicBridge.java` |
| SandHook | `edxp-sandhook/.../methodgen/` |

> ⚠️ `DynamicBridge` 这个类名两个引擎目录下都有,实现不同。找代码时盯路径。

## 常见坑

- **dex 写盘失败 / 目录无权限**:生成的 dex 需要临时目录;framework 内通常已处理,若自定义运行环境要注意 `/data` 空间与权限。
- **类名冲突**:一定带唯一 hash,否则两个模块 hook 同一个类会撞。
- **签名不一致**:回调参数类型要和生成代码里声明一致,否则 NoSuchMethod。

## 一句话记忆

> **hook 目标是运行时字符串,所以 hooker 类也是运行时 dex 造出来的。**

---

**下一步**: [隐藏 API 的访问与规避](/knowledge/hidden-api)
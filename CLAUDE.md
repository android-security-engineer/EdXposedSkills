# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

EdXposed is a **Riru module** that provides an ART (Android Runtime) hooking framework compatible with the original Xposed API, for Android 8.0 ~ 11. It is injected into the `zygote` process by Riru (via Magisk) and packaged as a flashable Magisk zip. There is no "app" to run; the output is a `.zip` module installed on a rooted device.

## Build & flash

Build requires Android SDK + NDK `22.0.7026061` (pinned in `gradle.properties`) and the Dobby git submodule.

```bash
git submodule update --init --recursive          # required: edxp-core/.../external/Dobby
./gradlew zipRelease zipDebug                     # build both flashable zips
./gradlew :edxp-core:zipRelease                   # release zip only
```

Output zips land in `edxp-core/release/EdXposed-<version>-<variant>.zip`.

Deploy to a connected rooted device (tasks generated per build variant in `edxp-core/build.gradle`):

```bash
./gradlew :edxp-core:flashRelease                 # push + magisk --install-module via adb
./gradlew :edxp-core:flashAndRebootRelease        # flash then reboot
```

There is **no test suite, linter, or `run` target** — this is system-level injected code that only executes inside zygote on-device. Validation happens by flashing and reading logcat.

Version is set in the root `build.gradle` (`buildVersionName`/`buildVersionCode`); CI overrides these from AppVeyor/GitHub env vars. `apiCode` in `gradle.properties` is the Xposed API level reported to modules.

## Module layout & build graph

The Gradle project is a chain of interdependent modules (`settings.gradle`). The dependency flow that matters:

- **`edxp-core`** — the native Riru module (C/C++ under `src/main/cpp`, built with CMake). This is the packaging root: its `build.gradle` collects all the dex jars from the other modules + the `libriru_edxp.so` per-ABI into `template_override/` and zips it. Start here to understand the final artifact.
- **`edxp-common`** — the shared Java framework: entry points, process routing, hook orchestration. Variant-agnostic. Most framework logic lives here.
- **`xposed-bridge`** — the OG `de.robv.android.xposed.*` API surface that modules compile against (`XposedBridge`, `XposedHelpers`, `XC_MethodHook`, …). Compatibility layer, kept close to upstream rovo89/XposedBridge.
- **`edxp-yahfa`** / **`edxp-sandhook`** — the two interchangeable hooking-engine variants. Each produces its own dex bundled into the zip; the framework picks one at runtime.
- **`edxp-service`** — small dex (`ServiceProxy`, `PackageReceiver`) for manager/service interaction.
- **`dexmaker`** + **`dalvikdx`** — vendored bytecode/dex generators used to dynamically synthesize per-hook trampoline classes at runtime.
- **`hiddenapi-stubs`** — compile-only stubs for hidden Android framework APIs. Produces `framework-stub.jar`, prepended to the bootclasspath during `JavaCompile` (`-Xbootclasspath/p:`) so the code can reference non-SDK symbols. This is why nearly every module has an `afterEvaluate { tasks.withType(JavaCompile) { ... } }` block.
- **`sandhook-hooklib`** / **`sandhook-annotation`** — SandHook engine support libs.

`dexmaker`, `dalvikdx`, and the variant modules are declared as Android `application` projects but exist to emit dex via a `copyDex<Variant>` task that `edxp-core:prepareJars<Variant>` depends on.

## Runtime architecture

**Native → Java entry.** Riru calls into `edxp-core` native code (`cpp/main/src/main.cpp`, `edxp_context.cpp`), which hooks the zygote `nativeForkAndSpecialize` / `nativeForkSystemServer` calls. Native then bridges to the Java side.

**EdxpImpl selection (variant abstraction).** `core/Main.java` is the Java entry point. Its static initializer (`loadEdxpImpls`) tries to load `SandHookEdxpImpl`, else falls back to YAHFA. The chosen `EdxpImpl` (interface in `core/EdxpImpl.java`, constants `YAHFA=1` / `SANDHOOK=2`) exposes a `Proxy` (per-process fork callbacks) and a `Router`. **When adding functionality, prefer `edxp-common` and route variant-specific behavior through `EdxpImpl`/`Router` rather than branching on the variant.**

**Router = the hook lifecycle** (`proxy/Router.java`, base impl `proxy/BaseRouter.java`, variant impls `*/core/*Router.java`). It drives: `prepare` → `installBootstrapHooks` → `loadModulesSafely` → `startBootstrapHook` / `startSystemServerHook`. Bootstrap hooks are the framework's own hooks into Android internals (`LoadedApk`, `ActivityThread#handleBindApplication`, `SystemServer`) that let it inject module loading into every app and the system server.

**Hookers.** `_hooker/impl/*` are the framework's own hook logic (e.g. `HandleBindApp`, `StartBootstrapServices`, `SystemMain`); `_hooker/yahfa/*` and `sandhook/hooker/*` are the variant-specific wrappers that actually install them. `entry/*/{App,Sys}BootstrapHookInfo` / `SysInnerHookInfo` declare which classes/methods get hooked in each process.

**Module hooking path.** When a user Xposed module calls `XposedHelpers.findAndHookMethod`, it goes through `xposed-bridge` → `DynamicBridge` (per variant, `yahfa/dexmaker` or `sandhook/.../methodgen`) → a dynamically generated hooker class (via dexmaker/dalvikdx) → the native YAHFA/SandHook engine that rewrites the ART method.

**Config.** Native `config_manager.cpp` reads config from `/data/adb/edxp` and `/data/misc/$misc_path/...` (paths documented in the block comment at the top of that file). It determines module scope (black/whitelist), installer package, and per-app enablement — read that comment before touching config/permission logic. Java side: `config/ConfigManager.java`, `config/BaseEdxpConfig.java`.

## Conventions

- **`KeepAll` / `KeepMembers`** (`com.elderdrivers.riru.common`) mark classes/members that must survive ProGuard — release builds have `minifyEnabled true`. Anything reflected into by name, called from native, or exposed to modules must implement/be referenced by these, or be covered by a `proguard-rules.pro` keep. Getting this wrong produces runtime `NoSuchMethod`/`ClassNotFound` only in release.
- **Hidden-API references compile against `hiddenapi-stubs`, not the real SDK** — if a symbol is missing at compile time, add a stub there rather than changing `compileSdkVersion`.
- `template_override/` in `edxp-core` holds the Magisk module skeleton (`customize.sh`, `service.sh`, `post-fs-data.sh`, `module.prop.tpl`, sepolicy) copied verbatim into the zip; SHA-256 sidecar files (`.s`) are generated at package time.
- The two READMEs (`README.md` / `README_CN.md`) are user-facing install docs; build/version details live in the Wiki, not the repo.

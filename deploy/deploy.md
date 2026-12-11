# 双站部署指南

仓库里的 **website**(React 定制首页)与 **docs**(VitePress 教学文档)是两个独立子项目,共用 Vite 底座。本文讲清楚「本地联调」与「生产部署」两条路。

## 目录结构

```
website/          # React + TS + AntD 定制首页(vite build → dist/)
docs/             # VitePress 教学文档站(vitepress build → .vitepress/dist/)
deploy/nginx.conf # 生产 nginx 配置
```

## 本地联调

```bash
# 终端 1:启动 docs(端口 5174)
cd docs && npm run dev

# 终端 2:启动 website(端口 5173;被占可指定别的端口)
cd website && npm run dev
#   或:WEBSITE_DEV_PORT=5233 npm run dev
```

访问 `http://localhost:5173/`:

- 根路径 → 定制首页;
- `/docs/...` → 由 website 的 dev proxy 转发到 5174 的 VitePress(见 `website/vite.config.ts`)。

> 端口冲突说明:本机 5173/5174 被占用时,`WEBSITE_DEV_PORT` 环境变量可改 website 端口;`DOCS_DEV_PORT` 可改 proxy 目标(docs 侧端口在 `docs/package.json` 的 `dev` script 里)。

## 生产部署

### 1. 构建两个站

```bash
cd website && npm run build          # 产物 → website/dist/
cd docs && npm run build             # 产物 → docs/.vitepress/dist/
```

> docs 站顶部「产品首页」入口默认指本地 `http://localhost:5173/`。生产构建时用环境变量改成你的域名:
>
> ```bash
> WEBSITE_HOME=https://your.domain/ npm run build   # 在 docs 目录执行
> ```

### 2. 放置产物与配置

把 `deploy/nginx.conf` 拷到 nginx 站点目录,并把两处 `root` 路径改成你的部署路径:

```nginx
location /     { root /srv/edxposed/website/dist; ... }
location /docs/ { root /srv/edxposed/docs/.vitepress/dist; ... }
```

### 3. 生效

```bash
nginx -t && nginx -s reload
```

## 部署形态原理

- website 构建时 `base: '/'`,产物直接放根路径;
- docs 构建时 `base: '/docs/'`,产物内部资源引用全部带 `/docs/` 前缀,因此 nginx 用 **root 方式**挂到 `/docs/` 下(`try_files` 补 `.html` 后缀以支持 cleanUrls 链接);
- 两者互不干扰,一份 nginx 覆盖双站。

## 验证

```bash
curl -s https://your.domain/ | grep '<title>'        # EdXposed · Android Hook...
curl -s https://your.domain/docs/intro/what-is-edxposed -o /dev/null -w '%{http_code}\n'   # 200
```

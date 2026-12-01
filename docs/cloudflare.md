# Worker部署详解：Cloudflare Workers

作者：芜湖

这份示例运行在 **Cloudflare Workers 托管的边缘运行时**，入口是 [`cloudflare/src/index.js`](../cloudflare/src/index.js) 中默认导出的 `fetch(request)`。Node.js 只用于本地测试和运行 Wrangler；线上无需启动 Node 服务、Docker 容器或面板，也不用配置监听端口、数据库或管理凭据。示例只返回写在源码里的 JSON，不接收或执行上传的脚本。

## 1. 安装与本地运行

准备 Node.js **22.12.0 或以上**及 npm。从仓库根目录运行：

```sh
cd cloudflare
npm ci --include=dev
npm test
npm run dev
```

Wrangler 默认走本地运行模式；此项目将监听地址限定在 `127.0.0.1:8787`。保持终端运行，在另一个终端执行：

```sh
curl -i http://127.0.0.1:8787/healthz
curl -i http://127.0.0.1:8787/s/demo/
curl -I http://127.0.0.1:8787/s/demo/
curl -i -X POST http://127.0.0.1:8787/s/demo/
```

| 请求 | 预期结果 |
| --- | --- |
| `GET /healthz` | `200`，`{"ok":true}`。仅检查 Worker 能否响应，不代表外部依赖健康。 |
| `GET /s/demo/` | `200`，`{"name":"demo","message":"你好，Cloudflare Workers！"}`。保留末尾 `/`。 |
| `HEAD` 请求上述路径 | `200`，无响应体。 |
| 其他方法请求上述路径 | `405`，`Allow: GET, HEAD`。 |
| 其他路径（例如 `/s/demo`） | `404`，不重定向。 |

`npm test` 在 Node 中调用模块的 Fetch 处理函数，不启动服务器。要用 Wrangler 检查配置和打包而不发布，请另行运行：

```sh
npm run check:bundle
```

此命令使用 `wrangler deploy --dry-run`，打包产物留在已忽略的 `.wrangler/dry-run/` 目录，不上传 Worker。

## 2. 自行发布到 Cloudflare（可选）

这一步会修改你的 Cloudflare 账户。仅做本地验证时请跳过。发布前先检查 [`wrangler.jsonc`](../cloudflare/wrangler.jsonc)：`name` 是 Worker 名称，建议改成账户里未使用的名称，避免意外更新现有 Worker；`compatibility_date` 固定运行时兼容行为，不必为了每次发布而改动。

在 `cloudflare/` 目录中用浏览器授权登录，核对账户后再发布：

```sh
npm exec -- wrangler login
npm exec -- wrangler whoami
npm run deploy
```

首次使用 `workers.dev` 时，可能需要在 Cloudflare 控制台注册账户子域名。复制 Wrangler 发布输出中的实际 HTTPS 地址，在其后分别加上 `/healthz` 和 `/s/demo/` 验证。两条路径默认公开访问，不提供管理功能。

如果要绑定自己的域名，在已接入该账户的 Cloudflare 域名下，选择一个专用子域名，通过 **Workers & Pages → Worker → Settings → Domains & Routes → Add → Custom Domain** 添加。Custom Domain 会将该主机名的**所有路径**交给 Worker；不要直接绑定仍在承载其他应用的主机名。Cloudflare 会管理 DNS 和证书。配置源码启用了 `workers_dev`；若只保留自定义域名，请将其改为 `false` 后重新发布，并核对控制台中的路由。

## 3. 平台限制

下表于 **2026-11-30** 核对 [Cloudflare Workers 官方限制](https://developers.cloudflare.com/workers/platform/limits/)。配额可能变动，以官方页面和账户计划为准。

| 项目 | Workers Free | Workers Paid |
| --- | --- | --- |
| 请求量 | 每账户每天 100,000 次，UTC 午夜重置 | 无每日请求数上限；不等于免费 |
| 单次 HTTP 请求 CPU 时间 | 10 ms | 默认 30 秒，可配置到 5 分钟 |
| 内存 | 每个 isolate 128 MB | 每个 isolate 128 MB |
| 子请求 | 每次调用 50 次；内部服务另列 1,000 次限制 | 每次调用默认 10,000 次，可配置 |
| Worker 包大小（未压缩） | 64 MiB | 64 MiB |
| Worker 启动时间 | 1 秒 | 1 秒 |

CPU 时间不是请求总耗时：等待网络 I/O 不计入 CPU 时间。自定义域名上的入站请求体上限由**域名**的 Cloudflare 计划决定，而非 Workers 套餐：Free / Pro 为 100 MB，Business 为 200 MB，Enterprise 可自助调至 5 GB。本例不读取请求体，也不发起子请求。

## 4. 常见问题

- **`/s/demo` 返回 404**：请用 `/s/demo/`。示例采用精确路径匹配。
- **本地端口占用**：先停止占用 8787 的服务，或运行 `npm exec -- wrangler dev --ip 127.0.0.1 --port 8788`，同时修改验证 URL 的端口。
- **本地成功、线上 404**：检查使用的是 Wrangler 输出的地址、当前账户中的 Worker，以及域名是否绑定到了该 Worker。`npm run dev` 和 `npm run check:bundle` 均不会更新线上版本。

参考：[Wrangler 命令](https://developers.cloudflare.com/workers/wrangler/commands/workers/) · [Wrangler 配置](https://developers.cloudflare.com/workers/wrangler/configuration/) · [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

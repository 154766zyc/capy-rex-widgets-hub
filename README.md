# Worker部署详解

**作者：芜湖**

一份面向 NAS、自托管和 Cloudflare 的 Worker 部署项目。两条路线都提供可运行示例，但不是同一个运行环境。

| 方案 | 路径 | 适合谁 |
| --- | --- | --- |
| Docker / NAS | [`docker/`](docker/) | 在浏览器管理多个可信 Worker 脚本，保留 `/s/<id>/` 路由，解除旧版固定的 1 MiB 限制 |
| Cloudflare Workers | [`cloudflare/`](cloudflare/) | 用 Wrangler 将原生 Worker 源码部署到边缘；无需 NAS，不提供 Docker 上传管理台 |

- **从现有 NAS 迁移**：读 [Docker 详细部署说明](docs/docker.md)，包含首次启动、内网/反代、数据迁移、排错和回退。
- **部署 Cloudflare 示例**：读 [Cloudflare 详细部署说明](docs/cloudflare.md)，再按原生 API 逐个移植自己的 Worker。
- **测试与提交前检查**：[发布检查表](docs/release.md)。

Docker 版默认按 UTF-8 字节限制为 64 MiB/脚本和 128 MiB/管理请求，均可调整，`0` 表示仅关闭对应应用层检查，不表示无限内存。Cloudflare 的平台上限独立生效，不能从 Docker 的设置继承。组件脚本（例如只定义播放器 `WidgetMetadata` 的 JS）不等同于 HTTP Worker：可以作为静态文件分发，但不能直接当成 `fetch` 处理程序部署。

## 来源与授权

Docker 管理界面和基础运行时来自 [hgc1029/worker-host](https://hub.docker.com/r/hgc1029/worker-host)。本仓库只放芜湖编写的适配器、配置、示例和文档，构建时从原发布方拉取固定版本镜像，不包含上游源码快照或镜像文件。未能确认上游公开源码许可证；不要把本项目署名当成上游再分发授权。发布到镜像仓库前，另行核对上游许可或取得授权。参见 [NOTICE.md](NOTICE.md)。

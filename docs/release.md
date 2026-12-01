# 发布检查表

作者：芜湖

1. 从项目根目录审阅 `.gitignore`，用 `git status --short --untracked-files=all` 确认不会提交 `.env`、`data/`、口令、私有 Worker、验证产物或 NAS 日志。不要附带旧 Compose 快照。保留 `docker/.env.example` 和 Cloudflare 的锁文件。
2. 复跑 Docker 的 `docker compose config --quiet`、`docker compose build`、隔离测试实例的健康检查与大文件验收。不要占用生产端口或修改生产卷。Cloudflare 验证命令见专门的部署说明。
3. 创建空 GitHub 仓库后，再在本地初始化 Git、审阅变更、提交并推送。仓库描述建议：「Docker/NAS 自托管与 Cloudflare Workers 原生部署指南，附可运行示例」。无需提交镜像二进制。
4. Docker 运行时来自第三方。不要附带第三方镜像导出包、源码快照或宣称重新授权。上游许可不明时不要上传衍生镜像。

## 本包验收记录

- Docker：Linux amd64；固定上游镜像构建成功。桥接和 Linux host 均使用空目录隔离启动并达到 `healthy`。桥接实例验证无口令请求被拒绝（401）、8 MiB 校验与新建、32 MiB 更新并执行，落盘内容一致，随后清除测试实例。
- Cloudflare：5 项 Node Fetch 路由测试通过，Wrangler 4.169.1 dry-run 打包通过（约 1.09 KiB，未压缩）；请查看 Cloudflare 部署说明的本地测试方法。本包不包含已发布的 Cloudflare 服务，不绑定任何域名。

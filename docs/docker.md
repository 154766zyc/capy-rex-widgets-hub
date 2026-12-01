# Docker / NAS 详细部署

作者：芜湖

## 1. 准备

需 Docker Engine 和 Docker Compose v2；host 覆盖文件使用 `!reset`，以 Compose 2.24.4 或更新版为准。发布包在 Linux amd64 NAS 验证；其他架构先执行 `docker buildx imagetools inspect` 核对 Dockerfile 中固定的上游镜像摘要支持你的平台。准备空闲端口和本机可写的数据目录。不要用运行中的旧实例数据目录作为新容器的卷。

```sh
cd docker
cp .env.example .env
id -u
id -g
mkdir -m 700 -p data
```

编辑 `.env`：`WORKER_UID`、`WORKER_GID` 设置为拥有 `data` 目录的用户数字 UID/GID。默认把宿主的 `127.0.0.1:18602` 映射到容器 `8080`；如端口被占用，先改 `WORKER_PORT`。

## 2. 构建、启动及首次上传

```sh
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
curl -fsS http://127.0.0.1:18602/healthz
```

空仓首次健康检查显示 `services: 0`。在 NAS 本机管理环境打开 `./data/admin-token.txt`，把首次启动随机生成的管理口令填入管理台。文件仅供管理员查看，不要把内容放到终端日志、URL、聊天、Git 或 `.env.example`。如从另一台机器管理，可用受控的 SSH 本地转发/私网访问，或者使用受访问控制的 HTTPS。不要经过明文公共网络提交口令。

打开管理页 `/`，新建名称如“示例”，ID 填 `demo`，选择 `demo.mjs` 并校验、保存。访问 `/s/demo/` 应返回带项目名和作者的 JSON。上传仅限自己信任的代码：运行台**不是隔离沙箱**，脚本及校验中的模块初始化都与服务进程同权，可能读取挂载数据并访问网络。不要为陌生人或多租户开放上传。

## 3. Linux NAS host 模式与反代

反代和 Docker 都在同一 NAS 时，首选默认回环发布。只有确实需要 NAS 局域网地址时，才在 `.env` 的 `WORKER_PUBLISH_IP` 写实际 LAN IPv4（例如 `192.168.1.10`），并启动 host 覆盖：

```sh
docker compose -f compose.yaml -f compose.host.yaml config --quiet
docker compose -f compose.yaml -f compose.host.yaml up --build -d --wait
curl -fsS http://192.168.1.10:18602/healthz
```

以后 host 模式的 `up`、`logs` 等命令使用同一对 `-f` 文件。不要再叠加 `ports` 映射。反代的上游为 `http://<NAS地址>:18602`，客户端可使用 HTTPS；不要给 HTTP 上游填 `https://`。容器内部健康检查跟随监听 IP 和端口。Docker Desktop 的 host 行为与 Linux NAS 不同，优先使用默认桥接版。

对公网仅转发 `/s/`（按需开放 `/healthz`），在反代上阻止公网访问 `/` 和 `/api/`，管理只走受控网络。以 Nginx 为例，以下只展示业务路由，放入你的 TLS 虚拟主机；上游地址按实际部署修改。不使用 URI 重写，保留 `/s/<id>/`：

```nginx
location ^~ /s/ {
    proxy_pass http://127.0.0.1:18602;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
}
location / { return 404; }
```

## 4. 上传大小与排查

- `WORKER_CODE_MAX_BYTES` 默认 67,108,864（64 MiB）。创建、更新、校验按脚本 UTF-8 字节数检查。
- `WORKER_ADMIN_BODY_MAX_BYTES` 默认 134,217,728（128 MiB）。请求还含 JSON 包装、转义、名称等，应预留余量。两项设 `0` 只关闭对应检查。管理请求会缓存在内存；单个超大请求仍可能耗尽 1 GiB 容器内存。较大的数据目录应拆成静态资源或 KV，不要无限堆进脚本。
- Worker **业务请求体**继承上游的 20 MiB 上限，不由管理上传参数控制。端口、浏览器、反代/CDN 各自可能有约束；公网出现 413 时先和内网路径比较，再查看反代设置，不建议开放不设上限的公网管理端。
- `502`：检查 `docker compose ps`、容器健康、IP、端口及 HTTP/HTTPS。默认桥接只监听宿主回环地址；host 模式探测实际地址。`docker compose logs --tail 50 worker` 仅在受控终端查看，不共享敏感信息。`unless-stopped` 不会重建已被移除的容器。
- `401`：使用本实例的口令，而非旧容器口令。需轮换时，在本机私下用编辑器替换 `data/admin-token.txt`，保持权限 `600`，只重启本项目服务。

## 5. 迁移和回退

1. 先备份旧服务。暂停旧实例的管理编辑及对 KV/DO 等持久化数据的写入，按应用目录复制数据库、脚本和 KV/DO 等状态子目录。不要复制旧的 `admin-token.txt` 或旧 Compose 口令；可先空启动生成新口令再停止新实例，把数据复制进去，保留新口令。不要让两实例写同一目录。
2. 复制后确认新实例运行 UID/GID 对目标目录和文件有权限（数据目录建议 `700`，口令文件 `600`）。确认数据库里每个 ID 有对应 `scripts/<id>.mjs`，对原脚本比较 SHA-256；核对自定义环境配置，但不要泄露值。运行副本可能由运行时重新生成。
3. 新实例启动后检查 `/healthz`、各 `/s/<id>/` 的实际路由和关键业务，再修改反代或客户端。客户端要保持 `/s/<id>/` 前缀，不能只填域名。
4. 旧容器、数据和路由配置留到验收完成。回退时把反代切回旧端口；不要用新容器的 `down -v` 清理旧数据。若新实例发生写入，回退前按应用语义处理新旧状态差异。

> 这是可公开的部署 runbook：主机地址、SSH 用户名/key、真实暗号和生产路径都已替换为占位符。
> 本机实际值保存在 `deploy/PRIVATE.md`（已 gitignore，不要提交）。

# 生产部署手册

目标服务器：`<SERVER_HOST>`（CentOS Stream 9，Docker，宿主机 Caddy）
域名：`guesscardgame.evergrow.club`

这套部署遵守两个原则：

1. **不动现有服务**：使用独立目录 `<DEPLOY_DIR>`、独立容器名 `guesscardgame`、独立端口 `127.0.0.1:18081`。
2. **不覆盖 Caddyfile**：只在现有 `/etc/caddy/Caddyfile` 末尾追加一个独立 site block，校验后 reload；现有站点保持原样。

## 架构

```
Internet :443
    │
Caddy (宿主机 systemd, :80/:443, 自动 HTTPS)
    │  reverse_proxy 127.0.0.1:18081
    ▼
Docker container: guesscardgame
    │  Node :8787 + Fastify
    └── /app/apps/web/dist  (React 静态资源)
```

- 容器只绑定 `127.0.0.1:18081`，不对公网暴露应用端口。
- 无数据库；家庭战绩保存在用户浏览器 localStorage。
- Caddy 自动申请/续期 Let's Encrypt 证书。

## 当前线上状态

- 线上地址：<https://guesscardgame.evergrow.club>
- 容器：`guesscardgame`，healthy
- 端口：`127.0.0.1:18081 -> 8787`
- 证书：Let's Encrypt，自动续期
- Caddy 备份：`/etc/caddy/Caddyfile.bak.<timestamp>`
- 家庭暗号门禁：已启用，服务端校验，cookie 有效期 30 天；`GAME_PASSCODE` 从 `.env` 读取，无代码默认值
- 全局历史词库：已启用，持久化在 `<DEPLOY_DIR>/data/seen-words.json`（容器内 `/app/data/seen-words.json`）
- AI 出题：不再有公开 AI 接口；开局和续题统一走 `POST /api/game/deal`
- 备份历史词库：`cp <DEPLOY_DIR>/data/seen-words.json <DEPLOY_DIR>/data/seen-words.backup-$(date +%Y%m%d%H%M).json`

## 服务器目录

```text
<DEPLOY_DIR>/
├── .env                    # 生产环境变量，权限 600，不进 Git
├── compose.prod.yaml
├── Dockerfile
├── apps/
├── packages/
└── ...                     # 源码构建上下文
```

## 首次部署

### 1. 上传源码

在本地项目根目录（macOS 建议带上 `COPYFILE_DISABLE=1`，避免上传 `._*` 扩展属性文件）：

```bash
# 注意：不要打包根目录 ./data，它是生产全站历史词库，不能被本地测试数据覆盖。
COPYFILE_DISABLE=1 tar --no-xattrs -czf /tmp/guesscardgame-release.tar.gz \
  --exclude=node_modules --exclude=.git --exclude=dist \
  --exclude=docs/screenshots --exclude=.gstack \
  --exclude=apps/server/.env --exclude=deploy/PRIVATE.md \
  Dockerfile .dockerignore .gitignore compose.prod.yaml package.json pnpm-lock.yaml \
  pnpm-workspace.yaml tsconfig.base.json README.md apps packages deploy docs

ssh -i ~/.ssh/<SSH_KEY> <SSH_USER>@<SERVER_HOST> \
  'mkdir -p <DEPLOY_DIR> <DEPLOY_DIR>/data && chown 1000:1000 <DEPLOY_DIR>/data && chmod 700 <DEPLOY_DIR>/data'

cat /tmp/guesscardgame-release.tar.gz | \
  ssh -i ~/.ssh/<SSH_KEY> <SSH_USER>@<SERVER_HOST> \
  'tar --no-same-owner -xzf - -C <DEPLOY_DIR>'
```

> 显式列出顶层路径，避免 `--exclude=data` 误伤 `apps/server/src/data` 下的题库源文件。

Dockerfile 会在构建阶段对产物执行 `chmod -R a+rX`，避免 macOS 上较严格的源文件权限导致容器内非 root 用户读取失败。

### 2. 创建生产环境变量

```bash
ssh <SSH_USER>@<SERVER_HOST>
cd <DEPLOY_DIR>
cp deploy/env.example .env
chmod 600 .env
# 填入 DEEPSEEK_API_KEY
# 填入 GAME_PASSCODE=<FAMILY_PASSCODE>
# 生成并填入 SESSION_SECRET：openssl rand -hex 32
```

### 3. 构建并启动容器

```bash
cd <DEPLOY_DIR>
docker compose -f compose.prod.yaml build
docker compose -f compose.prod.yaml up -d
docker compose -f compose.prod.yaml ps
curl -fsS http://127.0.0.1:18081/api/health
```

确认容器 health 为 healthy，且健康检查返回 `aiConfigured` 等 JSON。

### 4. 配置 / 更新 DeepSeek Key 与家庭暗号

```bash
cd <DEPLOY_DIR>
chmod 600 .env
vi .env
# DEEPSEEK_API_KEY=sk-...
# GAME_PASSCODE=<FAMILY_PASSCODE>
# SESSION_SECRET=<openssl rand -hex 32 的固定值>
# 数据目录：<DEPLOY_DIR>/data，权限 1000:1000 700
docker compose -f compose.prod.yaml up -d --force-recreate web
curl -fsS http://127.0.0.1:18081/api/health
```

`restart` 不会重新读取修改后的 `env_file`，所以要使用 `--force-recreate`。

### 5. 接入 Caddy（关键步骤）

先备份并检查文件：

```bash
TS=$(date +%Y%m%d-%H%M%S)
cp -a /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak.<timestamp>
grep -q 'guesscardgame.evergrow.club' /etc/caddy/Caddyfile && echo 'ALREADY EXISTS' || true
```

如果站点尚未存在，追加 site block：

```bash
cat <DEPLOY_DIR>/deploy/Caddyfile.guesscardgame >> /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
systemctl reload caddy
```

如果 `validate` 或 reload 失败，立即恢复：

```bash
cp -a /etc/caddy/Caddyfile.bak.<timestamp> /etc/caddy/Caddyfile
systemctl reload caddy
```

### 6. 验证 HTTPS

```bash
curl -I https://guesscardgame.evergrow.club
curl -fsS https://guesscardgame.evergrow.club/api/health
```

首次访问时 Caddy 需要几秒到几十秒签发证书。若失败，检查：

```bash
dig +short guesscardgame.evergrow.club
journalctl -u caddy --since "5 minutes ago" --no-pager | tail -80
docker logs --tail 80 guesscardgame
```

DNS 必须指向 `<SERVER_HOST>`，80/443 必须可达。

## 日常更新

在本地重新打包并上传（排除 `.env`、`node_modules`、`dist`），然后在服务器：

```bash
cd <DEPLOY_DIR>
docker compose -f compose.prod.yaml build
docker compose -f compose.prod.yaml up -d
curl -fsS http://127.0.0.1:18081/api/health
```

Caddy 无需改动。

## 常用运维

```bash
cd <DEPLOY_DIR>

docker compose -f compose.prod.yaml ps
docker compose -f compose.prod.yaml logs -f --tail=100 web
docker stats --no-stream guesscardgame

# 健康检查
curl -fsS http://127.0.0.1:18081/api/health

# 重启（不影响其它容器）
docker compose -f compose.prod.yaml restart web
```

## 回滚

```bash
cd <DEPLOY_DIR>
docker compose -f compose.prod.yaml down

# 如果只是应用回滚，重新构建上一个源码版本即可。
# 如果 Caddy 配置需要回滚：
cp -a /etc/caddy/Caddyfile.bak.<timestamp> /etc/caddy/Caddyfile
systemctl reload caddy
```

## 安全边界

### 检查 Compose 配置时不要打印密钥

`docker compose config` 会把 `.env` / `env_file` 解析后的值直接打印出来，默认没有脱敏。生产上只做校验时用：

```bash
docker compose -f compose.prod.yaml config --quiet
```

如果确实要查看结构而不带出 env_file 的值，可以组合使用：

```bash
docker compose -f compose.prod.yaml config --no-interpolate --no-env-resolution
```

注意：
- `--no-env-resolution` 单独使用仍会把用于插值的 `.env` 值打印出来，不够安全。
- 组合参数仍会显示 `env_file` 的路径和未解析的 `${VAR}`；如果密钥是直接写在 compose `environment:` 里的，仍然会显示。
- 不要把 `config` 的完整输出贴到聊天、工单或公开日志中。

- 不修改现有容器、网络、数据库、Caddy 其它 site block。
- 应用容器以非 root 用户运行，`read_only` 根文件系统，`cap_drop: ALL`，内存限制 384MB。
- 宿主机端口只绑定 loopback，公网只经 Caddy。
- `.env` 权限 600，不进入 git 或镜像。
- AI Key 只存在服务器 `.env`，不会下发到浏览器。

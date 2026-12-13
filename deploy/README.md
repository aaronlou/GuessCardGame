# 生产部署手册

目标服务器：`115.190.251.173`（CentOS Stream 9，Docker，宿主机 Caddy）
域名：`guesscardgame.evergrow.club`

这套部署遵守两个原则：

1. **不动现有服务**：使用独立目录 `/opt/guesscardgame`、独立容器名 `guesscardgame`、独立端口 `127.0.0.1:18081`。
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
- Caddy 备份：`/etc/caddy/Caddyfile.bak.guesscardgame-20261212-082329`

## 服务器目录

```text
/opt/guesscardgame/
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
COPYFILE_DISABLE=1 tar --no-xattrs -czf /tmp/guesscardgame-release.tar.gz \
  --exclude=node_modules --exclude=.git --exclude=dist \
  --exclude=.env --exclude=docs/screenshots --exclude=.gstack .

ssh -i ~/.ssh/ecn_deploy_ed25519 root@115.190.251.173 \
  'mkdir -p /opt/guesscardgame'

cat /tmp/guesscardgame-release.tar.gz | \
  ssh -i ~/.ssh/ecn_deploy_ed25519 root@115.190.251.173 \
  'tar --no-same-owner -xzf - -C /opt/guesscardgame'
```

Dockerfile 会在构建阶段对产物执行 `chmod -R a+rX`，避免 macOS 上较严格的源文件权限导致容器内非 root 用户读取失败。

### 2. 创建生产环境变量

```bash
ssh root@115.190.251.173
cd /opt/guesscardgame
cp deploy/env.example .env
chmod 600 .env
# 填入 DEEPSEEK_API_KEY 后保存
```

### 3. 构建并启动容器

```bash
cd /opt/guesscardgame
docker compose -f compose.prod.yaml build
docker compose -f compose.prod.yaml up -d
docker compose -f compose.prod.yaml ps
curl -fsS http://127.0.0.1:18081/api/health
```

确认容器 health 为 healthy，且健康检查返回 `aiConfigured` 等 JSON。

### 4. 配置 / 更新 DeepSeek Key

```bash
cd /opt/guesscardgame
chmod 600 .env
vi .env          # 填写 DEEPSEEK_API_KEY=sk-...
docker compose -f compose.prod.yaml up -d --force-recreate web
curl -fsS http://127.0.0.1:18081/api/health
```

`restart` 不会重新读取修改后的 `env_file`，所以要使用 `--force-recreate`。

### 5. 接入 Caddy（关键步骤）

先备份并检查文件：

```bash
TS=$(date +%Y%m%d-%H%M%S)
cp -a /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak.guesscardgame-$TS
grep -q 'guesscardgame.evergrow.club' /etc/caddy/Caddyfile && echo 'ALREADY EXISTS' || true
```

如果站点尚未存在，追加 site block：

```bash
cat /opt/guesscardgame/deploy/Caddyfile.guesscardgame >> /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
systemctl reload caddy
```

如果 `validate` 或 reload 失败，立即恢复：

```bash
cp -a /etc/caddy/Caddyfile.bak.guesscardgame-$TS /etc/caddy/Caddyfile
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

DNS 必须指向 `115.190.251.173`，80/443 必须可达。

## 日常更新

在本地重新打包并上传（排除 `.env`、`node_modules`、`dist`），然后在服务器：

```bash
cd /opt/guesscardgame
docker compose -f compose.prod.yaml build
docker compose -f compose.prod.yaml up -d
curl -fsS http://127.0.0.1:18081/api/health
```

Caddy 无需改动。

## 常用运维

```bash
cd /opt/guesscardgame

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
cd /opt/guesscardgame
docker compose -f compose.prod.yaml down

# 如果只是应用回滚，重新构建上一个源码版本即可。
# 如果 Caddy 配置需要回滚：
cp -a /etc/caddy/Caddyfile.bak.guesscardgame-<timestamp> /etc/caddy/Caddyfile
systemctl reload caddy
```

## 安全边界

- 不修改现有容器、网络、数据库、Caddy 其它 site block。
- 应用容器以非 root 用户运行，`read_only` 根文件系统，`cap_drop: ALL`，内存限制 384MB。
- 宿主机端口只绑定 loopback，公网只经 Caddy。
- `.env` 权限 600，不进入 git 或镜像。
- AI Key 只存在服务器 `.env`，不会下发到浏览器。

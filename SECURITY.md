# 安全与公开边界

本仓库是 **public GitHub 仓库**。下面这些规则用于避免把家庭部署和密钥信息推到公开历史里。

## 可以公开

- 产品介绍、玩法、截图（不含个人信息）
- 源码、测试、构建方式、本地开发说明
- 公开的接口路径、请求/响应结构
- `.env.example` 这类**变量名示例**
- 已公开的演示域名和公开产品文案

## 必须保密，不能写进 README/代码/提交

- `DEEPSEEK_API_KEY`、其它 AI/云服务 token
- `GAME_PASSCODE` 的真实值
- `SESSION_SECRET`
- 生产服务器 IP、SSH 用户名、SSH key 路径
- 生产部署目录、Caddy 备份路径、防火墙/数据库/云账号信息
- 真实 `.env`、`data/seen-words.json`、访问日志、家庭战绩
- 任何包含密钥的终端输出（例如未加参数的 `docker compose config`）

## 操作规则

- 真实值只放在服务器上的 `.env` 或本机被 gitignore 的文件中。
- 公共文档中的敏感字段一律使用 `<SERVER_HOST>`、`<FAMILY_PASSCODE>`、`replace-with-...` 这类占位符。
- 公开 runbook 的本地私有版本是 `deploy/PRIVATE.md`，已加入 `.gitignore`，**不要提交**。
- 如果密钥/暗号已经进入 git 历史：先轮换密钥，再考虑是否重写历史；只删除当前文件并不能撤销已公开的历史。
- 生产检查 compose 时使用 `docker compose config --quiet`，不要直接输出完整解析结果。
- 发现误提交时立即轮换对应密钥，并检查 GitHub 的 Actions/secret 日志。

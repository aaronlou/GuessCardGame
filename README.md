# 词不达意

> 把话说歪，把心猜近。  
> 一个给家庭游戏夜设计的猜词游戏：一个人描述，全家人抢答，90 秒一局。

![词不达意首页](docs/screenshots/home.jpg)

![家庭暗号门禁](docs/screenshots/gate.jpg)

## 仓库公开边界

本仓库是 public GitHub 仓库。README 只放产品、源码、本地启动和占位配置；真实暗号、DeepSeek Key、Session Secret、服务器 IP/SSH 信息、部署路径和家庭数据都不会写进公开文档。详见 [SECURITY.md](SECURITY.md)。

## 这个版本有什么

- **2 队家庭对抗**：自定义队名，轮流上场，1–2 轮、60/90/120 秒可调。
- **描述者视角大词卡**：拼音、难度、不能说的规则，倒计时环 + 音效。
- **即时反馈与统计**：猜对、跳过、命中率、连击、实时比分；每棒结束有词单小票。
- **AI 藏在你选题的背后**：首页和开局清单不再有独立的「AI 造词局」；选好今晚的主题后，服务端直接批量向 DeepSeek 要题。
- **全站历史不重复**：所有访客共用一份持久历史词库；发牌时由服务端原子领取并记录，出过的词以后不会再出现。牌堆低时自动批量续题。
- **家庭暗号门禁**：进门前需要输入六位家庭暗号；服务端校验并签发 30 天 cookie，未验证无法调用题库或 AI 出题接口。
- **完整答题回顾**：每棒结束同时展示答对和答错（跳过）的词；终局按队伍汇总整场的答对/答错词单。
- **家庭账本**：累计局数、累计猜对、最佳单棒、最佳连击，保存在当前浏览器。
- **9 个精选题库**：生活日常、动物世界、馋嘴食堂、成语大会、影视动漫、童年抽屉、动画好朋友、家里那点事、出发去玩。每套 40–48 个词，作为 AI 的主题种子和失败回退。
- **动画好朋友**：哈利波特、麦小米的烦恼、超级小猫等孩子熟悉的内容；AI 会围绕这些主题生成新的、12 岁以下能理解可描述的题目。
- **批量出题**：开局一次生成 24 个词，牌堆低时一次续 16 个；不再逐题临时请求。
- **完整移动端适配**：320 / 390 宽的手机可玩；桌面端有更大的侧栏战况。
- **零注册、零广告**：一部手机传着玩。

![游戏屏](docs/screenshots/game.jpg)

## 线上环境

- 地址：https://guesscardgame.evergrow.club
- 部署：自有服务器 + Docker + 宿主机 Caddy（主机地址和登录信息不公开）
- 容器只监听 `127.0.0.1:18081`，由 Caddy 自动管理 HTTPS
- 部署、更新、回滚说明见 [deploy/README.md](deploy/README.md)

## 技术栈

| 层 | 选择 |
| --- | --- |
| 前端 | React 19 + TypeScript + Vite 8 + Motion |
| 样式 | 原生 CSS + 设计 Token（无 Tailwind） |
| 后端 | Fastify 5 + TypeScript + Zod |
| 题库 | TypeScript 数据 + pinyin-pro |
| AI | DeepSeek `deepseek-chat`（JSON mode） |
| 测试 | Vitest（服务端 API/单元 + 前端 reducer） |
| 包管理 | pnpm workspace |

## 快速开始

要求：Node.js 22+、pnpm 10+。

```bash
pnpm install
```

推荐配置 DeepSeek API Key（不配置会自动回退到精选题库，但就没有「每局现写新题」了）。`GAME_PASSCODE` 是必填项，不再有代码内默认值。

```bash
cp apps/server/.env.example apps/server/.env
# 编辑 apps/server/.env：DEEPSEEK_API_KEY / GAME_PASSCODE / SESSION_SECRET
```

启动前后端开发服务器：

```bash
pnpm dev
```

- 前端：http://localhost:5173
- API：http://127.0.0.1:8787
- 健康检查：http://127.0.0.1:8787/api/health

Vite 已把 `/api` 代理到 `8787`，前端不需要额外配置。

### DeepSeek 与家庭暗号

`apps/server/.env`：

```dotenv
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
DEEPSEEK_TIMEOUT_MS=28000

GAME_PASSCODE=replace-with-family-passcode
SESSION_SECRET=用 openssl rand -hex 32 生成
```

- `GAME_PASSCODE` 必填，直接从 `.env` / 容器环境读取；代码里没有硬编码暗号。
- `SESSION_SECRET` 用于给登录 cookie 签名；生产环境必须设置固定值，否则服务重启后所有人需要重新输入暗号。
- 暗号只存在服务端，不会下发到前端；未解锁时 API 会返回 401。
- 解锁一次后，当前浏览器会记住 30 天。

- 不配置 key 时，AI 出题失败会自动回退到同难度精选题库；配置 key 后每局都由 DeepSeek 现场批量写题。
- 出题请求由服务端内部发起，不再暴露公开的 AI 生成接口；全局限流 300 次/分钟，发牌接口额外限流 12 次/分钟。
- key 只存在服务端，不会下发到浏览器。
- 所有 AI 题目都会在提示词中强制约束为 12 岁以下儿童可理解、可描述的家庭内容。
- 全站历史词库保存在宿主机 `./data/seen-words.json`，重新部署/重启容器不会丢失，也不会自动清空。

## 常用脚本

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 同时启动 API + Vite（推荐开发用） |
| `pnpm dev:server` | 只启动 API |
| `pnpm dev:web` | 只启动 Vite |
| `pnpm test` | 全部 Vitest |
| `pnpm typecheck` | 三个包的 TypeScript 检查 |
| `pnpm build` | 构建 API + 前端静态资源 |
| `pnpm start` | 启动生产构建（需要先 build） |

### 本地验证生产构建

```bash
pnpm build
NODE_ENV=production pnpm start
```

Fastify 会同时托管 `apps/web/dist` 和 `/api`，打开 http://127.0.0.1:8787 即可；也可以用 `PORT=8788` 避开开发端口。

## 项目结构

```text
.
├── apps/
│   ├── web/                 React 前端
│   │   └── src/
│   │       ├── screens/     Home / Setup / Handoff / Game / TurnSummary / MatchSummary / AiLab
│   │       ├── components/  品牌、题库卡、计时环、规则弹窗、图标
│   │       ├── game/        纯 reducer 游戏引擎 + 计时 Hook + 测试
│   │       ├── lib/         API、localStorage、音效、工具
│   │       └── styles/      设计 Token、各页面 CSS
│   └── server/              Fastify API
│       ├── src/
│       │   ├── data/        9 个题库与元数据
│       │   ├── routes/      REST API
│       │   ├── services/    DeepSeek 客户端
│       │   └── lib/         洗牌、难度筛选、拼音
│       └── test/            API / 单元 / DeepSeek mock 测试
├── packages/shared/         前后端共享类型
└── docs/
    ├── PRODUCT.md           产品、交互、视觉、架构与路线图
    └── screenshots/
```

## 游戏怎么玩

1. 在首页选「今晚开一局」，或直接点一个题库。
2. 给番茄队和青柠队起名，选题库、难度、每棒时长和轮次。
3. 把手机交给当前队伍的描述者，点「我准备好了」。
4. 描述者只能口头描述或比划，不能说出词里的字、谐音、英文直译。
5. 家人猜对时点绿色「猜对了」；卡住点「跳过」；每队轮流。
6. 所有轮次结束后看谁分高，战绩会自动记入「家庭账本」。

键盘：`空格` 猜对，`→` 跳过，`P` / `Esc` 暂停。

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查，含 `aiConfigured` |
| GET | `/api/access/session` | 当前设备是否已通过家庭暗号 |
| POST | `/api/access/unlock` | `{ code }`，验证家庭暗号并签发 httpOnly cookie |
| POST | `/api/access/lock` | 清除当前设备的家庭暗号 cookie |
| GET | `/api/packs` | 题库主题列表（不含完整词表；需要已解锁） |
| POST | `/api/game/deal` | 需要已解锁；`{ packId, difficulty, count }` → 服务端 AI 批量出题、查全站历史、原子发牌；返回 `{ words, globalWordsUsed }` |

错误统一为：

```json
{ "error": { "code": "PACK_NOT_FOUND", "message": "没有找到这个题库。" } }
```

## 测试与质量

```bash
pnpm test
pnpm typecheck
```

当前覆盖：服务端 25 个、前端 7 个。

- 题库完整性、无重复词、难度分层、9 个主题。
- 比赛 reducer 的回合调度、计分、阶段守卫、平局/胜负。
- API 健康检查、家庭暗号门禁、题库元数据、错误输入。
- AI 批量发牌、全局历史去重、并发安全、AI 失败回退、持久化文件。
- DeepSeek 请求结构、JSON 解析、去重、缓存、异常输出。

已完成浏览器实测：桌面 1440、移动 390/320、家庭暗号登录、9 个题库、四棒完整流程、暂停/自动超时、键盘快捷键、规则弹窗、生产 AI 首轮发牌。

## 设计文档

完整的产品定位、玩法、视觉规范、架构与迭代计划见 **[docs/PRODUCT.md](docs/PRODUCT.md)**。

## 已知限制

- 战绩只存在当前浏览器的 localStorage，不跨设备同步。
- 全站历史词库只保存“出过的词”，没有按家庭/访客分区；所有通过暗号验证的人共用同一份。
- 固定题库会作为 AI 的种子与回退；AI 不可用时，固定词也会被全局消耗。
- 目前固定 2 队；没有画板模式（当前是口头描述猜词）。
- 未接入用户账号、服务端比赛存档与分析。

## 下一轮方向

1. 真实家庭试玩后优化交接、提示、禁用词、画板模式等体验。
2. 自定义家庭词库与战绩分享长图。
3. 历史词库的备份/导出与后台查看工具。

---

如果「画猜」更接近你想要的玩法（描述者画出来让大家猜），这是一个很自然的 Round 2 功能；当前版本先把口头描述 + 倒计时 + 对错统计的核心闭环做扎实。

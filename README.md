# 词不达意

> 把话说歪，把心猜近。  
> 一个给家庭游戏夜设计的猜词游戏：一个人描述，全家人抢答，90 秒一局。

![词不达意首页](docs/screenshots/home.jpg)

## 这个版本有什么

- **2 队家庭对抗**：自定义队名，轮流上场，1–2 轮、60/90/120 秒可调。
- **描述者视角大词卡**：拼音、难度、不能说的规则，倒计时环 + 音效。
- **即时反馈与统计**：猜对、跳过、命中率、连击、实时比分；每棒结束有词单小票。
- **同场不重复出题**：一局内不会抽到重复词；牌堆剩约 24 张时后台用 DeepSeek 生成同主题新词，失败则回退到同难度补充词，词卡会标记来源。
- **完整答题回顾**：每棒结束同时展示答对和答错（跳过）的词；终局按队伍汇总整场的答对/答错词单。
- **AI 词单封存**：生成结果默认不展示具体词，只显示数量和难度构成；需要检查时按住才临时偷看，松开即隐藏。
- **家庭账本**：累计局数、累计猜对、最佳单棒、最佳连击，保存在当前浏览器。
- **8 个精选题库**（每个 48 个词）：生活日常、动物世界、馋嘴食堂、成语大会、影视动漫、童年抽屉、家里那点事、出发去玩。
- **DeepSeek AI 造词局**：输入主题，用 1–5 档难度滑杆调整混合比例，现场生成一副 32 个词、**12 岁以下孩子也能理解**的新题库，并直接开一局。
- **完整移动端适配**：320 / 390 宽的手机可玩；桌面端有更大的侧栏战况。
- **零注册、零广告**：一部手机传着玩。

![游戏屏](docs/screenshots/game.jpg)

## 线上环境

- 地址：https://guesscardgame.evergrow.club
- 服务器：`115.190.251.173`，Docker + 宿主机 Caddy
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

可选：配置 DeepSeek API Key（不配置也能玩 8 个精选题库）。

```bash
cp apps/server/.env.example apps/server/.env
# 编辑 apps/server/.env，填入 DEEPSEEK_API_KEY
```

启动前后端开发服务器：

```bash
pnpm dev
```

- 前端：http://localhost:5173
- API：http://127.0.0.1:8787
- 健康检查：http://127.0.0.1:8787/api/health

Vite 已把 `/api` 代理到 `8787`，前端不需要额外配置。

### DeepSeek 配置

`apps/server/.env`：

```dotenv
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
DEEPSEEK_TIMEOUT_MS=28000
```

- 不配置 key 时，「AI 造词局」会显示可读的配置提示，其余功能不受影响。
- AI 生成结果会在服务端内存缓存 30 分钟；同一主题的重复请求不会反复消耗 token，点「换一副」则会绕过缓存重新生成。
- AI 接口限流：每分钟 6 次；全局限流 300 次/分钟。
- key 只存在服务端，不会下发到浏览器。
- 所有 AI 题目都会在提示词中强制约束为 12 岁以下儿童可理解、可描述的家庭内容。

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
│       │   ├── data/        8 个题库与元数据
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
| GET | `/api/packs` | 题库列表（不含完整词表） |
| GET | `/api/packs/:id/words?difficulty=classic&count=200` | 取牌；`difficulty` 为 `easy` / `classic` / `spicy` |
| POST | `/api/ai/packs` | `{ theme, audience, difficultyLevel?, difficulty?, count?, fresh? }` → AI 题库；`difficultyLevel` 为 1–5 档滑杆 |

错误统一为：

```json
{ "error": { "code": "PACK_NOT_FOUND", "message": "没有找到这个题库。" } }
```

## 测试与质量

```bash
pnpm test
pnpm typecheck
```

当前覆盖：

- 题库完整性、无重复词、难度分层。
- 洗牌不修改源数组、发牌不重复。
- 比赛 reducer 的回合调度、计分、阶段守卫、平局/胜负。
- API 健康检查、题库、难度、错误输入、AI 未配置。
- DeepSeek 请求结构、JSON 解析、去重、缓存、异常输出。

已完成浏览器实测：桌面 1440、移动 390/320、四棒完整流程、暂停/自动超时、键盘快捷键、规则弹窗、AI 未配置与 mock 成功、生产静态构建。

## 设计文档

完整的产品定位、玩法、视觉规范、架构与迭代计划见 **[docs/PRODUCT.md](docs/PRODUCT.md)**。

## 已知限制

- 战绩只存在当前浏览器的 localStorage，不跨设备同步。
- AI 生成的题库只在当前会话可用，不进入持久词库。
- 目前固定 2 队；没有画板模式（当前是口头描述猜词）。
- 未接入用户系统、服务端比赛存档与分析。

## 下一轮方向

1. 真实家庭试玩后优化交接、提示、禁用词、画板模式等体验。
2. 自定义家庭词库与战绩分享长图。
3. 生产部署：单端口构建、HTTPS、反向代理、日志与健康检查（复用已有部署流程）。

---

如果「画猜」更接近你想要的玩法（描述者画出来让大家猜），这是一个很自然的 Round 2 功能；当前版本先把口头描述 + 倒计时 + 对错统计的核心闭环做扎实。

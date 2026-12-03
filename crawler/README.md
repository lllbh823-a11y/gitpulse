# GitPulse Crawler（定时抓取与 AI 加工流水线）

每日抓取 GitHub Trending（日榜 20 条、周榜 10 条），补齐许可证与 README 摘录，再通过 OpenAI 兼容接口生成中文速览。默认导出公开网页版使用的快照，生成 RSS 2.0 与 JSON Feed 1.1。微信小程序端服务已暂停，CloudBase 入库仅在显式开启时运行。

## 环境要求

- Node.js `>= 24.0.0`
- `pnpm`

## 快速开始

```bash
cd crawler
pnpm install
cp .env.example .env
```

在 `.env` 中按需配置：

| 变量名 | 必填 | 说明 |
| :--- | :--- | :--- |
| `GITHUB_TOKEN` | 推荐 | GitHub PAT（未配置时使用匿名配额，遇 403 限流会自动降级为页面已抓取元数据） |
| `LLM_BASE_URL` | 否 | OpenAI 兼容接口地址，默认 `https://api.deepseek.com/v1` |
| `LLM_API_KEY` | 使用 AI 时必填 | 大模型 API Key。缺少密钥时使用确定性中文速览 |
| `LLM_MODEL` | 否 | 模型名称，默认 `deepseek-chat` |
| `CLOUDBASE_INGEST_URL` | 仅入库时必填 | 微信云开发 `ingestIssue` HTTP 访问地址 |
| `INGEST_SECRET` | 仅入库时必填 | 与云函数一致的 HMAC-SHA256 签名密钥 |
| `CLOUDBASE_API_KEY` | 视网关配置而定 | CloudBase HTTP 网关的 API Key |

## 常用命令

```bash
# 1. 类型检查与单元测试
pnpm typecheck
pnpm test

# 2. 在线抓取并生成 output/snapshot.json
pnpm dry-run

# 3. 刷新 H5 数据快照
pnpm dry-run --out ../miniprogram/src/data/snapshot.json

# 4. 在 H5 构建目录生成订阅源
pnpm generate-feeds --site-url https://lllbh823-a11y.github.io/gitpulse/
```

### CLI 参数

- `--dry-run`：仅在本地生成并校验 `SnapshotPayload` JSON。未传入云端开关时也采用此模式。
- `--enable-cloudbase`：显式启用微信云开发入库。需先恢复云端服务，详见 [发布指南](../docs/deploy-guide.md)。
- `--out <path>`：将合并后的 `SnapshotPayload` 写入指定路径（`--dry-run` 下默认 `output/snapshot.json`）。
- `--date <YYYY-MM-DD>`：指定期刊日期（默认取北京时间 `Asia/Shanghai` 当日）。
- `--periods <daily,weekly>`：指定抓取周期，默认 `daily,weekly`。
- `--daily-limit <n>` / `--weekly-limit <n>`：自定义抓取条数（默认日榜 20、周榜 10）。
- `--skip-ai`：跳过大模型 API 调用，直接使用确定性启发式分类与中文兜底摘要。

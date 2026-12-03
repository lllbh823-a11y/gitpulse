# GitPulse 发布指南

GitPulse 当前通过 GitHub Pages 提供公开网页版、RSS 2.0 和 JSON Feed 1.1。微信小程序端服务已暂停，仓库中的小程序和 CloudBase 代码保留用于恢复。

## 公开网页版与订阅源

| 入口 | 地址 |
| --- | --- |
| 公开网页版 | [GitPulse](https://lllbh823-a11y.github.io/gitpulse/) |
| RSS 2.0 | [rss.xml](https://lllbh823-a11y.github.io/gitpulse/rss.xml) |
| JSON Feed 1.1 | [feed.json](https://lllbh823-a11y.github.io/gitpulse/feed.json) |
| 公开数据快照 | [snapshot.json](https://lllbh823-a11y.github.io/gitpulse/snapshot.json) |

### GitHub Pages 发布

1. 在仓库 **Settings → Pages → Build and deployment** 中将 Source 设为 **GitHub Actions**。
2. 建议保留 `LLM_API_KEY`、`LLM_BASE_URL`、`LLM_MODEL` 以生成 AI 中文速览。缺少密钥或模型调用失败时，爬虫会生成基于公开元数据的中文速览。可选的 `GH_PAT` 用于提高 GitHub API 配额。默认使用工作流提供的 GitHub Token。
3. **GitPulse Daily Sync & Web Publish** 每日北京时间 08:23（UTC 00:23）启动，也可通过 **Run workflow** 手动运行。默认抓取 GitHub Trending 日榜和周榜、生成中文速览、构建 H5 与两个 Feed，并部署到 GitHub Pages。
4. 手动运行时保持 `enable_cloudbase` 关闭、`publish_web` 开启即可发布。可用 `periods` 指定榜单周期，用 `date` 指定期刊日期。指定往期日期仍会抓取 GitHub 当前榜单，请在有对应数据来源时才用于补期。
5. **GitPulse Deploy Public Web & RSS** 在 `main` 分支前端或爬虫相关代码变更时重建公开站，也支持手动运行。两条工作流共用 Pages 并发组，避免并发覆盖部署。

同步任务通过 Actions 缓存续接快照，保留最近 14 个收录日期。缓存缺失或已过期时使用仓库内置快照。构建后的 `snapshot.json`、`rss.xml` 与 `feed.json` 随网站一起发布。Feed 优先收录最近各期日榜，每批至多 30 个仓库，同一仓库取最新一次上榜记录。

默认从 Pages 配置读取站点 URL 和部署子路径。使用已配置的自定义域名时，可用仓库变量 `GITPULSE_SITE_URL` 指定 Feed 中的公开站点地址，地址应与 Pages 上的实际站点一致。

### 本地构建与预览

需要 Node.js 24、pnpm 11.25.0。以下命令从仓库根目录运行。

```bash
cd miniprogram
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build:h5
cd ../crawler
pnpm install --frozen-lockfile
pnpm generate-feeds --site-url http://127.0.0.1:4173/
cd ..
python -m http.server 4173 --bind 127.0.0.1 --directory miniprogram/dist/h5
```

浏览器打开 `http://127.0.0.1:4173/`，并检查 `rss.xml` 和 `feed.json`。如需先更新快照，在 `crawler/` 运行 `pnpm dry-run --out ../miniprogram/src/data/snapshot.json`，再构建 H5。

## 已部署小程序的停服操作

在生产微信云开发环境中手动完成以下操作。工作区的配置变更需要发布后才会应用到线上版本。

1. 在 **云函数 → sendDailyPush → 触发器** 中停用或删除 `dailyPushTrigger`，并检查该函数是否还挂有其他定时触发器。[CloudBase 定时触发器文档](https://docs.cloudbase.net/cloud-function/timer-trigger)
2. 在 **HTTP 访问服务 → 路由管理** 中取消绑定指向 `ingestIssue` 的公开路径。若同时配置了其他网关路由，也一并在相应网关关闭。[CloudBase HTTP 访问服务文档](https://cloud.tencent.com/document/product/876/130728)
3. 部署带停服保护的 6 个云函数，将各函数运行环境的 `WEAPP_SERVICE_ENABLED` 设为 `false` 或删除该变量。业务函数返回 `503`，定时推送函数返回跳过。已有数据和订阅额度可保留。
4. 如果已有小程序线上版本，按实际运营安排在微信公众平台下架，或发布默认关闭的构建，让访问者看到停服提示及网页版、RSS 地址。

本地查看停服页时，在 `miniprogram/` 运行 `pnpm build:weapp`，然后在微信开发者工具中选择 **导入项目**，选中 `miniprogram/` 目录。项目配置会读取 `dist/weapp/`。

## 按需恢复微信小程序

1. 先在独立测试环境部署六个云函数及 [数据库集合清单](../cloudbase/database/collections.json)。只在计划开放的函数上设置 `WEAPP_SERVICE_ENABLED=true`。
2. 恢复 `ingestIssue` 的 HTTP 路由和 HMAC 验签配置。为该函数配置 `INGEST_SECRET` 及微信内容审核所需的 `MSG_SEC_CHECK_OPENID`。使用 HTTPS 审核接口时还需配置 `WX_APPID`、`WX_APPSECRET`。核对入库请求里的审核结果和期刊数据。
3. 为小程序构建设置 `TARO_APP_WEAPP_ENABLED=true` 与 `TARO_APP_CLOUDBASE_ENV_ID`，按需配置 `TARO_APP_SUBSCRIBE_TEMPLATE_ID` 和项目 AppID，再运行 `pnpm build:weapp`。默认停服构建可用 `TARO_APP_PUBLIC_SITE_URL` 自定义对外引导地址。
4. 确认云端入口可用后，如需同步入库，手动启动 **GitPulse Daily Sync & Web Publish** 并开启 `enable_cloudbase`。该模式读取 `CLOUDBASE_INGEST_URL`、`INGEST_SECRET` 和可选的 `CLOUDBASE_API_KEY`。定时抓取仍按公开站模式运行。
5. 如需恢复订阅推送，另行配置订阅模板和触发器。模板 ID 在相关云函数中使用 `SUBSCRIBE_TEMPLATE_ID`，在 `sendDailyPush` 中用 `PUSH_KEY_TITLE`、`PUSH_KEY_DESC`、`PUSH_KEY_DATE` 映射真实模板字段。原触发器名称为 `dailyPushTrigger`，原 Cron 为 `0 30 8 * * * *`，启用前在控制台核对时区并验证测试环境的推送行为。

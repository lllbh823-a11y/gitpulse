# GitPulse CloudBase 后端工程

微信小程序端服务已暂停。GitPulse 当前通过 [GitHub Pages 公开网页版](https://lllbh823-a11y.github.io/gitpulse/) 提供开源热榜、RSS 2.0 和 JSON Feed 1.1。本目录保留六个独立云函数、数据库清单与测试，供按需恢复。

## 目录结构

```text
cloudbase/
├── cloudbaserc.json              # 六个云函数的部署配置
├── package.json                  # 本地测试入口（零外部依赖，基于 Node 内置 node:test）
├── database/
│   └── collections.json          # 五个云数据库集合、ADMINONLY 权限与索引清单
├── cloudfunctions/               # 6 个完全独立、无跨目录引用的云函数
│   ├── ingestIssue/              # HTTP 触发：HMAC-SHA256 验签 + ±300s 防重放 + 幂等入库
│   ├── getDailyIssue/            # 小程序端：拉取期刊、分类项目、近 14 期日期、收藏与订阅态
│   ├── searchRepos/              # 小程序端：关键词/分类/语言分页检索 + 收藏态
│   ├── bookmark/                 # 小程序端：按 OPENID 切换/分页查询云端收藏
│   ├── subscription/             # 小程序端：按 OPENID 查询/累加（单次 1~3 封顶）/偏好设置
│   └── sendDailyPush/            # 保留分批推送逻辑，部署配置不含定时触发器
└── tests/                        # 自动化单元测试（mock wx-server-sdk）
```

## 本地运行测试

需要 Node.js >= 18（推荐 Node 20/24）：

```bash
cd cloudbase
npm test
```

## 停服与恢复

只有运行环境中的 `WEAPP_SERVICE_ENABLED` 严格等于 `true` 时才执行业务。默认状态下，五个业务函数返回业务码 `503` 和「微信小程序端服务暂未开放」。`ingestIssue` 的 HTTP 入口同时返回 HTTP 503，`sendDailyPush` 返回成功跳过。测试分别覆盖停用状态和开启后的原有逻辑。

已存在的线上定时触发器和 HTTP 路由需要在控制台手动关闭。具体操作和恢复步骤见 [发布指南](../docs/deploy-guide.md)。

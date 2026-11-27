# Morgenbrief · 德国新闻简报

德语原文、逐句英中翻译与 A1、A2、B1、B2、C1 学习视图。浏览器通过 HTTP API 读取当前简报，切换等级时只更新语言标注和学习总结。阅读栏的 EN 和 CN 按钮分别控制全文译文，句末按钮可调整单句。

## 本地启动

需要 Node.js 22.13 或更新版本。

```bash
npm ci
npm run build
npm start
```

打开 http://127.0.0.1:3000。通过 `PORT` 和 `HOST` 可调整监听地址。运行 `npm test` 可验证 Node 服务、静态资源和简报 API。

## 职责划分

| 模块 | 职责 |
| --- | --- |
| `src/frontend` | 阅读控制器管理请求、导航、重试和等级偏好。视图负责 DOM 渲染、逐句翻译和阅读进度。API 客户端负责 HTTP 请求。 |
| `src/backend/edition-controller.ts` | 按 GRASP Controller 职责接收 API 请求，校验输入并返回 HTTP 响应。 |
| `src/backend/edition-service.ts` | 负责查找简报及计算同日的前后篇。依赖 Repository 接口，避免与存储格式耦合。 |
| `src/backend/bundled-edition-repository.ts` | 封装编译时校验的简报数据，负责按日期或编号查找。替换存储以此接口为边界。 |
| `src/shared/edition.ts` | 定义前后端共用的数据契约。每句只有一份德语原文，五个等级的标注共用这份原文。 |
| `src/backend/node-server.ts`、`src/sites/worker.ts` | 把同一套 HTTP 路由接入 Node 和 Sites，分别提供文件系统资源和内嵌资源。 |

## API

- `GET /api/editions` 读取最新收录日期的第一篇。
- `GET /api/editions?date=YYYY-MM-DD` 读取指定日期的第一篇。
- `GET /api/editions/{id}` 读取指定简报。响应提供本日篇数、当前篇序、上一篇和下一篇的编号。

内容现由 `src/backend/editions.ts` 提供，收录 2026 年 11 月 27 日的两份简报。每日采集与即时生成尚未接入。运行 `npm run build:sites` 可生成既有 Sites 部署所需的 Worker 构建产物。

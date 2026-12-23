<div align="center">

<img src="frontend/web-app/public/brand/mark.png" width="96" alt="YumpooPlatform 标志">

# YumpooPlatform

面向团队的项目协作与工时平台，项目、工作项、讨论和工时都在一个工作空间里

[![CI](https://github.com/E9uuleus/YumpooPlatform/actions/workflows/m0-18-ci.yml/badge.svg?branch=dev)](https://github.com/E9uuleus/YumpooPlatform/actions/workflows/m0-18-ci.yml)
[![Release](https://img.shields.io/github/v/release/E9uuleus/YumpooPlatform?label=release)](https://github.com/E9uuleus/YumpooPlatform/releases)
[![License](https://img.shields.io/github/license/E9uuleus/YumpooPlatform)](LICENSE)

![Java 21](https://img.shields.io/badge/Java-21-437291?logo=openjdk&logoColor=white)
![Spring Boot 4](https://img.shields.io/badge/Spring%20Boot-4-6DB33F?logo=springboot&logoColor=white)
![Vue 3](https://img.shields.io/badge/Vue-3-4FC08D?logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-47848F?logo=electron&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)

[功能特性](#功能特性) · [界面预览](#界面预览) · [快速开始](#快速开始) · [架构](#架构) · [文档](#文档) · [参与贡献](#参与贡献)

![项目工作项表格，可以直接在单元格里修改状态、优先级和开始计时](.github/assets/readme-work-items.png)

</div>

## 功能特性

- **项目与工作项**：表格和看板两种视图，支持分组、筛选、多列排序、子项和跨项目连接，可从 Excel 或 CSV 导入。
- **工时记录**：一键计时，也可以同时计时多项；在月历和时间线里查看、补录和调整。
- **统计报表**：可拖拽布局的仪表板和自定义图表，按成员、项目查看工时与加班，导出 PDF 或 Excel。
- **协作与通知**：富文本描述、两级讨论、@提及、附件和修改历史，收件箱集中处理通知。
- **桌面客户端**：Windows 端提供悬浮计时、托盘快捷工时和自动更新。
- **管理与运维**：企业微信扫码登录与通讯录同步，角色权限、工作日历、活动日志，以及主机指标、运行日志和告警。

## 界面预览

| 我的一天：在时间线上补录工时 | 工时月历：每天合计与项目分布 |
| :---: | :---: |
| ![我的一天时间线，选中空白时段后选择工作项补录](frontend/web-app/src/docs-site/content/screenshots/first-day-fill.png) | ![我的工时月历，每天显示合计时长和项目占比](frontend/web-app/src/docs-site/content/screenshots/first-day-month.png) |
| **工作台：待办、项目与本月工时** | **公司管理：成员、日志与企业微信状态** |
| ![工作台首页，列出我的工作项、项目进度和工时日历](frontend/web-app/src/docs-site/content/screenshots/first-day-home.png) | ![公司管理概览，显示项目、成员、活动日志和企业微信配置状态](frontend/web-app/src/docs-site/content/screenshots/admin-overview.png) |

## 技术栈

| 层 | 技术 |
| --- | --- |
| 后端 | Java 21、Spring Boot 4、Spring Security、Spring JDBC、Flyway |
| Web | Vue 3、TypeScript、Vite、Element Plus、Tiptap |
| 桌面端 | Electron，加载同一套 Web 应用 |
| 数据库 | PostgreSQL 17 |
| 契约 | OpenAPI 3、JSON Schema 事件契约、自动生成的 TypeScript 客户端 |
| 测试 | JUnit、ArchUnit、Testcontainers、Vitest、Playwright |
| 交付与监控 | GitHub Actions、Nginx、Prometheus、Grafana |

## 快速开始

需要 [Node.js 24.14](.node-version)、pnpm 11.16、JDK 21 和 Docker。以下命令在 Windows PowerShell 中从仓库根目录执行。

**1. 获取代码并安装依赖**

```powershell
git clone https://github.com/E9uuleus/YumpooPlatform.git
cd YumpooPlatform
pnpm install --frozen-lockfile
```

**2. 启动数据库**

```powershell
docker run --name yumpoo-postgres --detach `
  --publish 127.0.0.1:5433:5432 `
  --env POSTGRES_DB=yumpoo_platform `
  --env POSTGRES_USER=yumpoo_local `
  --env POSTGRES_PASSWORD=yumpoo_local_dev `
  --volume yumpoo-postgres-data:/var/lib/postgresql/data `
  postgres:17.10-alpine
```

密码只用于本机开发。以后再次使用时运行 `docker start yumpoo-postgres`。

**3. 启动后端**

```powershell
$env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://127.0.0.1:5433/yumpoo_platform'
$env:SPRING_DATASOURCE_USERNAME = 'yumpoo_local'
$env:SPRING_DATASOURCE_PASSWORD = 'yumpoo_local_dev'
$env:SPRING_FLYWAY_URL = $env:SPRING_DATASOURCE_URL
$env:SPRING_FLYWAY_USER = $env:SPRING_DATASOURCE_USERNAME
$env:SPRING_FLYWAY_PASSWORD = $env:SPRING_DATASOURCE_PASSWORD
$env:SPRING_PROFILES_ACTIVE = 'local'
$env:YUMPOO_LOCAL_AUTH_ENABLED = 'true'

.\backend\mvnw.cmd -f backend/pom.xml spring-boot:run
```

<details>
<summary>macOS / Linux</summary>

```bash
export SPRING_DATASOURCE_URL='jdbc:postgresql://127.0.0.1:5433/yumpoo_platform'
export SPRING_DATASOURCE_USERNAME='yumpoo_local'
export SPRING_DATASOURCE_PASSWORD='yumpoo_local_dev'
export SPRING_FLYWAY_URL="$SPRING_DATASOURCE_URL"
export SPRING_FLYWAY_USER="$SPRING_DATASOURCE_USERNAME"
export SPRING_FLYWAY_PASSWORD="$SPRING_DATASOURCE_PASSWORD"
export SPRING_PROFILES_ACTIVE='local'
export YUMPOO_LOCAL_AUTH_ENABLED='true'

./backend/mvnw -f backend/pom.xml spring-boot:run
```

</details>

首次启动会自动建表。

**4. 启动 Web**

在新的终端运行：

```powershell
pnpm dev:web
```

打开 [http://127.0.0.1:18173](http://127.0.0.1:18173)，会自动以“本地测试管理员”登录，不需要企业微信。想试桌面端，保持 Web 运行，再开一个终端执行 `pnpm dev:desktop`。

端口、环境变量和常见命令见[本地开发](frontend/web-app/src/docs-site/content/start/developer.md)。

## 架构

```mermaid
flowchart LR
    Browser["浏览器"] --> Nginx["Nginx<br/>HTTPS"]
    Desktop["Electron 桌面端"] --> Nginx
    Nginx -- "/" --> Web["Vue 应用<br/>静态资源"]
    Nginx -- "/api" --> Server["Spring Boot<br/>模块化单体"]
    Server --> Database[("PostgreSQL")]
    Server <--> WeCom["企业微信<br/>登录与通讯录"]
```

后端只有一个部署单元，内部分为 12 个模块。每个模块有 `api`、`application`、`domain`、`infrastructure` 四层，跨模块只能调用对方的 `api` 层。

### 设计亮点

| 要解决的问题 | 做法 | 代码与说明 |
| --- | --- | --- |
| 同时计时多项，合计不能超过实际时间 | 按所有计时的起止点切段，每段时长按当时的项数平均计入 | [TimeShareCalculator](backend/src/main/java/com/yumpoo/platform/workitem/application/time/TimeShareCalculator.java) · [决策记录](.agents/notes/implemented/architecture/2026-10-14-parallel-time-tracking.md) |
| 数据已保存，事件却丢失或重复处理 | 事务 Outbox：事件与业务数据同事务写入，用 `SKIP LOCKED` 和租约认领，按消费回执去重 | [JdbcOutboxRepository](backend/src/main/java/com/yumpoo/platform/foundation/infrastructure/outbox/JdbcOutboxRepository.java) · [说明](frontend/web-app/src/docs-site/content/architecture/events-and-outbox.md) |
| 重试造成重复提交，多人编辑互相覆盖 | 创建与命令请求带 `Idempotency-Key`，修改请求用 `If-Match` 校验版本 | [IdempotentCommandExecutor](backend/src/main/java/com/yumpoo/platform/foundation/application/idempotency/IdempotentCommandExecutor.java) · [HTTP 约定](frontend/web-app/src/docs-site/content/architecture/api-contracts.md#http-约定) |
| 单体应用里模块互相缠绕 | 把允许的依赖写成 ArchUnit 测试，越界调用直接构建失败 | [ArchitectureRules](backend/src/test/java/com/yumpoo/platform/architecture/ArchitectureRules.java) · [模块说明](frontend/web-app/src/docs-site/content/architecture/backend-modules.md) |
| 新版本出问题时要能快速回退 | 数据库迁移默认只新增，CI 按白名单检查 SQL，破坏性变更须登记例外 | [migration-policy](tools/ci/migration-policy.mjs) · [决策记录](.agents/notes/implemented/data/2026-10-15-rollback-safe-migrations.md) |
| 服务器宕机时自己发不出告警 | 监控中心部署在另一台主机，上报带 HMAC 签名并防重放，通知落库去重 | [monitor-hub](packages/monitor-hub) · [部署手册](deployment/monitoring/README.md) |

### 项目结构

```text
backend/                     Spring Boot 后端、数据库迁移与测试
frontend/web-app/            Vue Web 应用与文档站
frontend/monitor-dashboard/  监控中心前端
desktop/desktop-shell/       Electron 主进程与 preload
packages/                    API 客户端、桌面桥类型契约、监控中心服务
contracts/                   OpenAPI、事件 Schema 与契约样例
deployment/                  Windows 部署与异机监控
tools/                       契约生成、架构检查、CI 与发布工具
.agents/notes/               长期决策记录
```

## 开发与测试

| 命令 | 用途 |
| --- | --- |
| `pnpm run ci` | 运行本机可用的全部 CI 阶段；注意不是 pnpm 自带的 `pnpm ci` |
| `pnpm ci:static` | 文档、契约、代码规范、类型检查、前端与工具测试、构建 |
| `pnpm ci:backend` | 后端单元、集成与架构测试，需要 Docker |
| `pnpm test:e2e` | 浏览器冒烟测试，需要 Docker 和已打包的后端 JAR |
| `pnpm build` | 构建 Web、共享包与 Electron 代码 |

后端约有 1,000 个用例，集成测试用 Testcontainers 启动真实的 PostgreSQL；前端、桌面端与工具约有 1,500 个用例。各阶段的内容与失败排查见 [CI 与 PR](.github/CI.md)。

## 部署

生产环境运行在 Windows 服务器上，Nginx 提供 HTTPS 和静态页面，后端以 Windows 服务运行。在 GitHub 上发布 Release 后，流水线先校验产物来源，再依次备份、切换版本、检查健康状态并观察；开放访问前失败会尝试恢复原版本。

- [Windows 部署](deployment/windows/README.md)：打包、从零部署与生产配置
- [运行手册](deployment/windows/RUNBOOK.md)：发布、首次身份引导、回退与故障排查
- [异机监控](deployment/monitoring/README.md)：监控中心与告警通知

## 文档

| 想了解 | 从这里开始 |
| --- | --- |
| 产品功能与使用 | [什么是 Yumpoo](frontend/web-app/src/docs-site/content/intro/what-is-yumpoo.md)、[5 分钟上手](frontend/web-app/src/docs-site/content/start/first-day.md) |
| 架构与安全 | [架构总览](frontend/web-app/src/docs-site/content/architecture/overview.md)、[安全设计](frontend/web-app/src/docs-site/content/architecture/security.md) |
| 参与开发 | [本地开发](frontend/web-app/src/docs-site/content/start/developer.md) |
| 为什么这样设计 | [决策记录索引](frontend/web-app/src/docs-site/content/architecture/decisions.md) |

部署后也可以在站内 `/docs` 查看这些文档，不需要登录。

## 参与贡献

欢迎通过 [Issue](https://github.com/E9uuleus/YumpooPlatform/issues) 反馈问题，或提交 PR：

1. 从最新的 `dev` 建 `feature/<名称>` 或 `fix/<名称>` 分支。
2. 提交前运行 `pnpm ci:static`；改了后端，再运行 `pnpm ci:backend`。
3. 向 `dev` 提交 PR，并按模板填写「发布说明」。

详细规则见[分支与 PR 约定](frontend/web-app/src/docs-site/content/start/developer.md#分支与-pr-约定)。

### 开发方式

项目由 [@E9uuleus](https://github.com/E9uuleus) 独立维护。编码大量使用 Claude Code 和 Codex，需求、架构取舍和验收由维护者负责。协作规则写在 [AGENTS.md](AGENTS.md)，长期决策记录在 [Agent Notes](.agents/notes/README.md)，合并前必须通过 CI。

## 许可证

本项目使用 [MIT 许可证](LICENSE)。

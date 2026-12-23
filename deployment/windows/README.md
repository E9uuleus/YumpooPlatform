# Windows 部署

本文说明怎样打包 YumpooPlatform，并在一台 Windows 服务器上从零部署。日常发布、首次身份引导、备份、验收与回退见[运行手册](RUNBOOK.md)。

## 环境与拓扑

部署目标需要 Windows x64、JDK 21、PostgreSQL 17、Nginx / HTTPS。服务拓扑为：

```text
浏览器 / Electron → Nginx HTTPS :443
                    ├─ /api/ → Spring Boot 127.0.0.1:8100
                    └─ /     → 静态 SPA 127.0.0.1:18173
```

## 生成服务器与桌面包

在 Windows x64 上从仓库根目录执行。先构建并验证：

```powershell
# 构建 Web、共享包与 Electron 代码
pnpm build

# 构建后端 JAR 并执行单元、集成与架构测试（需要 Docker）
.\backend\mvnw.cmd -f backend/pom.xml clean verify
```

主要产物为 `backend/target/yumpoo-server.jar`、`frontend/web-app/dist/` 和 `desktop/desktop-shell/dist/`。再打包：

```powershell
pnpm package:server:win
pnpm verify:server:package

pnpm --filter @yumpoo/desktop-shell package:win
```

服务器包位于 `out/m1-15/yumpoo-windows-server-m1-15.zip`，包含当前构建的 JAR、Web、迁移和部署资产，并附带 SHA-256 与产物清单；桌面包位于 `desktop/desktop-shell/out/release/`。服务器产物名称暂时冻结，以兼容发布工具、构建证明与主机引擎。

## 配置与启动

1. 使用[数据库初始化脚本](database/initialize-database.sql)创建 `yumpoo` 数据库及 `yumpoo_app`、`yumpoo_migrator` 两个独立账号，设置各自密码。
2. 将服务器包解压到版本目录，准备 `C:/ProgramData/Yumpoo/` 下的配置、Secret、附件、临时目录与日志目录，并设置服务账号权限。
3. 按目标机修改[生产配置模板](config/application-prod.yml)和 [Nginx 模板](nginx/yumpoo-wecom.conf)：数据库端口、公开域名、证书和文件路径均需匹配实际环境。
4. 注入数据库密码、会话密钥及独立的企业微信 OAuth / 通讯录 / 成员资料 Secret，配置可信 IP 与回调地址。首次部署按[运行手册](RUNBOOK.md#5-执行一次性生产引导)执行停服身份引导，创建初始管理员。

准备完成后，在部署机前台启动后端（按实际版本目录调整 JAR 路径）：

```powershell
$env:SPRING_PROFILES_ACTIVE = 'prod'
$env:SPRING_CONFIG_ADDITIONAL_LOCATION = 'file:C:/ProgramData/Yumpoo/config/,file:C:/ProgramData/Yumpoo/secrets/application-secrets.yml'

java '-Dfile.encoding=UTF-8' -jar 'C:/Program Files/Yumpoo/releases/current/server/yumpoo-server.jar'
```

启动 Nginx 后，从 HTTPS 域名访问平台。桌面安装包的访问地址在打包时由 [production.json](../../desktop/desktop-shell/distribution/production.json) 写入，部署到其他域名时先修改它再打包。生产提供静态 Web 构建产物，预览命令只用于本地检查。

目标环境的企业微信、HTTPS 和恢复验收需实际执行，构建或 CI 通过不能替代这些检查。

## 生产配置

配置基线见 [application.yml](../../backend/src/main/resources/application.yml)，生产值通过外部配置与环境变量注入。

| 配置 | 用途 |
| --- | --- |
| `SPRING_DATASOURCE_URL`、`SPRING_DATASOURCE_USERNAME`、`SPRING_DATASOURCE_PASSWORD` | 应用数据库连接 |
| `SPRING_FLYWAY_URL`、`SPRING_FLYWAY_USER`、`SPRING_FLYWAY_PASSWORD` | 数据库迁移连接；共享与生产环境使用独立迁移账号 |
| `SPRING_PROFILES_ACTIVE` | 生产使用 `prod` |
| `YUMPOO_PROJECT_DELETION_GRACE_PERIOD`、`YUMPOO_PROJECT_DELETION_REMINDER_LEAD` | 项目永久删除的缓冲期与提醒提前量，默认 `P30D`、`P1D` |
| `yumpoo.projects.deletion.purge-poll-delay`、`purge-batch-size` | 到期清除的轮询间隔与批量，默认 `1m`、`500`；批量最大为 500 |

- 端口、附件目录、上传临时目录和日志文件由生产配置模板直接指定，会话密钥由 [Secret 模板](secrets/application-secrets.yml)提供；这些值会覆盖对应的 `YUMPOO_*` 环境变量。会话密钥为 Base64，解码后至少 32 字节。
- 生产目录以部署模板中的路径为准，配置与 Secret 文件需保存在部署机受保护的目录内。
- 附件经类型、宏/ZIP 与完整性检查后发布，无需配置服务端恶意软件扫描器。
- 项目永久删除的完整行为见[项目永久删除与清除续跑](RUNBOOK.md#9-项目永久删除与清除续跑)。

# Agent Note: 团队视图管理员报表与导出文件保存通道

Status: implemented

## Problem

团队视图需要读取全公司的项目、成员计时和当前处理人，而私人仪表板的统计端口只允许统计本人所在的项目。Electron 主窗口的会话会拦截所有下载，因此浏览器生成的 PDF 和 Excel 在桌面端无法保存。

## Decision

团队视图只开放给有效角色包含 COMPANY_ADMIN 的主体（APP_MANAGER 也满足）。reporting 只调用公开端口：catalog 的 [CompanyProjectQuery](../../../../backend/src/main/java/com/yumpoo/platform/catalog/api/CompanyProjectQuery.java) 返回本公司全部项目，workitem 的 [TeamWorkQuery](../../../../backend/src/main/java/com/yumpoo/platform/workitem/api/TeamWorkQuery.java) 返回按并行均摊后的计入时长与当前处理人。两个端口都会自行拒绝非管理员。项目 ID 先与本公司项目求交集，再传给 workitem；未知 ID 静默忽略。[私人仪表板](../product/2026-09-16-personal-dashboards.md)的 MemberProjectQuery 和所有权边界不变。

统计口径：

下述“工时包含归档项目”的范围由[项目归档访问与统计范围](../product/2026-10-09-project-archive-and-deletion.md)部分替代，当前所有团队统计与项目选项均排除归档项目；原历史范围保留用于解释取舍，其余自然日拆分、成员行及管理员公开端口边界继续有效。

- **工时：** 统计未删除会话按并行均摊后的计入时长，排除已删除工作项，包含已归档项目。跨天记录按与公司时区自然日的重叠时长及对应并行数拆分；运行中的计时统计到 asOf，不汇总父项，见[并行计时口径](../architecture/2026-10-14-parallel-time-tracking.md)。
- **当前任务：** 只统计未删除、未归档、状态分类为 TODO 或 IN_PROGRESS 的工作项。不筛选项目时排除已归档项目。逾期指截止日期早于公司时区的今天。负载计数中 todo 只含项目初始状态 NOT_STARTED，成员新增的兼容 TODO 状态单独计为 other，与[首页](../product/2026-10-10-work-hub-and-my-time.md)口径一致。
- **成员行：** 默认展示在职启用成员和有数据的成员；没有资料的显示为“历史成员”。

团队报表接口只读且不缓存。成员工时、加班统计和团队项目工时共用一份公司级隐藏成员名单。设置按公司保存成员 UUID、版本和最近修改人及时间，读写复用公司管理员权限及 `ETag` / `If-Match`。旧版本保存返回 `412`，弹窗保留勾选变更供管理员以最新版本复核。

名单由 `TeamDashboardService` 在返回该次查询前应用到成员行、工作项工时和通用工时。团队项目工时的类别行按贡献合并，必须在合并之前按成员去除工时。设置只属于团队工时报表服务，独立的个人工时、项目统计、成员当前任务及工时异常检查使用各自的入口。团队工时响应附上当次使用的名单版本，Excel 导出用它校验当前报表后再捕获导出数据。

桌面端新增固定通道 `yumpoo:files:save-export`。只有主窗口的 main frame 且 origin 精确匹配的发送方可以调用。主进程只接受 PDF 和 XLSX 两种 MIME、非空且不超过 50MB 的 `Uint8Array`。文件名会去掉路径与 Windows 非法字符，并按类型补全扩展名；目录只能由用户在原生保存对话框中选择，取消时返回 false。其余下载仍被拦截；附件内容的下载例外与主窗口剪贴板权限由[会话保持与主窗口权限 Note](2026-10-19-session-remember-and-desktop-guards.md)负责。网页端仍通过 Blob 链接下载；桥接不存在的旧客户端会提示升级。

[工时异常检查](../product/2026-10-12-work-calendar-and-overtime.md)新增系统作用域端口 listForScheduler 与 timeEntriesForScheduler，只由定时任务调用，不检查 actor，结果不经 HTTP 返回；HTTP 团队报表仍调用已有管理员端口。提醒受众仅为有效公司管理员（含 APP_MANAGER），接收前校验 ACTIVE/ENABLED，读取 MEMBER_DAY 数值时仍要求 COMPANY_ADMIN。

## Alternatives considered

- 复用 ProjectAccessSnapshotQuery 的管理员只读可见性逐个查询：会把公司范围列表拆成大量单项调用，也无法在一条 SQL 中按项目统计。
- 在 reporting 直接读取 workitem 和 catalog 的表：违反模块只依赖公开端口的边界。
- 在页面逐个隐藏成员行：会保留隐藏成员对项目及分类合计的贡献，也无法保证表格与 Excel 使用同一名单版本。
- 放开 Electron 的 will-download：渲染进程可以把任意来源的下载落盘，信任边界过宽。
- 让渲染进程传入保存路径：会允许网页内容决定写入位置，因此只允许用户在原生对话框中选择。

## Consequences

管理员有权读取公司业务数据，团队工时报表应用公司共享的显示设置，这与[三级平台角色](2026-09-25-platform-role-tiers.md)的授权边界一致。大公司的季度区间可能返回数千条明细，接口限制区间最多 93 天、项目最多 500 个、成员最多 1000 个。桌面通道只在新版客户端可用，网页端不受影响。

## Verification

DashboardHttpIT 验证非管理员访问返回 403、超过 93 天返回 422，并在管理员未加入项目时仍能读取。桌面端单元测试验证 MIME 白名单、文件名清理、取消保存和伪造发送方被拒绝；workspace-boundaries 只为该通道放行两个参数。

共享名单由 `DashboardHttpIT` 验证双管理员并发写入、按成员及分类隐藏、全隐藏后恢复以及个人工时的读取边界。前端 `TeamDashboardVisibility.spec.ts` 实际读取三种 Excel，验证分类与合计并覆盖过期名单导致的导出刷新。

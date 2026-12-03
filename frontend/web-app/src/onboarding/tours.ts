export type TourId = 'welcome' | 'project-work-items' | 'workspace' | 'dashboards' | 'inbox' | 'company'
  | 'my-time' | 'my-day' | 'team' | 'work-calendar' | 'my-work'
export type TourPlacement = 'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | 'left' | 'left-start' | 'right' | 'right-start'

export interface TourStep {
  /** 缺省时居中展示。 */
  target?: string
  title: string
  description: string
  placement?: TourPlacement
  /** 引入或内容实质变化时的引导版本，缺省为 1；只看过更早版本的用户自动只看这些步骤。 */
  since?: number
  /** 主目标不可见时改用的目标与说明，例如二级导航收起时指向展开按钮。 */
  fallback?: { target: string; description: string; placement?: TourPlacement }
}

export interface TourDefinition {
  /** 内容大改时加一，已处理旧版本的用户会再看到一次。 */
  version: number
  steps: TourStep[]
}

const at = (name: string) => `[data-tour="${name}"]`

export const TOURS: Record<TourId, TourDefinition> = {
  welcome: {
    version: 4,
    steps: [
      { title: '欢迎来到工作中台', description: '接下来用 1 分钟带你认识首页和主要入口，随时可以按 Esc 退出。' },
      { target: at('shell-modules'), placement: 'right-start', title: '功能模块', description: '在首页、工作台、仪表板、我的工时和我的工作之间切换；管理员还可进入团队、公司管理与运维。切换时顶部细条表示页面主要内容仍在加载，完成后会自动消失。', since: 4 },
      { target: at('home-jumps'), placement: 'bottom', title: '快捷入口', description: '直达管理项目、收件箱，或开始计时、记录工时；这里还会按你的角色显示仪表板、团队视图和管理入口。' },
      { target: at('home-tasks'), placement: 'right-start', title: '我的工作项', description: '分配给你、进行中和待开始的工作项都在这里，逾期会标红；点击即可打开所在项目。' },
      { target: at('home-calendar'), placement: 'left-start', title: '工时日历', description: '本月每天记录的工时，达到当天标准工时的日期颜色最深；“查看明细”进入我的工时。', since: 2 },
      { target: at('timer-launcher'), placement: 'top-end', title: '开始工作', description: '随时从这里选择工作项开始计时，可以同时计时多项；计时中这里显示已用时长。', since: 2 },
      { target: at('topbar-inbox'), placement: 'bottom-end', title: '收件箱', description: '有人 @你、评论或给你指派工作项时，这里会提醒。' },
      { target: at('topbar-help'), placement: 'bottom-end', title: '帮助', description: '打开当前页面的帮助、快速开始和常见问题；帮助中心不登录也能访问。', since: 2 },
      { target: at('topbar-tour'), placement: 'bottom-end', title: '查看本页引导', description: '随时点这里重看当前页面的引导；没有引导的页面按钮会变灰。', since: 2 },
      { target: at('topbar-preferences'), placement: 'bottom-end', title: '偏好设置', description: '主题、界面密度等个人偏好都在这里；桌面端还能设置悬浮计时、小窗固定和全局快捷键。新版客户端的托盘右键菜单在启动和断网时也可用，可从中打开诊断或退出。', since: 2 },
      { target: at('home-projects'), placement: 'left-start', title: '从项目开始', description: '结束导览后，点击任一项目进入工作项表格，我们会继续介绍工作项的用法。' },
    ],
  },
  'project-work-items': {
    version: 5,
    steps: [
      { target: at('project-title'), placement: 'bottom-start', title: '项目信息', description: '点击项目名查看负责人和创建时间。' },
      { target: at('project-sections'), placement: 'bottom-end', title: '项目菜单', description: '在工作项、统计、成员、动态和设置之间切换，设置本项目的通知提醒；负责人和公司管理员可以结束或归档项目，成员可以退出项目。', since: 5 },
      { target: at('work-item-views'), placement: 'bottom-start', title: '表格与看板', description: '表格适合批量编辑；在看板中拖动卡片即可推进状态，点击卡片上的标签直接修改字段，列头的 + 可在该状态下新建。' },
      { target: at('work-item-toolbar'), placement: 'bottom-start', title: '工具栏', description: '「新增工作项」会在项目手动顺序的顶部插入一行，可直接改名或继续新增，右侧 ▾ 可导入 Excel/CSV，隐藏已完成项时也能按成员姓名匹配处理人。导入前可预览重复处理和父项关系，提交失败会保留映射、预览和诊断信息。搜索和筛选也会匹配子工作项并展开父项。用「隐藏」勾选要显示的列，用「隐藏已完成」右侧 ▾ 按名称和色点选择哪些状态算已完成。表格可置灰或隐藏这些工作项，看板会隐藏对应列。这些视图设置只影响你自己。这里也可以排序、分组或恢复已归档的工作项。', since: 3 },
      { target: at('work-item-table'), placement: 'top', title: '直接在表格里编辑', description: '点击状态、处理人、截止日期等单元格即可修改；勾选多行后，底部会出现批量操作栏。表格会自动补齐首屏内容，向下滚动可继续加载工作项。' },
      {
        target: at('work-item-row-drag'),
        placement: 'right',
        title: '拖动调整行顺序',
        description: '按住工作项名称或左侧勾选列上下拖动，可以调整工作项在项目中的顺序，所有成员看到同一顺序。表格按列排序时，需要先清除排序。',
        since: 4,
        fallback: { target: at('work-item-table'), placement: 'top', description: '有工作项后，按住名称或左侧勾选列上下拖动即可调整顺序；表格按列排序时，需要先清除排序。' },
      },
      { target: at('work-item-quick-add'), placement: 'top-start', title: '快速添加', description: '输入名称按 Enter 创建，Shift+Enter 创建后继续添加下一条；分组时每组底部都可以添加。', since: 2 },
      { target: at('work-item-discussion'), placement: 'right', title: '讨论与详情', description: '点这里打开协作讨论，发表更新、@同事或上传附件。切到「详情」后，点「添加描述」插画可以开始编写；「动态」里可以查看修改记录。' },
      { target: at('work-item-timer'), placement: 'left', title: '时长追踪', description: '点击时长打开计时日志，选择「手动添加时长记录」可补记；确认起止时间后，点击「添加记录」保存。所选时段有记录时会列出明细。开启计时器后也可用播放按钮计时，多项同时计时会均分时长。', since: 2 },
      { target: at('work-item-column-header'), placement: 'bottom', title: '列头菜单', description: '列头菜单可排序、隐藏列；表头最右侧的“+”可添加跨项目连接列。' },
      {
        target: at('work-item-column-drag'),
        placement: 'bottom',
        title: '拖动调整列位置',
        description: '按住列头左右拖动可以调整列的位置，拖动列头右边缘可以调整列宽；工作项名称列固定在最左。列的顺序和宽度保存在当前浏览器，只影响你自己。',
        since: 4,
      },
    ],
  },
  'my-work': {
    version: 3,
    steps: [
      { target: at('my-work-projects'), placement: 'bottom-start', title: '按项目查看我的工作', description: '分配给你、尚未完成的工作项按项目分组，是否完成沿用你在各项目表格中的完成设置。点击项目标题折叠；表格里可直接改名、改状态和其他字段，每个分组底部的「新建工作项」打开新建窗口，处理人默认是你，并预填所在分组的取值。' },
      { target: at('my-work-view'), placement: 'bottom-end', title: '视图选项', description: '在状态、日期、优先级和类别视图之间切换，所有项目下的工作项会同时按所选字段分组。', since: 2 },
      { target: at('my-work-columns'), placement: 'bottom-end', title: '全页列布局', description: '所有项目共用底部横向滚动条。列设置控制全页显隐及主表、子项的冻结范围；调整列宽、顺序和折叠状态也会同步。这里保留单项编辑与行菜单，批量操作请进入项目页。', since: 3 },
      { title: '工作项详情', description: '点击名称旁的详情按钮打开工作项。左侧可以编辑字段，右侧可以查看详情、协作讨论与动态。' },
      { target: at('my-work-refresh'), placement: 'bottom-end', title: '刷新', description: '在其他页面或窗口修改后，点这里重新加载。' },
    ],
  },
  workspace: {
    version: 3,
    steps: [
      { target: at('context-nav'), placement: 'right-start', title: '工作台导航', description: '进入项目后的「当前项目」入口，以及管理项目、归档项目和你参与的项目列表；项目较多时列表在菜单内纵向滚动，长名称省略显示，悬停可查看全名。窗口较矮时点右下角导航按钮打开完整菜单抽屉。鼠标移到项目上点星标可以置顶，「…」弹出更多项目。「项目」右侧的 + 可以直接创建项目，顶部的搜索按钮可以快速查找项目。仪表板和我的工时已移到最左侧模块栏。', since: 3,
        fallback: { target: at('context-nav-expand'), placement: 'right-start', description: '点这里展开工作台菜单：管理项目、归档项目和你参与的项目都在里面。' } },
      { target: at('project-catalog-tabs'), placement: 'bottom-start', title: '最近与内容', description: '打开工作台时默认显示“最近”：你最近打开的项目，可置顶常用项目；“内容”是全部项目目录。' },
      { target: at('project-filter'), placement: 'bottom', title: '搜索与筛选', description: '按名称或编码搜索，按项目状态、最后修改时间、负责人和你的角色筛选。' },
      { target: at('project-create'), placement: 'bottom-end', title: '创建项目', description: '新建一个项目，开始组织工作项与成员。' },
    ],
  },
  dashboards: {
    version: 1,
    steps: [
      { target: at('dashboard-tabs'), placement: 'bottom-start', title: '仪表板标签', description: '在标签之间切换你的仪表板；点“+”新建自己的仪表板。' },
      { target: at('dashboard-add-widget'), placement: 'bottom-start', title: '添加组件', description: '添加图表、表格等组件，拖动即可调整布局，修改会自动保存。' },
      { target: at('dashboard-projects'), placement: 'bottom', title: '连接项目', description: '选择这个仪表板要统计的项目范围。' },
      { target: at('dashboard-filters'), placement: 'bottom', title: '筛选', description: '按处理人、状态等条件过滤所有组件的数据。' },
      { target: at('dashboard-actions'), placement: 'bottom-end', title: '刷新与导出', description: '刷新数据、导出 PDF；更多菜单可重命名、复制或恢复默认布局。' },
    ],
  },
  inbox: {
    version: 1,
    steps: [
      { target: at('context-nav'), placement: 'right-start', title: '通知分类', description: '按未读、全部、@我、评论与回复、指派给我、项目动态和已归档查看通知。',
        fallback: { target: at('context-nav-expand'), placement: 'right-start', description: '点这里展开收件箱分类：未读、全部、@我、评论与回复、指派给我、项目动态和已归档。' } },
      { target: at('inbox-list'), placement: 'top', title: '通知列表', description: '点击通知直接打开相关工作项。' },
      { target: at('inbox-read-all'), placement: 'bottom-end', title: '全部标为已读', description: '一键清空当前分类的未读通知。' },
    ],
  },
  company: {
    version: 3,
    steps: [
      { target: at('context-nav'), placement: 'right-start', title: '公司管理', description: '概览、项目、成员与角色、活动日志、同步运行、定时任务和工作日历都在这里切换。', since: 3,
        fallback: { target: at('context-nav-expand'), placement: 'right-start', description: '点这里展开公司管理菜单，在概览、项目、成员与角色、活动日志、同步运行、定时任务和工作日历之间切换。' } },
      { target: at('company-profile'), placement: 'bottom', title: '公司信息', description: '公司名称与企微 Corp ID，可在此修改公司名称。' },
      { target: at('company-entries'), placement: 'bottom', title: '管理入口', description: '从这里直达各管理页面，卡片上显示关键状态。' },
      { target: at('company-integrations'), placement: 'top', title: '企业微信集成', description: '查看企微登录与通讯录同步的配置和最近运行状态。' },
    ],
  },
  'my-time': {
    version: 1,
    steps: [
      { target: at('my-time-stats'), placement: 'bottom-start', title: '本月概览', description: '这四张卡片分别显示本月合计、日均、记录天数和今日用时；并行计时按项数平均计入。' },
      { target: at('my-time-calendar'), placement: 'top', title: '工时月历', description: '每格是当天合计，色条按项目区分；悬停查看工作项明细，点击日期打开当天时间线。' },
      { target: at('time-preferences'), placement: 'bottom-end', title: '计时偏好', description: '计时器默认关闭；在这里开启计时器、设置上班时间。未开启时，可以在当天时间线里手动补录。' },
    ],
  },
  'my-day': {
    version: 1,
    steps: [
      { target: at('day-header'), placement: 'bottom-start', title: '切换日期', description: '用箭头或键盘 ← → 切换日期，右侧显示当天已记录的合计。' },
      { target: at('day-shelf'), placement: 'right-start', title: '工作项侧栏', description: '搜索工作项，或按“最近与我的 / 全部”、“分配给我”和项目筛选；出差、学习、商务、会议在“通用工时”一节，只筛选一个项目时会记到该项目。把它们拖到右侧时间线，或点“+”按时长排入空白。' },
      { target: at('day-timeline'), placement: 'left-start', title: '时间线', description: '在空白处拖选时段补录（最短 15 分钟），拖动卡片调整时段，点击卡片编辑或删除；悬停卡片可看完整标题。' },
    ],
  },
  team: {
    version: 3,
    steps: [
      { target: at('context-nav'), placement: 'right-start', title: '团队视图', description: '在成员工时、项目工时、加班统计和成员当前任务之间切换。',
        fallback: { target: at('context-nav-expand'), placement: 'right-start', description: '点这里展开团队视图菜单，在成员工时、项目工时、加班统计和成员当前任务之间切换。' } },
      { target: at('team-period'), placement: 'bottom-start', title: '统计周期', description: '按周、月或季度查看，用左右箭头切换周期。' },
      { target: at('team-grid'), placement: 'top', title: '成员工时表', description: '每行一位可见成员、每列一天。勾选成员后可以只导出所选。' },
      { target: at('team-export'), placement: 'bottom-end', title: '筛选、导出与迁入工时', description: '隐藏没有工时的成员，把当前表格导出为 Excel，或点“迁入工时”导入原平台的历史工时。', since: 2 },
      { target: at('team-hidden-members'), placement: 'bottom-end', title: '共享隐藏成员', description: '勾选并保存后，这些成员的工时会从成员工时、加班统计和项目工时的表格、合计及 Excel 中移除。', since: 3 },
    ],
  },
  'work-calendar': {
    version: 1,
    steps: [
      { target: at('work-calendar-year'), placement: 'bottom-start', title: '年度工作日历', description: '按年查看工作日、休息日和调休，它决定标准工时与加班统计。' },
      { target: at('work-calendar-import'), placement: 'bottom-end', title: '导入 Excel', description: '按模板导入节假日与调休，检查无误后点击保存才会生效。' },
      { target: at('work-hours-threshold'), placement: 'top', title: '工时异常提醒', description: '成员单日工时超过阈值时提醒公司管理员；执行时间和启用在“定时任务”中设置。' },
    ],
  },
}

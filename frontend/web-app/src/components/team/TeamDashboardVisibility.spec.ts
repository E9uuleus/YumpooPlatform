import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountStatus, EmploymentStatus, ErrorCode, ResponseError, TimeCategory, type TeamTimesheet, type TeamTimesheetViewSettings } from '@yumpoo/api-client'
import ExcelJS from 'exceljs'
import TeamDashboard from './TeamDashboard.vue'
import { toApiDate, type TeamView } from './teamDashboardModel'

const api = vi.hoisted(() => ({
  getTeamDashboardOptions: vi.fn(), queryTeamTimesheetRaw: vi.fn(), queryTeamWorkload: vi.fn(),
  getTeamTimesheetViewSettings: vi.fn(), updateTeamTimesheetViewSettings: vi.fn(),
  listMembers: vi.fn(), getMember: vi.fn(), saveExportFile: vi.fn(),
}))
vi.mock('../../api/client', () => ({ teamDashboardApi: api, identityAdministrationApi: api }))
vi.mock('../../composables/useSession', () => ({ useSession: () => ({ authentication: { value: undefined } }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }), useRoute: () => ({ query: {} }) }))
vi.mock('../dashboard/exportFile', async importOriginal => ({
  ...await importOriginal<typeof import('../dashboard/exportFile')>(),
  saveExportFile: api.saveExportFile,
}))

const users = [
  { userId: 'visible', displayName: '王晨', active: true, employmentStatus: EmploymentStatus.Active, accountStatus: AccountStatus.Enabled },
  { userId: 'hidden', displayName: '李宁', active: false, employmentStatus: EmploymentStatus.Left, accountStatus: AccountStatus.Disabled },
]
const hour = 3_600_000
const monday = toApiDate('2026-10-05'), saturday = toApiDate('2026-10-10')
const workItems = [
  { id: 'w1', projectId: 'p1', projectName: '客户门户', itemNo: 'P-1', title: '客户门户工作项' },
  { id: 'w2', projectId: 'p2', projectName: '移动端', itemNo: 'M-1', title: '移动端工作项' },
]
const base: TeamTimesheet = {
  from: monday, to: toApiDate('2026-10-11'), timezone: 'Asia/Shanghai', asOf: monday, days: [],
  members: users, workItems,
  entries: [
    { userId: 'visible', workItemId: 'w1', date: saturday, durationMs: 2 * hour },
    { userId: 'hidden', workItemId: 'w1', date: saturday, durationMs: 4 * hour, migratedDurationMs: 4 * hour },
    { userId: 'hidden', workItemId: 'w2', date: monday, durationMs: 2 * hour },
  ],
  categoryEntries: [
    { userId: 'visible', timeCategory: TimeCategory.Meeting, projectId: 'p1', projectName: '客户门户', date: monday, durationMs: hour },
    { userId: 'hidden', timeCategory: TimeCategory.Meeting, projectId: 'p1', projectName: '客户门户', date: monday, durationMs: hour },
    { userId: 'hidden', timeCategory: TimeCategory.Learning, projectId: null, projectName: null, date: monday, durationMs: hour },
  ],
}
let settings: TeamTimesheetViewSettings
let page: ReturnType<typeof mount<typeof TeamDashboard>>

async function openPage(view: TeamView = 'TIMESHEET') {
  page = mount(TeamDashboard, { props: { view }, global: { stubs: {
    teleport: true, DayBreakdownPopover: true, TeamWorkload: true,
    YpAssignee: { props: ['displayName'], template: '<span>{{ displayName }}</span>' },
  }, directives: { loading: () => undefined } } })
  await flushPromises()
}

const button = (label: string) => page.findAll('button').find(item => item.text() === label)!
async function chooseHiddenMember() {
  await page.get('[data-tour="team-hidden-members"]').trigger('click')
  await vi.waitFor(() => expect(page.findAll('.team-hidden-members__row')).toHaveLength(2))
  const member = page.findAll('.team-hidden-members__row').find(row => row.text().includes('李宁'))!
  await member.get('input[type=checkbox]').setValue(true)
}

beforeEach(() => {
  vi.resetAllMocks()
  settings = { etag: '"0"', hiddenUserIds: new Set() }
  api.getTeamDashboardOptions.mockResolvedValue({ members: users.filter(user => user.active), projects: [], timezone: 'Asia/Shanghai' })
  api.queryTeamTimesheetRaw.mockImplementation(async () => {
    const { etag, hiddenUserIds } = settings
    const visible = (entry: { userId: string }) => !hiddenUserIds.has(entry.userId)
    return {
      raw: { headers: new Headers({ 'X-Timesheet-Visibility-ETag': etag, 'X-Timesheet-Hidden-Member-Count': String(hiddenUserIds.size) }) },
      value: async () => ({
        ...base, members: base.members.filter(visible), entries: base.entries.filter(visible), categoryEntries: base.categoryEntries?.filter(visible),
      }),
    }
  })
  api.queryTeamWorkload.mockResolvedValue({ members: [], unassigned: {}, asOf: monday, today: monday })
  api.getTeamTimesheetViewSettings.mockImplementation(async () => settings)
  api.updateTeamTimesheetViewSettings.mockImplementation(async request => {
    const version = Number(settings.etag.slice(1, -1)) + 1
    settings = { etag: `"${version}"`, hiddenUserIds: request.teamTimesheetViewSettingsUpdate.hiddenUserIds }
    return settings
  })
  api.listMembers.mockResolvedValue({ items: users, totalElements: users.length })
  api.getMember.mockImplementation(async ({ userId }) => users.find(user => user.userId === userId))
  api.saveExportFile.mockResolvedValue(true)
})

afterEach(() => page?.unmount())

describe('团队工时报表共享隐藏成员', () => {
  it('三个入口使用同一设置，并以过滤后的报表生成三种 Excel', async () => {
    await openPage()
    await chooseHiddenMember()
    await button('保存共享设置').trigger('click')
    await flushPromises()
    expect(api.updateTeamTimesheetViewSettings).toHaveBeenCalledWith(expect.objectContaining({
      ifMatch: '"0"', teamTimesheetViewSettingsUpdate: { hiddenUserIds: new Set(['hidden']) },
    }))

    const reports = [
      { view: 'TIMESHEET', section: '成员工时', sheet: '工时汇总', total: 3 },
      { view: 'OVERTIME', section: '加班统计', sheet: '工时汇总', total: 2 },
      { view: 'PROJECTS', section: '项目工时', sheet: '项目工时', total: 3 },
    ] as const
    for (const [index, report] of reports.entries()) {
      await page.setProps({ view: report.view })
      await flushPromises()
      expect(page.findAll('[data-tour="team-hidden-members"]')).toHaveLength(1)
      expect(page.get('[data-tour="team-hidden-members"]').text()).toBe('隐藏成员（1）')
      const section = page.get(`section[aria-label="${report.section}"]`)
      expect(section.get('tbody').text()).not.toContain('李宁')
      expect(section.get('tfoot .team-sticky--total').text()).toBe(String(report.total))
      const exportButton = section.findAll('button').find(item => item.text() === '导出 Excel')!
      await exportButton.trigger('click')
      await vi.waitFor(() => expect(api.saveExportFile).toHaveBeenCalledTimes(index + 1))
      const file = api.saveExportFile.mock.calls[index]![0] as Blob
      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.load(await file.arrayBuffer())
      const summary = workbook.getWorksheet(report.sheet)!
      expect(summary.lastRow?.getCell(3).value).toBe(report.total)
      expect(JSON.stringify(workbook.worksheets.map(worksheet => worksheet.getSheetValues()))).not.toContain('李宁')
      if (report.view === 'PROJECTS') {
        expect(JSON.stringify(summary.getSheetValues())).not.toMatch(/移动端|未关联项目/)
        expect(summary.getCell('B6').value).toBe('会议')
        expect(summary.getCell('C6').value).toBe(1)
      } else {
        expect(workbook.getWorksheet('工时明细')?.getCell('A2').value).toBe('王晨')
      }
    }
  })

  it('导出前检测到名单更新时，先刷新报表并暂停本次导出', async () => {
    await openPage('PROJECTS')
    settings = { etag: '"1"', hiddenUserIds: new Set(['hidden']) }
    const exporter = page.get('.team-view--projects').findAll('button').find(item => item.text() === '导出 Excel')!
    await exporter.trigger('click')
    await flushPromises()
    expect(api.saveExportFile).not.toHaveBeenCalled()
    expect(api.queryTeamTimesheetRaw).toHaveBeenCalledTimes(2)
    expect(page.get('.team-view--projects tfoot .team-sticky--total').text()).toBe('3')
  })

  it('保留 412 冲突时的本次草稿，等待管理员复核并保存', async () => {
    await openPage()
    await chooseHiddenMember()
    api.updateTeamTimesheetViewSettings.mockImplementationOnce(async () => {
      settings = { etag: '"1"', hiddenUserIds: new Set(['visible']) }
      throw new ResponseError(new Response(JSON.stringify({
        code: ErrorCode.VersionConflict, message: '版本冲突', requestId: 'conflict', retryable: false, fieldErrors: [], details: {},
      }), { status: 412 }), 'version conflict')
    })
    await button('保存共享设置').trigger('click')
    await vi.waitFor(() => expect(page.text()).toContain('已选隐藏 2 位成员'))
    expect(api.updateTeamTimesheetViewSettings).toHaveBeenCalledTimes(1)
    await button('保存共享设置').trigger('click')
    await flushPromises()
    expect(api.updateTeamTimesheetViewSettings).toHaveBeenLastCalledWith(expect.objectContaining({
      ifMatch: '"1"', teamTimesheetViewSettingsUpdate: { hiddenUserIds: new Set(['visible', 'hidden']) },
    }))
    expect(page.get('[data-tour="team-hidden-members"]').text()).toBe('隐藏成员（2）')
  })
})

import { usePageLoad } from '../../brand/page-progress'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { readCsrfToken, type TeamDashboardOptions, type TeamMemberTask, type TeamTimesheet, type TeamTimesheetViewSettings, type TeamWorkload } from '@yumpoo/api-client'
import { teamDashboardApi } from '../../api/client'
import { problemMessage, toApiProblem } from '../../api/problems'
import { useSession } from '../../composables/useSession'
import { periodFor, todayIn, toApiDate, type Period } from './teamDashboardModel'

export interface MemberTasks { items: TeamMemberTask[]; total: number; loading: boolean; error: string }

export function useTeamDashboard() {
  const pageLoad = usePageLoad()
  const session = useSession()
  const route = useRoute()
  const linkedDate = () => typeof route.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(route.query.date) ? route.query.date : undefined
  const timezone = computed(() => options.value?.timezone ?? session.authentication.value?.company.timezone ?? 'Asia/Shanghai')
  const options = ref<TeamDashboardOptions>(), optionsError = ref('')
  const period = ref<Period>(periodFor('WEEK', linkedDate() ?? todayIn(session.authentication.value?.company.timezone ?? 'Asia/Shanghai')))
  watch(() => route.query.date, () => { const date = linkedDate(); if (date) period.value = periodFor(period.value.kind, date) })
  const report = shallowRef<{ sheet: TeamTimesheet; visibilityEtag: string }>()
  const timesheet = computed(() => report.value?.sheet)
  const visibilityEtag = computed(() => report.value?.visibilityEtag)
  const hiddenMemberCount = ref(0), timesheetLoading = ref(false), timesheetError = ref('')
  const workload = ref<TeamWorkload>(), workloadLoading = ref(false), workloadError = ref('')
  const tasks = ref(new Map<string, MemberTasks>())
  let timesheetToken = 0, workloadToken = 0
  const csrf = () => readCsrfToken() || ''
  const message = async (reason: unknown) => problemMessage(await toApiProblem(reason))

  async function loadOptions() {
    optionsError.value = ''
    try { options.value = await teamDashboardApi.getTeamDashboardOptions() } catch (reason) { optionsError.value = await message(reason) }
  }
  async function loadTimesheet(invalidate = false) {
    const token = ++timesheetToken; timesheetLoading.value = true; timesheetError.value = ''
    if (invalidate) report.value = undefined
    try {
      const response = await teamDashboardApi.queryTeamTimesheetRaw({ xXSRFTOKEN: csrf(), teamTimesheetQuery: {
        from: toApiDate(period.value.from), to: toApiDate(period.value.to), projectIds: new Set(), userIds: new Set() } })
      const etag = response.raw.headers.get('X-Timesheet-Visibility-ETag')
      const count = response.raw.headers.get('X-Timesheet-Hidden-Member-Count')
      if (!etag || count === null || !/^\d+$/.test(count)) {
        if (token === timesheetToken) timesheetError.value = '无法读取工时报表的共享设置版本，请刷新后重试'
        return
      }
      const sheet = await response.value()
      if (token !== timesheetToken) return
      report.value = { sheet, visibilityEtag: etag }
      hiddenMemberCount.value = Number(count)
    } catch (reason) {
      const detail = await message(reason)
      if (token === timesheetToken) timesheetError.value = detail
    }
    finally { if (token === timesheetToken) timesheetLoading.value = false }
  }

  function syncVisibility(settings: TeamTimesheetViewSettings) {
    if (report.value?.visibilityEtag === settings.etag) return
    hiddenMemberCount.value = settings.hiddenUserIds.size
    void loadTimesheet(true)
  }

  async function confirmTimesheetExport(sheet: TeamTimesheet) {
    const snapshot = report.value
    const token = timesheetToken
    if (!snapshot || snapshot.sheet !== sheet || timesheetLoading.value || timesheetError.value) return false
    try {
      const settings = await teamDashboardApi.getTeamTimesheetViewSettings()
      if (token !== timesheetToken || timesheetError.value) return false
      if (settings.etag === snapshot.visibilityEtag) return true
      syncVisibility(settings)
      ElMessage.warning('共享设置已更新，请确认导出范围后重试')
    } catch (reason) {
      const detail = await message(reason)
      if (token === timesheetToken) timesheetError.value = `无法确认共享设置。请刷新后再导出。${detail}`
    }
    return false
  }
  async function loadWorkload() {
    const token = ++workloadToken; workloadLoading.value = true; workloadError.value = ''
    try {
      const result = await teamDashboardApi.queryTeamWorkload({ xXSRFTOKEN: csrf(), teamWorkloadQuery: { projectIds: new Set(), userIds: new Set() } })
      if (token === workloadToken) { tasks.value = new Map(); workload.value = result }
    } catch (reason) { if (token === workloadToken) workloadError.value = await message(reason) }
    finally { if (token === workloadToken) workloadLoading.value = false }
  }
  /** `key` is the member id, or `''` for unassigned work. */
  async function loadTasks(key: string, append = false) {
    const current = tasks.value.get(key), token = workloadToken
    if (current?.loading) return
    const state: MemberTasks = { items: append ? current?.items ?? [] : [], total: current?.total ?? 0, loading: true, error: '' }
    tasks.value = new Map(tasks.value).set(key, state)
    try {
      const page = await teamDashboardApi.queryTeamMemberTasks({ xXSRFTOKEN: csrf(), teamMemberTasksQuery: {
        userId: key || null, projectIds: new Set(), offset: state.items.length, limit: 50 } })
      if (token !== workloadToken) return
      tasks.value = new Map(tasks.value).set(key, { items: [...state.items, ...page.items], total: page.totalElements, loading: false, error: '' })
    } catch (reason) {
      if (token === workloadToken) tasks.value = new Map(tasks.value).set(key, { ...state, loading: false, error: await message(reason) })
    }
  }
  function refresh() { void loadOptions(); void loadTimesheet(); void loadWorkload() }

  watch(period, () => void pageLoad.track(loadTimesheet))
  onBeforeUnmount(() => { ++timesheetToken; ++workloadToken })
  void pageLoad.track(() => Promise.all([loadOptions(), loadTimesheet(), loadWorkload()]))

  return { options, optionsError, timezone, period, timesheet, timesheetLoading, timesheetError, visibilityEtag, hiddenMemberCount,
    workload, workloadLoading, workloadError, tasks, loadTimesheet, loadWorkload, loadTasks, syncVisibility, confirmTimesheetExport, refresh }
}

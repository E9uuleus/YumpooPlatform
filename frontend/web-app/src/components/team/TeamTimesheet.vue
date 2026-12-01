<script setup lang="ts">
import YpSkeleton from '../yp/YpSkeleton.vue'
import YpNotice from '../yp/YpNotice.vue'
import { computed, nextTick, onBeforeUnmount, onUpdated, ref, watch } from 'vue'
import { ElButton, ElCheckbox, ElMessage } from 'element-plus'
import { Download, Upload } from '@element-plus/icons-vue'
import { useRouter } from 'vue-router'
import type { TeamTimesheet } from '@yumpoo/api-client'
import DayBreakdownPopover from './DayBreakdownPopover.vue'
import TeamHiddenMembersButton from './TeamHiddenMembersButton.vue'
import TeamPeriodPicker from './TeamPeriodPicker.vue'
import YpAssignee from '../yp/YpAssignee.vue'
import { formatTimestamp } from '../../design-system/dates'
import { exportFileName, saveExportFile, XLSX_TYPE } from '../dashboard/exportFile'
import { MIGRATED_BADGE, MIGRATED_LEGEND } from '../timer/timeCategories'
import { buildTimesheet, dayBreakdown, heatMix, migratedDays, restrictTimesheet, timesheetColors, shortHours, timesheetColumns, todayIn, weekday,
  type Period, type TimesheetRow } from './teamDashboardModel'
import { staggerIn, useTweenedNumber, type StaggerFrom } from './teamMotion'

const props = defineProps<{
  sheet?: TeamTimesheet | undefined
  loading: boolean
  error: string
  timezone: string
  overtime?: boolean
  showVisibility?: boolean
  hiddenMemberCount: number
  visibilityEtag?: string | undefined
  confirmExport: (sheet: TeamTimesheet) => Promise<boolean>
}>()
const period = defineModel<Period>('period', { required: true })
const emit = defineEmits<{ retry: []; editVisibility: [] }>()
const router = useRouter()
const hideEmpty = ref(false), exporting = ref(false)
const picker = ref<InstanceType<typeof TeamPeriodPicker>>()
const grid = ref<HTMLTableElement>(), sheetBox = ref<HTMLElement>(), selected = ref(new Set<string>()), sortTotal = ref<'desc' | 'asc'>()
const active = ref<{ row: TimesheetRow; day: string; anchor: HTMLElement }>()
const columns = computed(() => props.sheet ? timesheetColumns(props.sheet, props.overtime) : [])
const days = computed(() => columns.value.map(column => column.day))
const fullModel = computed(() => props.sheet ? buildTimesheet(props.sheet) : { rows: [], dayTotals: {}, totalMs: 0 })
const model = computed(() => props.overtime ? restrictTimesheet(fullModel.value, days.value) : fullModel.value)
const noVisibleMembers = computed(() => props.hiddenMemberCount > 0 && !model.value.rows.length)
const canExport = computed(() => Boolean(props.sheet && !props.loading && !props.error && days.value.length && !noVisibleMembers.value))
const holidayMs = computed(() => columns.value.filter(column => column.holiday).reduce((sum, column) => sum + (model.value.dayTotals[column.day] ?? 0), 0))
const today = computed(() => todayIn(props.timezone))
const colors = computed(() => timesheetColors(props.sheet))
const migrated = computed(() => new Map(model.value.rows.map(row => [row.key, migratedDays(row)])))
const hasMigrated = computed(() => [...migrated.value.values()].some(days => Object.keys(days).length > 0))
const migratedMs = (row: TimesheetRow, day: string) => migrated.value.get(row.key)?.[day] ?? 0
const rows = computed(() => {
  const visible = hideEmpty.value ? model.value.rows.filter(row => row.totalMs > 0) : model.value.rows
  if (!sortTotal.value) return visible
  const sign = sortTotal.value === 'desc' ? -1 : 1
  return [...visible].sort((a, b) => sign * (a.totalMs - b.totalMs))
})
const checkedRows = computed(() => rows.value.filter(row => selected.value.has(row.userId)))
const allChecked = computed(() => rows.value.length > 0 && checkedRows.value.length === rows.value.length)
const breakdown = computed(() => active.value ? dayBreakdown(active.value.row, active.value.day) : [])
const membersWithTime = computed(() => model.value.rows.filter(row => row.totalMs > 0).length)
const shownTotalMs = useTweenedNumber(() => model.value.totalMs), shownMembers = useTweenedNumber(() => membersWithTime.value)

// Rows slide in from the side the user paged towards once the next sheet arrives.
let enterFrom: StaggerFrom = 'up'
function setEnterDirection(direction: -1 | 1) { enterFrom = direction < 0 ? 'left' : 'right' }
function heat(ms: number) {
  const mix = heatMix(ms)
  return { background: `color-mix(in srgb, var(--yp-label-bright-blue) ${mix}%, transparent)` }
}
function toggleAll(checked: boolean) { selected.value = new Set(checked ? rows.value.map(row => row.userId) : []) }
function toggleRow(userId: string, checked: boolean) {
  const next = new Set(selected.value)
  if (checked) next.add(userId)
  else next.delete(userId)
  selected.value = next
}
function openHoursImport() { void router.push({ name: 'team-hours-import' }) }
function cycleSort(){ sortTotal.value = !sortTotal.value ? 'desc' : sortTotal.value === 'desc' ? 'asc' : undefined }
// Column hover is painted on the DOM instead of through reactive state, so crossing columns does not re-render every cell.
let hoverDay: string | undefined
function paintHoverDay() {
  grid.value?.querySelectorAll('.is-col-hover').forEach(cell => cell.classList.remove('is-col-hover'))
  if (hoverDay) grid.value?.querySelectorAll(`[data-day="${hoverDay}"]`).forEach(cell => cell.classList.add('is-col-hover'))
}
function setHoverDay(day: string | undefined) {
  if (day === hoverDay) return
  hoverDay = day
  paintHoverDay()
}
function trackDay(event: MouseEvent) { setHoverDay((event.target as Element).closest<HTMLElement>('[data-day]')?.dataset.day) }
onUpdated(paintHoverDay)
function openDay(row: TimesheetRow, day: string, event: MouseEvent) {
  const anchor = event.currentTarget as HTMLElement
  active.value = active.value?.anchor === anchor ? undefined : { row, day, anchor }
}
const isActive = (row: TimesheetRow, day: string) => active.value?.row.key === row.key && active.value.day === day
function closeDayOnOutside(event: PointerEvent) {
  const target = event.target
  if (target instanceof Element && (active.value?.anchor.contains(target) || target.closest('.day-breakdown-popover'))) return
  active.value = undefined
}
function closeDayOnEscape(event: KeyboardEvent) { if (event.key === 'Escape') active.value = undefined }
function stopListening() {
  document.removeEventListener('pointerdown', closeDayOnOutside, true)
  document.removeEventListener('keydown', closeDayOnEscape)
}
watch(() => Boolean(active.value), open => {
  if (!open) { stopListening(); return }
  document.addEventListener('pointerdown', closeDayOnOutside, true)
  document.addEventListener('keydown', closeDayOnEscape)
})
let lastVisibilityEtag = props.visibilityEtag
watch(() => props.sheet, async sheet => {
  active.value = undefined
  if (sheet && props.visibilityEtag !== lastVisibilityEtag) {
    const visibleIds = new Set(sheet.members.map(member => member.userId))
    selected.value = new Set([...selected.value].filter(id => visibleIds.has(id)))
    lastVisibilityEtag = props.visibilityEtag
  }
  const from = enterFrom
  enterFrom = 'up'
  await nextTick()
  const bodyRows = grid.value?.querySelectorAll('tbody > tr')
  if (bodyRows && sheetBox.value) staggerIn(bodyRows, sheetBox.value, from)
})
onBeforeUnmount(stopListening)
/** The dashboard hides this view with `v-show`, which would leave teleported popovers floating over the other view. */
function closePopovers() { active.value = undefined; picker.value?.close() }
defineExpose({ closePopovers })

async function exportExcel() {
  const sheet = props.sheet, overtime = props.overtime
  if (!sheet || !canExport.value || exporting.value) return
  exporting.value = true
  try {
    if (!await props.confirmExport(sheet) || sheet !== props.sheet || overtime !== props.overtime || !canExport.value) return
    const picked = checkedRows.value, exported = picked.length ? picked : rows.value
    const exportDays = days.value, title = overtime ? '成员加班' : '成员工时'
    const emptyScope = overtime ? '有加班' : '有工时'
    const memberScopeLabel = props.hiddenMemberCount ? '当前可见成员' : '全部成员'
    const visibleScope = props.hiddenMemberCount ? `${emptyScope}的可见成员` : `${emptyScope}成员`
    const input = {
      rows: exported,
      days: exportDays,
      timezone: sheet.timezone,
      scopeLabel: '全部项目',
      title,
      nonWorkdays: new Set(columns.value.filter(column => column.rest).map(column => column.day)),
      memberScopeLabel: picked.length ? picked.map(row => row.name).join('、') : hideEmpty.value ? visibleScope : memberScopeLabel,
      exportedAt: formatTimestamp(new Date(), sheet.timezone),
    }
    const { buildTimesheetWorkbook } = await import('./teamTimesheetExcel')
    const blob = await buildTimesheetWorkbook(input)
    if (await saveExportFile(blob, exportFileName(`${title} ${exportDays[0]}至${exportDays[exportDays.length - 1]}`, 'xlsx'), XLSX_TYPE)) ElMessage.success('已导出 Excel')
  } catch (reason) { ElMessage.error(reason instanceof Error && reason.message ? reason.message : '导出失败，请重试') }
  finally { exporting.value = false }
}
</script>

<template>
  <section
    class="team-view team-view--timesheet"
    :aria-label="overtime ? '加班统计' : '成员工时'"
  >
    <div class="dashboard-toolbar team-toolbar">
      <slot name="switch" />

      <TeamPeriodPicker
        ref="picker"
        v-model:period="period"
        data-tour="team-period"
        :timezone="timezone"
        @step="setEnterDirection"
      />
      <div
        class="team-toolbar__end"
        data-tour="team-export"
      >
        <el-checkbox v-model="hideEmpty">
          {{ overtime ? '隐藏无加班成员' : '隐藏无工时成员' }}
        </el-checkbox>
        <TeamHiddenMembersButton
          v-if="showVisibility"
          :count="hiddenMemberCount"
          @click="emit('editVisibility')"
        />
        <el-button
          v-if="!overtime"
          :icon="Upload"
          text
          @click="openHoursImport"
        >
          迁入工时
        </el-button>
        <el-button
          :icon="Download"
          :loading="exporting"
          :disabled="!canExport"
          text
          @click="exportExcel"
        >
          {{ checkedRows.length ? `导出所选（${checkedRows.length}）` : '导出 Excel' }}
        </el-button>
      </div>
    </div>
    <yp-skeleton
      v-if="loading && !sheet"
      variant="table"
      :rows="6"
    />
    <div
      v-else
      v-loading="loading"
      class="team-body"
    >
      <yp-notice
        v-if="error"
        tone="danger"
      >
        {{ sheet ? `刷新失败，当前显示上次数据。${error}` : error }}

        <template #actions>
          <el-button
            text
            @click="emit('retry')"
          >
            重试
          </el-button>
        </template>
      </yp-notice>
      <p class="team-summary">
        {{ overtime ? '加班合计' : '合计' }} <strong>{{ shortHours(shownTotalMs) }}</strong> 小时<template v-if="overtime">
          （休息日 {{ shortHours(model.totalMs - holidayMs) }} · 节假日 {{ shortHours(holidayMs) }}）
        </template> · {{ overtime ? '有加班成员' : '有工时成员' }} <strong>{{ Math.round(shownMembers) }}</strong> / {{ model.rows.length }}<template v-if="sheet">
          · 统计至 {{ formatTimestamp(sheet.asOf, timezone) }}
        </template>
      </p>
      <div
        ref="sheetBox"
        class="team-sheet"
        data-tour="team-grid"
      >
        <table
          ref="grid"
          class="team-grid"
          :style="{ minWidth: `${276 + columns.length * 64}px` }"
          @mouseover="trackDay"
          @mouseleave="setHoverDay(undefined)"
        >
          <colgroup>
            <col class="team-col-check">
            <col class="team-col-name">
            <col class="team-col-total">
            <col
              v-for="column in columns"
              :key="column.day"
            >
          </colgroup>
          <thead>
            <tr>
              <th class="team-sticky team-sticky--check">
                <el-checkbox
                  :model-value="allChecked"
                  :indeterminate="checkedRows.length > 0 && !allChecked"
                  :disabled="!rows.length"
                  aria-label="选择全部成员"
                  @change="value => toggleAll(value === true)"
                />
              </th>
              <th class="team-sticky team-sticky--name">
                处理人
              </th>
              <th class="team-sticky team-sticky--total">
                <button
                  type="button"
                  class="team-sort"
                  @click="cycleSort"
                >
                  合计{{ sortTotal === 'desc' ? ' ↓' : sortTotal === 'asc' ? ' ↑' : '' }}
                </button>
              </th>
              <th
                v-for="column in columns"
                :key="column.day"
                :data-day="column.day"
                class="team-day-head"
                :class="{ 'is-weekend': column.rest, 'is-today': column.day === today, 'is-holiday': column.holiday }"
              >
                <b>{{ column.label }}</b><small>{{ column.weekday }}</small>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in overtime && !days.length ? [] : rows"
              :key="row.key"
              :class="{ 'is-selected': selected.has(row.userId) }"
            >
              <td class="team-sticky team-sticky--check">
                <el-checkbox
                  :model-value="selected.has(row.userId)"
                  :aria-label="`选择 ${row.name}`"
                  @change="value => toggleRow(row.userId, value === true)"
                />
              </td>
              <td class="team-sticky team-sticky--name">
                <span class="team-member"><YpAssignee
                  :user-id="row.userId"
                  :display-name="row.name"
                  size="table"
                  tooltip-disabled
                /><small v-if="!row.active">非在职</small></span>
              </td>
              <td class="team-sticky team-sticky--total">
                {{ shortHours(row.totalMs) }}
              </td>
              <td
                v-for="column in columns"
                :key="column.day"
                :data-day="column.day"
                :class="{ 'is-weekend': column.rest }"
              >
                <button
                  v-if="row.days[column.day]"
                  type="button"
                  class="team-chip"
                  :class="{ 'is-active': isActive(row, column.day) }"
                  :style="heat(row.days[column.day] ?? 0)"
                  :aria-label="`${row.name} ${column.day} ${shortHours(row.days[column.day] ?? 0)} 小时${migratedMs(row, column.day) ? `，含迁入工时 ${shortHours(migratedMs(row, column.day))} 小时` : ''}，查看工作项`"
                  @click="openDay(row, column.day, $event)"
                >
                  {{ shortHours(row.days[column.day] ?? 0) }}<i
                    v-if="migratedMs(row, column.day)"
                    class="team-chip__migrated"
                    aria-hidden="true"
                  >{{ MIGRATED_BADGE }}</i>
                </button>
                <span
                  v-else
                  class="team-zero"
                >0</span>
              </td>
            </tr>
            <tr v-if="(!rows.length || (overtime && !days.length)) && !loading">
              <td
                :colspan="columns.length + 3"
                class="team-empty"
              >
                <template v-if="noVisibleMembers && sheet && (!overtime || days.length)">
                  当前没有可显示的成员
                  <el-button
                    type="primary"
                    text
                    @click="emit('editVisibility')"
                  >
                    调整隐藏名单
                  </el-button>
                </template>
                <template v-else>
                  {{ overtime ? days.length ? '当前周期没有成员加班' : '当前周期没有休息日或节假日' : model.rows.length ? '当前周期没有成员记录工时' : '当前没有成员' }}
                </template>
              </td>
            </tr>
          </tbody>
          <tfoot v-if="rows.length && (!overtime || days.length)">
            <tr>
              <td class="team-sticky team-sticky--check" />
              <td class="team-sticky team-sticky--name">
                合计
              </td>
              <td class="team-sticky team-sticky--total">
                {{ shortHours(model.totalMs) }}
              </td>
              <td
                v-for="column in columns"
                :key="column.day"
                :data-day="column.day"
              >
                {{ model.dayTotals[column.day] ? shortHours(model.dayTotals[column.day] ?? 0) : '' }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p
        v-if="hasMigrated"
        class="team-note"
      >
        {{ MIGRATED_LEGEND }}
      </p>
    </div>
    <DayBreakdownPopover
      v-if="active"
      :key="`${active.row.key}:${active.day}`"
      :anchor="active.anchor"
      :title="`${active.row.name} · ${active.day.slice(5)} 周${weekday(active.day)}`"
      :total-ms="active.row.days[active.day] ?? 0"
      :projects="breakdown"
      :colors="colors"
    />
  </section>
</template>

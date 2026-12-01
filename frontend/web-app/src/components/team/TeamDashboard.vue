<script setup lang="ts">
import YpNotice from '../yp/YpNotice.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElButton } from 'element-plus'
import type { TeamTimesheet as Timesheet } from '@yumpoo/api-client'
import TeamHiddenMembersDialog from './TeamHiddenMembersDialog.vue'
import TeamTimesheet from './TeamTimesheet.vue'
import TeamProjectHours from './TeamProjectHours.vue'
import TeamWorkload from './TeamWorkload.vue'
import { type TeamView } from './teamDashboardModel'
import { useTeamDashboard } from './useTeamDashboard'

const props = defineProps<{ view: TeamView }>()
const team = useTeamDashboard()
const { options, optionsError, timezone, period, timesheet, timesheetLoading, timesheetError, hiddenMemberCount, visibilityEtag,
  workload, workloadLoading, workloadError, tasks } = team
const timesheetView = ref<InstanceType<typeof TeamTimesheet>>()
const visibilityOpen = ref(false)
const memberView = computed(() => props.view === 'TIMESHEET' || props.view === 'OVERTIME')
const loading = computed(() => timesheetLoading.value || workloadLoading.value)
const ready = computed(() => Boolean(options.value && timesheet.value && workload.value)
  && !loading.value && !optionsError.value && !timesheetError.value && !workloadError.value)

function editVisibility() {
  timesheetView.value?.closePopovers()
  visibilityOpen.value = true
}

async function confirmExport(sheet: Timesheet) {
  const view = props.view
  return await team.confirmTimesheetExport(sheet) && view === props.view
}

function refreshTimesheetOnFocus() {
  if (props.view !== 'WORKLOAD' && !timesheetLoading.value) void team.loadTimesheet()
}

watch(() => props.view, view => {
  timesheetView.value?.closePopovers()
  visibilityOpen.value = false
  if (view !== 'WORKLOAD') void team.loadTimesheet()
})
onMounted(() => window.addEventListener('focus', refreshTimesheetOnFocus))
onBeforeUnmount(() => window.removeEventListener('focus', refreshTimesheetOnFocus))
defineExpose({ refresh: team.refresh, loading, ready })
</script>

<template>
  <div class="team-dashboard">
    <yp-notice
      v-if="optionsError"
      class="team-notice"
      tone="danger"
    >
      {{ optionsError }}

      <template #actions>
        <el-button
          text
          @click="team.refresh()"
        >
          重试
        </el-button>
      </template>
    </yp-notice>
    <TeamTimesheet
      v-show="memberView"
      ref="timesheetView"
      v-model:period="period"
      :sheet="timesheet"
      :loading="timesheetLoading"
      :error="timesheetError"
      :timezone="timezone"
      :hidden-member-count="hiddenMemberCount"
      :visibility-etag="visibilityEtag"
      :show-visibility="memberView"
      :confirm-export="confirmExport"
      :overtime="props.view === 'OVERTIME'"
      @retry="team.loadTimesheet()"
      @edit-visibility="editVisibility"
    />
    <TeamProjectHours
      v-if="props.view === 'PROJECTS'"
      v-model:period="period"
      :sheet="timesheet"
      :loading="timesheetLoading"
      :error="timesheetError"
      :timezone="timezone"
      :hidden-member-count="hiddenMemberCount"
      :confirm-export="confirmExport"
      @retry="team.loadTimesheet()"
      @edit-visibility="editVisibility"
    />
    <TeamWorkload
      v-show="props.view === 'WORKLOAD'"
      :workload="workload"
      :loading="workloadLoading"
      :error="workloadError"
      :tasks="tasks"
      @retry="team.loadWorkload()"
      @load="(key, append) => team.loadTasks(key, append)"
    />
    <TeamHiddenMembersDialog
      v-model="visibilityOpen"
      :known-members="options?.members"
      @confirmed="team.syncVisibility"
    />
  </div>
</template>

<style src="./team.css" />

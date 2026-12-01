<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AccountStatus, EmploymentStatus, ErrorCode, readCsrfToken, type Member, type TeamDashboardMember, type TeamTimesheetViewSettings } from '@yumpoo/api-client'
import { Search } from '@element-plus/icons-vue'
import { ElButton, ElCheckbox, ElDialog, ElInput, ElMessage, ElTag } from 'element-plus'
import { identityAdministrationApi, teamDashboardApi } from '../../api/client'
import { isProblemCode, problemMessage, toApiProblem } from '../../api/problems'
import YpAssignee from '../yp/YpAssignee.vue'
import YpNotice from '../yp/YpNotice.vue'
import YpSkeleton from '../yp/YpSkeleton.vue'

const props = defineProps<{ knownMembers?: TeamDashboardMember[] | undefined }>()
const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ confirmed: [settings: TeamTimesheetViewSettings] }>()
const input = ref<InstanceType<typeof ElInput>>()
const current = ref<TeamTimesheetViewSettings>(), draft = ref(new Set<string>())
const loading = ref(false), saving = ref(false), settingsError = ref(''), saveError = ref('')
const query = ref(''), members = ref<Member[]>([]), directoryLoading = ref(false), directoryError = ref('')
const names = ref(new Map<string, string>())
const knownNames = computed(() => new Map(props.knownMembers?.map(member => [member.userId, member.displayName])))
const picked = computed(() => [...draft.value].map(id => ({
  id,
  name: names.value.get(id) ?? knownNames.value.get(id) ?? `历史成员（${id.slice(-8)}）`,
})))
const dirty = computed(() => Boolean(current.value && (
  draft.value.size !== current.value.hiddenUserIds.size
  || [...draft.value].some(id => !current.value?.hiddenUserIds.has(id))
)))
const pageSize = 25
let page = 0, total = 0
let dialogRequest: AbortController | undefined
let directoryRequest: AbortController | undefined

function toggle(id: string, hidden: boolean) {
  if (hidden) draft.value.add(id)
  else draft.value.delete(id)
}

async function loadSelectedNames(ids: Set<string>, signal: AbortSignal) {
  const missing = [...ids].filter(id => !names.value.has(id) && !knownNames.value.has(id))
  for (let offset = 0; offset < missing.length && !signal.aborted; offset += 6) {
    await Promise.allSettled(missing.slice(offset, offset + 6).map(async userId => {
      const member = await identityAdministrationApi.getMember({ userId }, { signal })
      if (!signal.aborted) names.value.set(userId, member.displayName)
    }))
  }
}

function accept(settings: TeamTimesheetViewSettings, selected: Set<string>, signal: AbortSignal) {
  current.value = settings
  draft.value = selected
  emit('confirmed', settings)
  void loadSelectedNames(selected, signal)
}

async function loadSettings() {
  const signal = dialogRequest?.signal
  if (!signal || signal.aborted) return
  loading.value = true
  settingsError.value = ''
  try {
    const settings = await teamDashboardApi.getTeamTimesheetViewSettings({ signal })
    if (!signal.aborted) accept(settings, new Set(settings.hiddenUserIds), signal)
  } catch (reason) {
    const detail = problemMessage(await toApiProblem(reason))
    if (!signal.aborted) settingsError.value = detail
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

async function loadMembers(append = false) {
  const signal = directoryRequest?.signal
  if (!signal || signal.aborted) return
  const next = append ? page + 1 : 0
  const name = query.value.trim()
  directoryLoading.value = true
  directoryError.value = ''
  try {
    const result = await identityAdministrationApi.listMembers({ ...(name ? { name } : {}), page: next, size: pageSize }, { signal })
    if (signal.aborted) return
    members.value = append ? [...members.value, ...result.items] : result.items
    total = result.totalElements
    page = next
    for (const member of result.items) names.value.set(member.userId, member.displayName)
  } catch (reason) {
    const detail = problemMessage(await toApiProblem(reason))
    if (!signal.aborted) directoryError.value = detail
  } finally {
    if (!signal.aborted) directoryLoading.value = false
  }
}

watch(open, (visible, _, onCleanup) => {
  if (!visible) return
  const request = new AbortController()
  dialogRequest = request
  onCleanup(() => request.abort())
  current.value = undefined
  draft.value = new Set()
  saveError.value = ''
  query.value = ''
  names.value.clear()
  void loadSettings()
})

watch([open, query], ([visible, keyword], _, onCleanup) => {
  if (!visible) return
  const request = new AbortController()
  directoryRequest = request
  members.value = []
  directoryError.value = ''
  directoryLoading.value = true
  page = total = 0
  const timer = setTimeout(() => void loadMembers(), keyword.trim() ? 180 : 0)
  onCleanup(() => { clearTimeout(timer); request.abort() })
})

async function rebase(base: TeamTimesheetViewSettings, edits: Set<string>, signal: AbortSignal) {
  try {
    const latest = await teamDashboardApi.getTeamTimesheetViewSettings({ signal })
    if (signal.aborted) return
    const merged = new Set(latest.hiddenUserIds)
    for (const id of base.hiddenUserIds) if (!edits.has(id)) merged.delete(id)
    for (const id of edits) if (!base.hiddenUserIds.has(id)) merged.add(id)
    accept(latest, merged, signal)
    saveError.value = dirty.value
      ? '其他管理员已更新名单。已保留本次勾选改动，请复核后保存。'
      : '最新名单已包含本次调整。'
  } catch (reason) {
    const detail = problemMessage(await toApiProblem(reason))
    if (!signal.aborted) saveError.value = `读取最新名单失败。请重试保存。${detail}`
  }
}

async function save() {
  const base = current.value, signal = dialogRequest?.signal
  if (!base || !signal || signal.aborted || !dirty.value || saving.value) return
  const edits = new Set(draft.value)
  saving.value = true
  saveError.value = ''
  try {
    const saved = await teamDashboardApi.updateTeamTimesheetViewSettings({
      xXSRFTOKEN: readCsrfToken() ?? '',
      ifMatch: base.etag,
      teamTimesheetViewSettingsUpdate: { hiddenUserIds: edits },
    })
    emit('confirmed', saved)
    if (!signal.aborted) open.value = false
    ElMessage.success('共享设置已保存')
  } catch (reason) {
    const problem = await toApiProblem(reason)
    if (signal.aborted) return
    if (isProblemCode(problem, ErrorCode.VersionConflict)) await rebase(base, edits, signal)
    else saveError.value = problemMessage(problem)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <el-dialog
    v-model="open"
    class="team-hidden-members-dialog"
    title="隐藏成员"
    width="min(520px, calc(100vw - 32px))"
    append-to-body
    align-center
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @opened="input?.focus()"
  >
    <div class="team-hidden-members">
      <p class="team-hidden-members__description">
        保存后，成员工时、加班统计、项目工时的表格、合计和 Excel 都只统计可见成员。本公司的管理员共用此设置。
      </p>
      <yp-notice
        v-if="settingsError"
        tone="danger"
      >
        {{ settingsError }}
        <template #actions>
          <el-button
            text
            @click="loadSettings"
          >
            重试
          </el-button>
        </template>
      </yp-notice>
      <yp-notice
        v-if="saveError"
        tone="warning"
        role="alert"
      >
        {{ saveError }}
      </yp-notice>
      <el-input
        ref="input"
        v-model="query"
        :prefix-icon="Search"
        aria-label="搜索成员姓名"
        placeholder="搜索成员姓名"
        clearable
      />
      <div class="team-hidden-members__meta">
        <span aria-live="polite">已选隐藏 {{ draft.size }} 位成员</span>
        <el-button
          text
          type="primary"
          :disabled="!draft.size || saving"
          @click="draft.clear()"
        >
          清空名单
        </el-button>
      </div>
      <div
        v-if="picked.length"
        class="team-hidden-members__picked"
      >
        <el-tag
          v-for="member in picked"
          :key="member.id"
          :closable="!saving"
          @close="toggle(member.id, false); input?.focus()"
        >
          {{ member.name }}
        </el-tag>
      </div>
      <yp-notice
        v-if="directoryError"
        tone="danger"
      >
        {{ directoryError }}
        <template #actions>
          <el-button
            text
            @click="loadMembers(members.length > 0)"
          >
            重试
          </el-button>
        </template>
      </yp-notice>
      <div
        class="team-hidden-members__list"
        :aria-busy="directoryLoading"
      >
        <yp-skeleton
          v-if="directoryLoading && !members.length"
          variant="list"
          :rows="3"
        />
        <el-checkbox
          v-for="member in members"
          :key="member.userId"
          class="team-hidden-members__row"
          :model-value="draft.has(member.userId)"
          :disabled="!current || saving"
          @change="value => toggle(member.userId, value === true)"
        >
          <YpAssignee
            :user-id="member.userId"
            :display-name="member.displayName"
            size="table"
            tooltip-disabled
          />
          <small class="team-hidden-members__identity">{{ [member.departmentSummary, member.externalUserId].filter(Boolean).join(' · ') }}</small>
          <small v-if="member.employmentStatus !== EmploymentStatus.Active">非在职</small>
          <small v-else-if="member.accountStatus !== AccountStatus.Enabled">已停用</small>
        </el-checkbox>
        <p
          v-if="!members.length && !directoryLoading && !directoryError"
          class="team-hidden-members__empty"
        >
          {{ query.trim() ? '未找到匹配成员' : '暂无成员' }}
        </p>
        <el-button
          v-if="members.length < total && !directoryError"
          text
          :loading="directoryLoading"
          @click="loadMembers(true)"
        >
          加载更多
        </el-button>
      </div>
    </div>
    <template #footer>
      <el-button
        :disabled="saving"
        @click="open = false"
      >
        取消
      </el-button>
      <el-button
        type="primary"
        :disabled="!dirty || loading"
        :loading="saving"
        @click="save"
      >
        保存共享设置
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
:global(.team-hidden-members-dialog.el-dialog) {
  padding: var(--yp-space-6);
  border-radius: var(--yp-radius-xl);
  background: var(--yp-bg-raised);
  box-shadow: var(--yp-shadow-overlay);
}
:global(.team-hidden-members-dialog .el-dialog__footer) {
  display: flex;
  justify-content: flex-end;
  padding-top: var(--yp-space-5);
}
.team-hidden-members { display: grid; gap: var(--yp-space-3); }
.team-hidden-members__description,
.team-hidden-members__empty { margin: 0; color: var(--yp-text-secondary); }
.team-hidden-members__meta { display: flex; align-items: center; justify-content: space-between; color: var(--yp-text-secondary); }
.team-hidden-members__picked { display: flex; flex-wrap: wrap; align-content: flex-start; gap: var(--yp-space-2); max-height: 100px; overflow: auto; }
.team-hidden-members__list { max-height: min(34dvh, 280px); overflow: auto; border-block: 1px solid var(--yp-border-subtle); }
.team-hidden-members__row { display: flex; margin: 0; padding: 0 var(--yp-space-2); height: 38px; border-bottom: 1px solid var(--yp-border-subtle); }
.team-hidden-members__row:hover { background: var(--yp-bg-hover); }
.team-hidden-members__row :deep(.el-checkbox__label) { display: flex; align-items: center; gap: var(--yp-space-2); min-width: 0; flex: 1; }
.team-hidden-members__row small { color: var(--yp-text-secondary); }
.team-hidden-members__identity { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; text-align: end; }
.team-hidden-members__empty { padding: var(--yp-space-4); text-align: center; }
@media (max-width: 480px) {
  :global(.team-hidden-members-dialog.el-dialog) { padding: var(--yp-space-4); }
}
</style>

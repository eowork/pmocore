<script setup lang="ts">
/**
 * Unified Performance Report (UPR) — report workspace.
 * Header (office, period, status, profile, quality objective) + the four report parts:
 *   I.   Initiatives & Activities Conducted
 *   II.  Best Practices
 *   III. Challenges & Opportunities
 *   IV.  Future Goals & Plans
 * and the M&E annexes: A (RDIE projects), B–C (physical projects), D.1 (financial summary),
 * D.2–D.6 (fund utilization) and D.5 (catch-up plans). The kebab menu previews either PDF.
 * Editing is limited to the preparer while the report is DRAFT or RETURNED.
 */
import { storeToRefs } from 'pinia'
import { useFiscalYearStore } from '~/stores/fiscalYear'
import type { UprPdfKind, UprReport, UprReportFull, UprStatusAction, UprStatusHistoryEntry } from '~/composables/useUpr'
import { QUARTER_OPTIONS, UPR_STATUS_META, preparedByName } from '~/composables/useUpr'

definePageMeta({
  middleware: ['auth', 'permission'],
})

const route = useRoute()
const router = useRouter()
const toast = useToast()
const upr = useUpr()

const fiscalYearStore = useFiscalYearStore()
const { fiscalYearOptions } = storeToRefs(fiscalYearStore)

const reportId = computed(() => String(route.params.id))
const report = ref<UprReport | null>(null)
// Section rows from GET /upr-report/:id/full, handed to each part as its initial list so the
// page opens with one request. Each part reloads only itself after an edit.
const sections = shallowRef<Pick<UprReportFull, 'initiatives' | 'best_practices' | 'challenges' | 'opportunities' | 'future_goals'> | null>(null)
const loading = ref(true)
const notFound = ref(false)
// 403 from the API: the report exists but this user may not see it (someone else's draft,
// or a returned report, for an admin).
const forbidden = ref(false)

const editable = computed(() => upr.canEditReport(report.value))
const statusMeta = computed(() => (report.value ? UPR_STATUS_META[report.value.status] : null))
const quarterLabel = computed(() => QUARTER_OPTIONS.find(q => q.value === report.value?.quarter)?.title ?? '')

const lockReason = computed(() => {
  const r = report.value
  if (!r || editable.value) return ''
  if (r.status !== 'DRAFT' && r.status !== 'RETURNED') {
    return `This report is ${UPR_STATUS_META[r.status].label.toLowerCase()} and locked for editing.`
  }
  return `Only ${preparedByName(r)}, who prepared this report, can edit it.`
})

async function loadReport() {
  loading.value = true
  notFound.value = false
  forbidden.value = false
  try {
    const full = await upr.getFullReport(reportId.value)
    if (full) {
      const { initiatives, best_practices, challenges, opportunities, future_goals, ...header } = full
      sections.value = { initiatives, best_practices, challenges, opportunities, future_goals }
      report.value = header
    } else {
      report.value = null
      sections.value = null
    }
    notFound.value = !report.value
  } catch (err: any) {
    if (err?.statusCode === 403) forbidden.value = true
    else toast.error(err?.message || 'Failed to load report')
    notFound.value = true
  } finally {
    loading.value = false
  }
  if (report.value) loadHistory()
}

// ── Review workflow ─────────────────────────────────────────────────
const actions = computed(() => upr.availableActions(report.value))
const isReviewer = computed(() => upr.isReviewerOf(report.value))

const history = ref<UprStatusHistoryEntry[]>([])
const historyLoading = ref(false)
async function loadHistory() {
  if (!report.value) return
  historyLoading.value = true
  try {
    history.value = await upr.getHistory(report.value.id)
  } catch {
    history.value = []
  } finally {
    historyLoading.value = false
  }
}

/** The reviewer's remarks from the most recent return, shown to the preparer. */
const latestReturn = computed(() =>
  [...history.value].reverse().find(e => e.to_status === 'RETURNED') ?? null,
)

const actionDialog = ref(false)
const pendingAction = ref<UprStatusAction | null>(null)
function openAction(action: UprStatusAction) {
  pendingAction.value = action
  actionDialog.value = true
}
function onStatusChanged(updated: UprReport) {
  report.value = { ...report.value!, ...updated }
  loadHistory()
}
// 409 from a workflow action: someone else changed the status first (e.g. another reviewer
// started the review). Re-read the header so the buttons and notices match the new status.
async function onStatusConflict() {
  try {
    const fresh = await upr.getReport(reportId.value)
    if (fresh) report.value = fresh
    else notFound.value = true
  } catch (err: any) {
    // e.g. 403: the report is no longer visible to this user in its new status.
    if (err?.statusCode === 403) {
      forbidden.value = true
      notFound.value = true
    }
  }
  loadHistory()
}

// ── Section navigation ──────────────────────────────────────────────
// Two groups of tabs: the narrative report (Parts I–IV, the /pdf) and the M&E annexes
// (Annexes A–D, the /annex-pdf).
const counts = reactive({
  initiatives: 0, bestPractices: 0, challenges: 0, opportunities: 0, goals: 0,
  rdie: 0, infrastructure: 0, repair: 0, financialCells: 0, fundUtilization: 0, catchUp: 0,
})

const reportTabs = computed(() => [
  { value: 'initiatives', label: 'Initiatives', roman: 'I', icon: 'mdi-lightbulb-on-outline', count: counts.initiatives },
  { value: 'best-practices', label: 'Best Practices', roman: 'II', icon: 'mdi-star-outline', count: counts.bestPractices },
  { value: 'challenges', label: 'Challenges & Opportunities', roman: 'III', icon: 'mdi-scale-balance', count: counts.challenges + counts.opportunities },
  { value: 'future-goals', label: 'Future Goals', roman: 'IV', icon: 'mdi-flag-checkered', count: counts.goals },
])
const annexTabs = computed(() => [
  { value: 'annex-a', label: 'RDIE Projects', roman: 'A', icon: 'mdi-flask-outline', count: counts.rdie },
  { value: 'annex-bc', label: 'Physical Projects', roman: 'B–C', icon: 'mdi-office-building-cog-outline', count: counts.infrastructure + counts.repair },
  { value: 'annex-d1', label: 'Financial Summary', roman: 'D.1', icon: 'mdi-cash-multiple', count: counts.financialCells },
  { value: 'annex-d2', label: 'Fund Utilization', roman: 'D.2–D.6', icon: 'mdi-chart-donut', count: counts.fundUtilization },
  { value: 'annex-d5', label: 'Catch-up Plans', roman: 'D.5', icon: 'mdi-run-fast', count: counts.catchUp },
])

// Each group keeps its own selected tab and its own v-window, so switching groups never
// animates across the other group's sections, and returns to the tab last open there.
type TabGroup = 'report' | 'annex'
const initialTab = String(route.query.tab || '')
const isAnnexTab = (tab: string) => tab.startsWith('annex-')
const tabGroup = ref<TabGroup>(isAnnexTab(initialTab) ? 'annex' : 'report')
const reportTab = ref(initialTab && !isAnnexTab(initialTab) ? initialTab : 'initiatives')
const annexTab = ref(isAnnexTab(initialTab) ? initialTab : 'annex-a')
const activeTab = computed(() => (tabGroup.value === 'annex' ? annexTab.value : reportTab.value))
watch(activeTab, tab => router.replace({ query: { ...route.query, tab } }))

const completedParts = computed(() => reportTabs.value.filter(t => t.count > 0).length)

// ── Header actions ──────────────────────────────────────────────────
const editDialog = ref(false)
// Header-only re-read: sections are unchanged by a header edit, so /full is not needed.
async function onHeaderSaved(updated: UprReport) {
  report.value = { ...report.value!, ...updated }
  try {
    report.value = (await upr.getReport(updated.id)) ?? report.value
  } catch {
    // keep the PUT response already applied
  }
}

const pdfPreview = ref(false)
const pdfKind = ref<UprPdfKind>('report')
function previewPdf(kind: UprPdfKind) {
  pdfKind.value = kind
  pdfPreview.value = true
}
const showMenu = computed(() => upr.canExportReport() || upr.canDeleteReport(report.value))

const deleteDialog = ref(false)
const deleting = ref(false)
async function deleteReport() {
  if (!report.value) return
  deleting.value = true
  try {
    await upr.deleteReport(report.value.id)
    toast.success('UPR report deleted')
    router.push('/university-operations/upr')
  } catch (err: any) {
    toast.error(err?.message || 'Failed to delete report')
  } finally {
    deleting.value = false
  }
}

function goBack() {
  router.push('/university-operations/upr')
}

onMounted(() => {
  loadReport()
  fiscalYearStore.fetchFiscalYears()
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="d-flex flex-column flex-md-row justify-space-between align-start align-md-center mb-4 ga-3">
      <div class="d-flex align-center ga-3">
        <v-btn icon="mdi-arrow-left" variant="text" @click="goBack" />
        <div>
          <h1 class="text-h4 font-weight-bold text-grey-darken-3">
            {{ report?.office_name || 'Unified Performance Report' }}
          </h1>
          <p class="text-subtitle-1 text-grey-darken-1">
            <template v-if="report">
              Unified Performance Report · FY {{ report.fiscal_year }} · {{ quarterLabel }}
            </template>
            <template v-else>&nbsp;</template>
          </p>
        </div>
      </div>
      <div v-if="report" class="d-flex flex-wrap ga-2">
        <v-btn v-if="editable" color="primary" variant="outlined" prepend-icon="mdi-pencil" @click="editDialog = true">
          Edit Details
        </v-btn>
        <!-- Workflow actions — only the ones this user may take now (useUpr.availableActions) -->
        <v-btn
          v-if="actions.includes('submit')"
          color="primary"
          prepend-icon="mdi-send"
          @click="openAction('submit')"
        >
          {{ report.status === 'RETURNED' ? 'Resubmit for Review' : 'Submit for Review' }}
        </v-btn>
        <v-btn
          v-if="actions.includes('start-review')"
          color="orange"
          prepend-icon="mdi-clipboard-search-outline"
          @click="openAction('start-review')"
        >
          Start Review
        </v-btn>
        <v-btn
          v-if="actions.includes('return')"
          color="error"
          variant="outlined"
          prepend-icon="mdi-undo-variant"
          @click="openAction('return')"
        >
          Return
        </v-btn>
        <v-btn
          v-if="actions.includes('approve')"
          color="success"
          prepend-icon="mdi-check-decagram"
          @click="openAction('approve')"
        >
          Approve
        </v-btn>
        <v-menu v-if="showMenu" location="bottom end">
          <template #activator="{ props }">
            <v-btn v-bind="props" icon="mdi-dots-vertical" variant="text" aria-label="More actions" />
          </template>
          <v-list density="compact" min-width="230">
            <template v-if="upr.canExportReport()">
              <v-list-item prepend-icon="mdi-file-pdf-box" @click="previewPdf('report')">
                <v-list-item-title>Preview Report PDF</v-list-item-title>
                <v-list-item-subtitle>Parts I–IV</v-list-item-subtitle>
              </v-list-item>
              <v-list-item prepend-icon="mdi-file-table-box-outline" @click="previewPdf('annex')">
                <v-list-item-title>Preview Annex PDF</v-list-item-title>
                <v-list-item-subtitle>M&amp;E Annexes A–D</v-list-item-subtitle>
              </v-list-item>
            </template>
            <template v-if="upr.canDeleteReport(report)">
              <v-divider v-if="upr.canExportReport()" class="my-1" />
              <v-list-item prepend-icon="mdi-delete" class="text-error" @click="deleteDialog = true">
                <v-list-item-title>Delete Report</v-list-item-title>
              </v-list-item>
            </template>
          </v-list>
        </v-menu>
      </div>
    </div>

    <!-- Loading -->
    <v-card v-if="loading" class="pa-6">
      <v-skeleton-loader type="article, list-item-three-line@2" />
    </v-card>

    <!-- Not found -->
    <v-card v-else-if="notFound" class="pa-6 text-center">
      <v-icon icon="mdi-file-question-outline" size="64" color="grey-lighten-1" class="mb-4" />
      <template v-if="forbidden">
        <p class="text-h6 text-grey-darken-1">You can't view this report</p>
        <p class="text-body-2 text-grey mb-4">
          Reports are visible to their preparer, and to reviewers once submitted.
        </p>
      </template>
      <template v-else>
        <p class="text-h6 text-grey-darken-1">Report not found</p>
        <p class="text-body-2 text-grey mb-4">It may have been deleted, or the link is incorrect.</p>
      </template>
      <v-btn color="primary" variant="tonal" prepend-icon="mdi-arrow-left" @click="goBack">
        Back to Reports
      </v-btn>
    </v-card>

    <template v-else-if="report">
      <!-- Reviewer: submitted report waiting for someone to start the review -->
      <v-alert
        v-if="actions.includes('start-review')"
        type="info"
        variant="tonal"
        density="compact"
        icon="mdi-clipboard-search-outline"
        class="mb-4"
      >
        <div class="d-flex flex-wrap align-center ga-2">
          <span class="flex-grow-1">
            {{ preparedByName(report) }} submitted this report for review. Start the review to
            approve it or return it for revision.
          </span>
          <v-btn
            color="orange"
            size="small"
            variant="flat"
            prepend-icon="mdi-clipboard-search-outline"
            @click="openAction('start-review')"
          >
            Start Review
          </v-btn>
        </div>
      </v-alert>
      <!-- Reviewer notice -->
      <v-alert
        v-else-if="isReviewer && report.status === 'UNDER_REVIEW'"
        type="info"
        variant="tonal"
        density="compact"
        icon="mdi-clipboard-search-outline"
        class="mb-4"
      >
        This report is under review. Check each part below, then <strong>Approve</strong> it or
        <strong>Return</strong> it to {{ preparedByName(report) }} with what needs to change.
      </v-alert>
      <!-- Returned: show the reviewer's remarks to the preparer -->
      <v-alert
        v-else-if="report.status === 'RETURNED'"
        type="warning"
        variant="tonal"
        icon="mdi-undo-variant"
        class="mb-4"
      >
        <div class="font-weight-bold mb-1">Returned for revision</div>
        <div v-if="latestReturn?.remarks" class="text-body-2 upr-prewrap mb-1">{{ latestReturn.remarks }}</div>
        <div class="text-caption">
          <template v-if="latestReturn">
            — {{ [latestReturn.changed_by?.first_name, latestReturn.changed_by?.last_name].filter(Boolean).join(' ') }},
            {{ formatDateTime(latestReturn.created_at) }}.
          </template>
          <template v-if="editable">Update the sections below, then resubmit.</template>
        </div>
      </v-alert>
      <!-- Lock notice -->
      <v-alert
        v-else-if="lockReason"
        type="info"
        variant="tonal"
        density="compact"
        icon="mdi-lock-outline"
        class="mb-4"
      >
        {{ lockReason }}
      </v-alert>

      <!-- Status Card -->
      <v-card class="mb-4">
        <v-card-text>
          <div class="d-flex flex-wrap ga-6 align-center">
            <div>
              <p class="text-caption text-grey mb-1">Status</p>
              <v-chip
                :color="statusMeta?.color"
                :prepend-icon="statusMeta?.icon"
                size="large"
              >
                {{ statusMeta?.label }}
              </v-chip>
            </div>
            <div>
              <p class="text-caption text-grey mb-1">Reporting Period</p>
              <v-chip variant="outlined" prepend-icon="mdi-calendar-range">
                FY {{ report.fiscal_year }} · Q{{ report.quarter }}
              </v-chip>
            </div>
            <div>
              <p class="text-caption text-grey mb-1">Prepared By</p>
              <div class="d-flex align-center ga-2">
                <v-avatar color="secondary" size="28">
                  <span class="text-caption font-weight-bold text-primary">
                    {{ preparedByName(report).charAt(0) }}
                  </span>
                </v-avatar>
                <span class="font-weight-medium">{{ preparedByName(report) }}</span>
              </div>
            </div>
            <div>
              <p class="text-caption text-grey mb-1">Last Updated</p>
              <p class="font-weight-medium mb-0">{{ formatDate(report.updated_at || report.created_at) }}</p>
            </div>
            <v-spacer />
            <div class="upr-progress">
              <div class="d-flex justify-space-between text-caption mb-1">
                <span class="text-grey">Report Parts Filled</span>
                <span class="font-weight-bold">{{ completedParts }} / 4</span>
              </div>
              <v-progress-linear
                :model-value="(completedParts / 4) * 100"
                :color="completedParts === 4 ? 'success' : 'primary'"
                height="8"
                rounded
              />
            </div>
          </div>
        </v-card-text>
      </v-card>

      <!-- Profile & Quality Objective -->
      <v-row class="mb-0">
        <v-col cols="12" md="6">
          <v-card class="h-100">
            <v-card-title class="d-flex align-center">
              <v-icon start color="primary">mdi-office-building-outline</v-icon>
              Unit / Office Profile
            </v-card-title>
            <v-divider />
            <v-card-text>
              <p class="text-body-2 mb-0 upr-prewrap">{{ report.unit_office_profile }}</p>
            </v-card-text>
          </v-card>
        </v-col>
        <v-col cols="12" md="6">
          <v-card class="h-100">
            <v-card-title class="d-flex align-center">
              <v-icon start color="primary">mdi-bullseye-arrow</v-icon>
              Quality Objective
            </v-card-title>
            <v-divider />
            <v-card-text>
              <p class="text-body-2 mb-0 upr-prewrap">{{ report.quality_objective }}</p>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <!-- Report Parts / M&E Annexes -->
      <div class="d-flex flex-wrap align-center ga-3 mt-4 mb-2">
        <v-btn-toggle
          v-model="tabGroup"
          mandatory
          color="primary"
          variant="outlined"
          density="comfortable"
        >
          <v-btn value="report" prepend-icon="mdi-text-box-outline" class="text-none">Report Parts I–IV</v-btn>
          <v-btn value="annex" prepend-icon="mdi-table-large" class="text-none">M&amp;E Annexes A–D</v-btn>
        </v-btn-toggle>
        <span class="text-caption text-grey-darken-1">
          {{ tabGroup === 'annex'
            ? 'Projects and financial status, printed in the Annex PDF.'
            : 'The narrative report, printed in the Report PDF.' }}
        </span>
      </div>
      <v-card class="mb-4">
        <!-- Keyed per group: a fresh v-tabs measures its own slider instead of sliding from
             the other group's tab, which may sit off-screen. -->
        <v-tabs
          v-if="tabGroup === 'report'"
          key="report-tabs"
          v-model="reportTab"
          bg-color="primary"
          show-arrows
        >
          <v-tab v-for="tab in reportTabs" :key="tab.value" :value="tab.value" class="text-none">
            <v-icon start>{{ tab.icon }}</v-icon>
            <span class="d-none d-sm-inline mr-1 font-weight-bold">{{ tab.roman }}.</span>
            {{ tab.label }}
            <v-chip
              size="x-small"
              :color="tab.count ? 'secondary' : undefined"
              :variant="tab.count ? 'flat' : 'tonal'"
              class="ml-2"
            >
              {{ tab.count }}
            </v-chip>
          </v-tab>
        </v-tabs>
        <v-tabs
          v-else
          key="annex-tabs"
          v-model="annexTab"
          bg-color="primary"
          show-arrows
        >
          <v-tab v-for="tab in annexTabs" :key="tab.value" :value="tab.value" class="text-none">
            <v-icon start>{{ tab.icon }}</v-icon>
            <span class="d-none d-sm-inline mr-1 font-weight-bold">{{ tab.roman }}.</span>
            {{ tab.label }}
            <v-chip
              size="x-small"
              :color="tab.count ? 'secondary' : undefined"
              :variant="tab.count ? 'flat' : 'tonal'"
              class="ml-2"
            >
              {{ tab.count }}
            </v-chip>
          </v-tab>
        </v-tabs>
      </v-card>

      <!-- eager: every part loads once so the tab counts and progress are correct up front.
           v-show (not v-if) keeps the hidden group mounted, so its data and counts stay. -->
      <v-window v-show="tabGroup === 'report'" v-model="reportTab">
        <v-window-item value="initiatives" eager>
          <UprInitiativesSection
            :report-id="report.id"
            :initial="sections?.initiatives"
            :editable="editable"
            @count="counts.initiatives = $event"
          />
        </v-window-item>

        <v-window-item value="best-practices" eager>
          <UprTextListSection
            :report-id="report.id"
            :editable="editable"
            section="best-practices"
            :initial="sections?.best_practices"
            title="Best Practices"
            subtitle="Practices that worked well and could be adopted by other offices"
            icon="mdi-star-outline"
            color="amber-darken-2"
            noun="Best Practice"
            placeholder="e.g., Weekly stand-up meetings reduced turnaround of service requests by 30%"
            empty-hint="Share practices that improved the office's service delivery this quarter."
            @count="counts.bestPractices = $event"
          />
        </v-window-item>

        <v-window-item value="challenges" eager>
          <v-row>
            <v-col cols="12" lg="6">
              <UprTextListSection
                :report-id="report.id"
                :editable="editable"
                section="challenges-opportunities"
                item-type="CHALLENGE"
                :initial="sections?.challenges"
                title="Challenges"
                subtitle="Issues and constraints encountered"
                icon="mdi-alert-outline"
                color="error"
                noun="Challenge"
                placeholder="e.g., Delayed procurement of laboratory equipment"
                empty-hint="Note the problems that affected targets this quarter."
                @count="counts.challenges = $event"
              />
            </v-col>
            <v-col cols="12" lg="6">
              <UprTextListSection
                :report-id="report.id"
                :editable="editable"
                section="challenges-opportunities"
                item-type="OPPORTUNITY"
                :initial="sections?.opportunities"
                title="Opportunities"
                subtitle="Openings the office can take advantage of"
                icon="mdi-trending-up"
                color="success"
                noun="Opportunity"
                placeholder="e.g., Partnership offer from a regional LGU for extension programs"
                empty-hint="Note prospects that can help the office meet its objectives."
                @count="counts.opportunities = $event"
              />
            </v-col>
          </v-row>
        </v-window-item>

        <v-window-item value="future-goals" eager>
          <UprFutureGoalsSection
            :report-id="report.id"
            :initial="sections?.future_goals"
            :editable="editable"
            @count="counts.goals = $event"
          />
        </v-window-item>
      </v-window>

      <!-- M&E Annexes A–D -->
      <v-window v-show="tabGroup === 'annex'" v-model="annexTab">
        <v-window-item value="annex-a" eager>
          <UprAnnexRdieSection
            :report-id="report.id"
            :editable="editable"
            :fiscal-year="report.fiscal_year"
            @count="counts.rdie = $event"
          />
        </v-window-item>

        <v-window-item value="annex-bc" eager>
          <v-alert type="info" variant="tonal" density="compact" icon="mdi-information-outline" class="mb-4">
            <strong>Annex B</strong> lists infrastructure projects; <strong>Annex C</strong> lists
            repair, maintenance and fabrication works. Each is grouped by its "Summary for F.Y." year.
          </v-alert>
          <UprAnnexPhysicalSection
            :report-id="report.id"
            :editable="editable"
            :fiscal-year="report.fiscal_year"
            annex="INFRASTRUCTURE"
            @count="counts.infrastructure = $event"
          />
          <UprAnnexPhysicalSection
            :report-id="report.id"
            :editable="editable"
            :fiscal-year="report.fiscal_year"
            annex="REPAIR"
            @count="counts.repair = $event"
          />
        </v-window-item>

        <v-window-item value="annex-d1" eager>
          <UprAnnexFinancialSummary
            :report-id="report.id"
            :editable="editable"
            @count="counts.financialCells = $event"
          />
        </v-window-item>

        <v-window-item value="annex-d2" eager>
          <UprAnnexFundUtilizationSection
            :report-id="report.id"
            :editable="editable"
            @count="counts.fundUtilization = $event"
          />
        </v-window-item>

        <v-window-item value="annex-d5" eager>
          <UprAnnexCatchUpPlanSection
            :report-id="report.id"
            :editable="editable"
            :fiscal-year="report.fiscal_year"
            @count="counts.catchUp = $event"
          />
        </v-window-item>
      </v-window>

      <UprStatusHistory :entries="history" :loading="historyLoading" class="mb-4" />
    </template>

    <!-- Workflow action confirm -->
    <UprStatusActionDialog
      v-model="actionDialog"
      :report="report"
      :action="pendingAction"
      :filled-parts="completedParts"
      @done="onStatusChanged"
      @conflict="onStatusConflict"
    />

    <!-- PDF preview, with download -->
    <UprPdfPreviewDialog v-model="pdfPreview" :report="report" :kind="pdfKind" />

    <!-- Edit header -->
    <UprReportFormDialog
      v-model="editDialog"
      :report="report"
      :fiscal-year-options="fiscalYearOptions"
      @saved="onHeaderSaved"
    />

    <!-- Delete Confirmation -->
    <v-dialog v-model="deleteDialog" max-width="400" persistent>
      <v-card>
        <v-card-title class="text-h6">Confirm Delete</v-card-title>
        <v-card-text>
          Delete this UPR of <strong>{{ report?.office_name }}</strong>
          for FY {{ report?.fiscal_year }} Q{{ report?.quarter }}?
          All of its sections will be removed. This action cannot be undone.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="deleting" @click="deleteDialog = false">Cancel</v-btn>
          <v-btn color="error" variant="flat" :loading="deleting" @click="deleteReport">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.upr-prewrap {
  white-space: pre-line;
}
.upr-progress {
  min-width: 220px;
}
</style>

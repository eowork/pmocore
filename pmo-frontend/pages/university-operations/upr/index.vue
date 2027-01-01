<script setup lang="ts">
/**
 * Unified Performance Report (UPR) — report register.
 * Server-paginated list of quarterly office reports with filters, create, open,
 * PDF download and delete (preparer only, DRAFT/RETURNED only — enforced by the API).
 */
import { storeToRefs } from 'pinia'
import { useFiscalYearStore } from '~/stores/fiscalYear'
import type { UprPdfKind, UprReport, UprStatus } from '~/composables/useUpr'
import { QUARTER_OPTIONS, UPR_STATUS_META, preparedByName } from '~/composables/useUpr'

definePageMeta({
  middleware: ['auth', 'permission'],
})

const router = useRouter()
const toast = useToast()
const upr = useUpr()

const fiscalYearStore = useFiscalYearStore()
const { selectedFiscalYear, fiscalYearOptions } = storeToRefs(fiscalYearStore)

// ── Filters & paging ────────────────────────────────────────────────
const search = ref('')
const debouncedSearch = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (v) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { debouncedSearch.value = v }, 350)
})

// No fiscal year filter by default: the list opens on every year the user may see.
const fiscalYear = ref<number | null>(null)
const quarter = ref<number | null>(null)
const status = ref<UprStatus | null>(null)

const page = ref(1)
const itemsPerPage = ref(20)
const sortBy = ref<{ key: string; order: 'asc' | 'desc' }[]>([{ key: 'created_at', order: 'desc' }])

const reports = ref<UprReport[]>([])
const total = ref(0)
const loading = ref(false)

const statusOptions = (Object.keys(UPR_STATUS_META) as UprStatus[]).map(s => ({
  title: UPR_STATUS_META[s].label,
  value: s,
}))

const headers = [
  { title: 'Office / Unit', key: 'office_name', sortable: true },
  { title: 'Period', key: 'fiscal_year', sortable: true, width: 150 },
  { title: 'Status', key: 'status', sortable: true, width: 150 },
  { title: 'Prepared By', key: 'prepared_by', sortable: false },
  { title: 'Last Updated', key: 'updated_at', sortable: true, width: 150 },
  { title: '', key: 'actions', sortable: false, align: 'end' as const, width: 64 },
]

async function loadReports() {
  loading.value = true
  try {
    const sort = sortBy.value[0]
    const res = await upr.listReports({
      page: page.value,
      limit: itemsPerPage.value,
      sort: sort?.key ?? 'created_at',
      order: sort?.order ?? 'desc',
      office_name: debouncedSearch.value.trim() || null,
      fiscal_year: fiscalYear.value,
      quarter: quarter.value,
      status: status.value,
    })
    reports.value = res.data ?? []
    total.value = res.meta?.total ?? 0
  } catch (err: any) {
    toast.error(err?.message || 'Failed to load UPR reports')
    reports.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onTableOptions(opts: { page: number; itemsPerPage: number; sortBy: { key: string; order: 'asc' | 'desc' }[] }) {
  page.value = opts.page
  itemsPerPage.value = opts.itemsPerPage
  sortBy.value = opts.sortBy?.length ? opts.sortBy : [{ key: 'created_at', order: 'desc' }]
  loadReports()
}

watch([debouncedSearch, fiscalYear, quarter, status], () => {
  page.value = 1
  loadReports()
})

const hasFilters = computed(() => !!(search.value || quarter.value || status.value || fiscalYear.value))
function clearFilters() {
  search.value = ''
  debouncedSearch.value = ''
  quarter.value = null
  status.value = null
  fiscalYear.value = null
}

// ── Summary tiles (current page of results is not enough; counts come from status-filtered totals) ──
const statusCounts = ref<Record<UprStatus, number | null>>({
  DRAFT: null, SUBMITTED: null, UNDER_REVIEW: null, APPROVED: null, RETURNED: null,
})
async function loadStatusCounts() {
  const statuses = Object.keys(statusCounts.value) as UprStatus[]
  await Promise.all(statuses.map(async (s) => {
    try {
      const res = await upr.listReports({ page: 1, limit: 1, status: s, fiscal_year: fiscalYear.value })
      statusCounts.value[s] = res.meta?.total ?? 0
    } catch {
      statusCounts.value[s] = 0
    }
  }))
}
watch(fiscalYear, loadStatusCounts)

const tiles = computed(() => [
  { key: 'DRAFT', label: 'Drafts', icon: 'mdi-pencil-outline', color: 'grey-darken-1', value: statusCounts.value.DRAFT },
  {
    key: 'IN_REVIEW',
    label: 'Submitted / In Review',
    icon: 'mdi-clipboard-clock-outline',
    color: 'orange',
    value: statusCounts.value.SUBMITTED == null || statusCounts.value.UNDER_REVIEW == null
      ? null
      : statusCounts.value.SUBMITTED + statusCounts.value.UNDER_REVIEW,
  },
  { key: 'RETURNED', label: 'Returned', icon: 'mdi-undo-variant', color: 'error', value: statusCounts.value.RETURNED },
  { key: 'APPROVED', label: 'Approved', icon: 'mdi-check-decagram', color: 'success', value: statusCounts.value.APPROVED },
])

function applyTile(key: string) {
  if (key === 'IN_REVIEW') status.value = status.value === 'SUBMITTED' ? 'UNDER_REVIEW' : 'SUBMITTED'
  else status.value = status.value === key ? null : (key as UprStatus)
}

// ── Create ──────────────────────────────────────────────────────────
const createDialog = ref(false)
function onCreated(report: UprReport) {
  router.push(`/university-operations/upr/detail-${report.id}`)
}

// ── Row actions ─────────────────────────────────────────────────────
function onRowClick(_e: unknown, row: { item: UprReport }) {
  openReport(row.item)
}

function openReport(report: UprReport) {
  router.push(`/university-operations/upr/detail-${report.id}`)
}

const pdfPreview = ref(false)
const reportToPreview = ref<UprReport | null>(null)
const pdfKind = ref<UprPdfKind>('report')
function previewPdf(report: UprReport, kind: UprPdfKind) {
  reportToPreview.value = report
  pdfKind.value = kind
  pdfPreview.value = true
}

const deleteDialog = ref(false)
const deleting = ref(false)
const reportToDelete = ref<UprReport | null>(null)
function confirmDelete(report: UprReport) {
  reportToDelete.value = report
  deleteDialog.value = true
}
async function deleteReport() {
  if (!reportToDelete.value) return
  deleting.value = true
  try {
    await upr.deleteReport(reportToDelete.value.id)
    toast.success('UPR report deleted')
    deleteDialog.value = false
    loadReports()
    loadStatusCounts()
  } catch (err: any) {
    toast.error(err?.message || 'Failed to delete report')
  } finally {
    deleting.value = false
  }
}

onMounted(async () => {
  await fiscalYearStore.fetchFiscalYears()
  loadStatusCounts()
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="d-flex flex-column flex-sm-row justify-space-between align-start align-sm-center mb-4 ga-3">
      <div class="d-flex align-center ga-3">
        <v-btn icon="mdi-arrow-left" variant="text" to="/university-operations" />
        <div>
          <h1 class="text-h4 font-weight-bold text-grey-darken-3">
            Unified Performance Report
          </h1>
          <p class="text-subtitle-1 text-grey-darken-1">
            Quarterly office performance reports — initiatives, best practices, challenges and plans
          </p>
        </div>
      </div>
      <v-btn
        v-if="upr.canCreateReport()"
        color="primary"
        prepend-icon="mdi-plus"
        @click="createDialog = true"
      >
        New Report
      </v-btn>
    </div>

    <!-- Status summary tiles (click to filter) -->
    <v-row dense class="mb-4">
      <v-col v-for="tile in tiles" :key="tile.key" cols="12" sm="6" lg="3">
        <v-card
          :color="tile.color"
          variant="tonal"
          class="pa-4 upr-tile"
          :class="{ 'upr-tile--active': status === tile.key || (tile.key === 'IN_REVIEW' && (status === 'SUBMITTED' || status === 'UNDER_REVIEW')) }"
          @click="applyTile(tile.key)"
        >
          <div class="d-flex align-center">
            <v-avatar :color="tile.color" size="36" variant="tonal" class="mr-3">
              <v-icon :icon="tile.icon" />
            </v-avatar>
            <div>
              <p class="text-caption font-weight-medium mb-1">{{ tile.label }}</p>
              <p class="text-subtitle-1 font-weight-bold">
                <v-progress-circular v-if="tile.value == null" :size="20" :width="2" indeterminate />
                <span v-else>{{ tile.value }}</span>
              </p>
            </div>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- Data Table Card -->
    <v-card>
      <!-- Toolbar -->
      <v-card-title class="d-flex flex-wrap align-center ga-3 pa-4">
        <v-text-field
          v-model="search"
          prepend-inner-icon="mdi-magnify"
          label="Search office"
          single-line
          hide-details
          clearable
          density="compact"
          variant="outlined"
          style="max-width: 300px; min-width: 200px"
        />
        <v-select
          v-model="fiscalYear"
          :items="fiscalYearOptions"
          label="Fiscal Year"
          prepend-inner-icon="mdi-calendar"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 160px"
        />
        <v-select
          v-model="quarter"
          :items="QUARTER_OPTIONS"
          label="Quarter"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 180px"
        />
        <v-select
          v-model="status"
          :items="statusOptions"
          label="Status"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 180px"
        />
        <v-btn v-if="hasFilters" variant="text" size="small" prepend-icon="mdi-filter-remove-outline" @click="clearFilters">
          Clear
        </v-btn>
        <v-spacer />
        <v-chip color="primary" variant="tonal">
          {{ total }} {{ total === 1 ? 'report' : 'reports' }}
        </v-chip>
      </v-card-title>

      <v-divider />

      <v-data-table-server
        :headers="headers"
        :items="reports"
        :items-length="total"
        :loading="loading"
        :page="page"
        :items-per-page="itemsPerPage"
        :items-per-page-options="[10, 20, 50, 100]"
        :sort-by="sortBy"
        item-value="id"
        hover
        class="elevation-0"
        @update:options="onTableOptions"
        @click:row="onRowClick"
      >
        <template #item.office_name="{ item }">
          <div class="py-2">
            <div class="font-weight-medium">{{ item.office_name }}</div>
            <div class="text-caption text-grey text-truncate" style="max-width: 360px">
              {{ item.quality_objective }}
            </div>
          </div>
        </template>

        <template #item.fiscal_year="{ item }">
          <v-chip size="small" variant="outlined" prepend-icon="mdi-calendar-range">
            FY {{ item.fiscal_year }} · Q{{ item.quarter }}
          </v-chip>
        </template>

        <template #item.status="{ item }">
          <v-chip
            :color="UPR_STATUS_META[item.status]?.color"
            :prepend-icon="UPR_STATUS_META[item.status]?.icon"
            size="small"
            variant="tonal"
          >
            {{ UPR_STATUS_META[item.status]?.label ?? item.status }}
          </v-chip>
        </template>

        <template #item.prepared_by="{ item }">
          <div class="d-flex align-center ga-2">
            <v-avatar color="secondary" size="26">
              <span class="text-caption font-weight-bold text-primary">
                {{ preparedByName(item).charAt(0) }}
              </span>
            </v-avatar>
            <span class="text-body-2">{{ preparedByName(item) }}</span>
          </div>
        </template>

        <template #item.updated_at="{ item }">
          <span class="text-body-2">{{ formatDate(item.updated_at || item.created_at) }}</span>
        </template>

        <template #item.actions="{ item }">
          <v-menu location="start">
            <template #activator="{ props }">
              <v-btn
                icon="mdi-dots-vertical"
                variant="text"
                size="small"
                v-bind="props"
                @click.stop
              />
            </template>
            <v-list density="compact" min-width="180">
              <v-list-item prepend-icon="mdi-eye" @click="openReport(item)">
                <v-list-item-title>{{ upr.canEditReport(item) ? 'Open & Edit' : 'View' }}</v-list-item-title>
              </v-list-item>
              <template v-if="upr.canExportReport()">
                <v-list-item prepend-icon="mdi-file-pdf-box" @click="previewPdf(item, 'report')">
                  <v-list-item-title>Preview Report PDF</v-list-item-title>
                </v-list-item>
                <v-list-item prepend-icon="mdi-file-table-box-outline" @click="previewPdf(item, 'annex')">
                  <v-list-item-title>Preview Annex PDF</v-list-item-title>
                </v-list-item>
              </template>
              <template v-if="upr.canDeleteReport(item)">
                <v-divider class="my-1" />
                <v-list-item prepend-icon="mdi-delete" class="text-error" @click="confirmDelete(item)">
                  <v-list-item-title>Delete</v-list-item-title>
                </v-list-item>
              </template>
            </v-list>
          </v-menu>
        </template>

        <template #loading>
          <v-skeleton-loader type="table-row@5" />
        </template>

        <template #no-data>
          <div class="text-center pa-6">
            <v-icon icon="mdi-file-document-outline" size="64" color="grey-lighten-1" class="mb-4" />
            <p class="text-h6 text-grey-darken-1">No UPR reports found</p>
            <p class="text-body-2 text-grey mb-4">
              {{ hasFilters ? 'Try adjusting the filters above.' : 'Create the first quarterly report for your office.' }}
            </p>
            <v-btn
              v-if="!hasFilters && upr.canCreateReport()"
              color="primary"
              variant="tonal"
              prepend-icon="mdi-plus"
              @click="createDialog = true"
            >
              New Report
            </v-btn>
          </div>
        </template>
      </v-data-table-server>
    </v-card>

    <!-- Create -->
    <UprReportFormDialog
      v-model="createDialog"
      :fiscal-year-options="fiscalYearOptions"
      :default-fiscal-year="fiscalYear ?? selectedFiscalYear"
      @saved="onCreated"
    />

    <!-- PDF preview, with download -->
    <UprPdfPreviewDialog v-model="pdfPreview" :report="reportToPreview" :kind="pdfKind" />

    <!-- Delete Confirmation -->
    <v-dialog v-model="deleteDialog" max-width="400" persistent>
      <v-card>
        <v-card-title class="text-h6">Confirm Delete</v-card-title>
        <v-card-text>
          Delete the UPR of <strong>{{ reportToDelete?.office_name }}</strong>
          for FY {{ reportToDelete?.fiscal_year }} Q{{ reportToDelete?.quarter }}?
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
.upr-tile {
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.upr-tile:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.upr-tile--active {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
:deep(.v-data-table__tr) {
  cursor: pointer;
}
</style>

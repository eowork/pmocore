// Unified Performance Report (UPR) — typed client for the NestJS upr-report module.
//
// Endpoints (all under /api):
//   GET/POST        /upr-report                 (list is paginated: { data, meta })
//   PUT/DELETE      /upr-report/:id             (preparer only, DRAFT/RETURNED only)
//   GET             /upr-report/:id/pdf         (filled M&E quarterly report)
//   GET/POST        /upr/<section>?report_id=   (sections return plain arrays)
//   PUT/DELETE      /upr/<section>/:id
//   PATCH           /upr/<section>/:id/move     ({ position }, 1-based)
//
// The backend enforces the edit rules; canEditReport() mirrors them only so the UI can hide
// controls that would be rejected anyway.

export type UprStatus = 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'RETURNED'
export type ChallengeOpportunityType = 'CHALLENGE' | 'OPPORTUNITY'

export interface UprReport {
  id: string
  office_name: string
  fiscal_year: number
  quarter: number
  unit_office_profile: string
  quality_objective: string
  status: UprStatus
  /** The account that owns the report. */
  created_by: { id: string; first_name?: string; last_name?: string; email?: string }
  /** The preparer and the approver (null if none is assigned). */
  prepared_by: { id: string; first_name?: string; last_name?: string; email?: string }
  approved_by: { id: string; first_name?: string; last_name?: string; email?: string } | null
  created_at: string
  updated_at: string | null
}

export interface UprReportInput {
  office_name: string
  fiscal_year: number
  quarter: number
  unit_office_profile: string
  quality_objective: string
  /** User id of the preparer. Required on create; may be changed on edit. */
  prepared_by: string
  /**
   * User id of the approver. Required on create, never sent on edit (the backend ignores it
   * there). Must differ from the preparer and the creator.
   */
  approved_by?: string
}

export interface UprReportQuery {
  page?: number
  limit?: number
  sort?: string
  order?: 'asc' | 'desc'
  status?: UprStatus | null
  fiscal_year?: number | null
  quarter?: number | null
  office_name?: string | null
}

export interface Paginated<T> {
  data: T[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

export interface UprInitiative {
  id: string
  report_id: string
  title: string
  date_conducted: string | null
  description: string
  drive_link: string | null
  sort_order: number
  attachment: {
    id: string
    original_filename: string
    mime_type: string | null
    file_size: number
    attachment_type: string
  } | null
}

export interface UprBestPractice {
  id: string
  report_id: string
  description: string
  sort_order: number
}

export interface UprChallengeOpportunity {
  id: string
  report_id: string
  item_type: ChallengeOpportunityType
  description: string
  sort_order: number
}

export interface UprFutureGoal {
  id: string
  report_id: string
  initiative: string
  target_date_of_completion: string | null
  outcomes: string[]
  sort_order: number
}

/** GET /upr-report/:id/full — challenges and opportunities come pre-split. */
export interface UprReportFull extends UprReport {
  initiatives: UprInitiative[]
  best_practices: UprBestPractice[]
  challenges: UprChallengeOpportunity[]
  opportunities: UprChallengeOpportunity[]
  future_goals: UprFutureGoal[]
}

/** Workflow actions — POST /upr-report/:id/<action>. Rules mirror utils/upr-status-workflow.ts. */
export type UprStatusAction = 'submit' | 'start-review' | 'approve' | 'return'

/** One entry of GET /upr-report/:id/history (oldest first; the first is the creation). */
export interface UprStatusHistoryEntry {
  id: string
  from_status: UprStatus | null
  to_status: UprStatus
  changed_by: { id: string; first_name?: string; last_name?: string }
  remarks: string | null
  created_at: string
}

export type UprSection = 'initiatives' | 'best-practices' | 'challenges-opportunities' | 'future-goals'

export const UPR_STATUS_META: Record<UprStatus, { label: string; color: string; icon: string }> = {
  DRAFT: { label: 'Draft', color: 'grey', icon: 'mdi-pencil-outline' },
  SUBMITTED: { label: 'Submitted', color: 'info', icon: 'mdi-send-outline' },
  UNDER_REVIEW: { label: 'Under Review', color: 'orange', icon: 'mdi-clipboard-clock-outline' },
  APPROVED: { label: 'Approved', color: 'success', icon: 'mdi-check-decagram' },
  RETURNED: { label: 'Returned', color: 'error', icon: 'mdi-undo-variant' },
}

export const UPR_EDITABLE_STATUSES: UprStatus[] = ['DRAFT', 'RETURNED']

export const QUARTER_OPTIONS = [
  { title: 'Q1 (Jan – Mar)', value: 1 },
  { title: 'Q2 (Apr – Jun)', value: 2 },
  { title: 'Q3 (Jul – Sep)', value: 3 },
  { title: 'Q4 (Oct – Dec)', value: 4 },
]

export function preparedByName(
  report: Pick<UprReport, 'prepared_by'> | null | undefined,
): string {
  const p = report?.prepared_by
  if (!p) return '—'
  const name = [p.first_name, p.last_name].filter(Boolean).join(' ')
  return name || p.email || '—'
}

function qs(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue
    search.set(key, String(value))
  }
  const s = search.toString()
  return s ? `?${s}` : ''
}

export function useUpr() {
  const api = useApi()
  const authStore = useAuthStore()
  // What the user may do on the UPR page comes from page_permission_grants.operations_upr.
  const perms = usePermissions()

  // ── Report header ────────────────────────────────────────────────
  const listReports = (query: UprReportQuery = {}) =>
    api.get<Paginated<UprReport>>(`/api/upr-report${qs(query as Record<string, unknown>)}`)

  // Both resolve to null on 404 (unknown or soft-deleted report); other errors propagate.
  async function nullOn404<T>(p: Promise<T>): Promise<T | null> {
    try {
      return await p
    } catch (err: any) {
      if (err?.statusCode === 404) return null
      throw err
    }
  }

  /** Report header only — GET /upr-report/:id. */
  const getReport = (id: string) => nullOn404(api.get<UprReport>(`/api/upr-report/${id}`))

  /** Report header plus every section in form order — GET /upr-report/:id/full. */
  const getFullReport = (id: string) => nullOn404(api.get<UprReportFull>(`/api/upr-report/${id}/full`))

  const createReport = (input: UprReportInput) => api.post<UprReport>('/api/upr-report', input)
  const updateReport = (id: string, input: Partial<UprReportInput>) =>
    api.put<UprReport>(`/api/upr-report/${id}`, input)
  const deleteReport = (id: string) => api.del<void>(`/api/upr-report/${id}`)
  const pdfFileName = (report: UprReport) =>
    `UPR-${report.office_name.replace(/\s+/g, '_')}-FY${report.fiscal_year}-Q${report.quarter}.pdf`
  /** The generated PDF as a Blob typed application/pdf, so a browser frame can preview it. */
  const fetchPdf = async (report: UprReport) => {
    const blob = await api.fetchBlob(`/api/upr-report/${report.id}/pdf`)
    return blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' })
  }
  const savePdf = (report: UprReport, blob: Blob) => api.saveBlob(blob, pdfFileName(report))
  const downloadPdf = (report: UprReport) => api.download(`/api/upr-report/${report.id}/pdf`, pdfFileName(report))

  /** The user's own report, still in an editable status (DRAFT/RETURNED). */
  function isOwnOpenReport(report: UprReport | null | undefined): boolean {
    if (!report) return false
    return (
      UPR_EDITABLE_STATUSES.includes(report.status) &&
      report.created_by?.id === authStore.user?.id
    )
  }

  /** Create a report: the 'upr.create' page permission. */
  const canCreateReport = () => perms.canAdd('upr')
  /** Edit: own open report plus the 'upr.edit' page permission. */
  const canEditReport = (report: UprReport | null | undefined) => isOwnOpenReport(report) && perms.canEdit('upr')
  /** Delete: own open report plus the 'upr.delete' page permission. */
  const canDeleteReport = (report: UprReport | null | undefined) => isOwnOpenReport(report) && perms.canDelete('upr')
  /** Download the PDF: the 'upr.export' page permission. */
  const canExportReport = () => perms.canExport('upr')

  // ── Review workflow ──────────────────────────────────────────────
  // POST bodies: { remarks? } for submit/start-review/approve; return requires remarks.
  const changeStatus = (
    id: string,
    action: UprStatusAction,
    body: { remarks?: string } = {},
  ) => api.post<UprReport>(`/api/upr-report/${id}/${action}`, body)

  const getHistory = (id: string) =>
    api.get<UprStatusHistoryEntry[]>(`/api/upr-report/${id}/history`)

  /**
   * Only the report's assigned approver (any role), and never its creator or preparer —
   * nobody reviews their own work.
   */
  function isReviewerOf(report: UprReport | null | undefined): boolean {
    if (!report) return false
    const me = authStore.user?.id
    if (!me || report.created_by?.id === me || report.prepared_by?.id === me) return false
    return report.approved_by?.id === me
  }

  /** The action this user may take on the report right now, per the workflow table. */
  function availableActions(report: UprReport | null | undefined): UprStatusAction[] {
    if (!report) return []
    if (isOwnOpenReport(report)) return perms.canSubmit('upr') ? ['submit'] : []
    if (!isReviewerOf(report)) return []
    if (report.status === 'SUBMITTED') return ['start-review']
    if (report.status === 'UNDER_REVIEW') return ['approve', 'return']
    return []
  }

  // ── Sections (generic) ───────────────────────────────────────────
  function listSection<T>(section: UprSection, reportId: string, extra: Record<string, unknown> = {}) {
    return api.get<T[]>(`/api/upr/${section}${qs({ report_id: reportId, ...extra })}`)
  }
  function createSectionItem<T>(section: UprSection, body: Record<string, unknown>) {
    return api.post<T>(`/api/upr/${section}`, body)
  }
  function updateSectionItem<T>(section: UprSection, id: string, body: Record<string, unknown>) {
    return api.put<T>(`/api/upr/${section}/${id}`, body)
  }
  function deleteSectionItem(section: UprSection, id: string) {
    return api.del<void>(`/api/upr/${section}/${id}`)
  }
  function moveSectionItem(section: UprSection, id: string, position: number) {
    return api.patch<unknown>(`/api/upr/${section}/${id}/move`, { position })
  }

  return {
    listSection,
    listReports,
    getReport,
    getFullReport,
    createReport,
    updateReport,
    deleteReport,
    downloadPdf,
    fetchPdf,
    savePdf,
    pdfFileName,
    canCreateReport,
    canEditReport,
    canDeleteReport,
    canExportReport,
    changeStatus,
    getHistory,
    isReviewerOf,
    availableActions,
    createSectionItem,
    updateSectionItem,
    deleteSectionItem,
    moveSectionItem,
  }
}

/**
 * List state + CRUD for one UPR section of one report. Each section component owns one of
 * these; `filter` narrows the list (e.g. item_type for challenges vs opportunities) so the
 * move position sent to the API matches the list the user sees.
 */
export function useUprSection<T extends { id: string; sort_order: number }>(
  section: UprSection,
  reportId: MaybeRefOrGetter<string>,
  filter: Record<string, unknown> = {},
) {
  const upr = useUpr()
  const toast = useToast()

  const items = ref<T[]>([]) as Ref<T[]>
  const loading = ref(false)
  const busyId = ref<string | null>(null)

  async function load() {
    loading.value = true
    try {
      const rows = await upr.listSection<T>(section, toValue(reportId), filter)
      items.value = [...rows].sort((a, b) => a.sort_order - b.sort_order)
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load section')
    } finally {
      loading.value = false
    }
  }

  /** Uses rows already fetched (e.g. from GET /upr-report/:id/full) instead of a request. */
  function seed(rows: T[]) {
    items.value = [...rows].sort((a, b) => a.sort_order - b.sort_order)
  }

  /** Seeds when initial rows were provided, otherwise fetches the section. */
  function init(initial?: T[] | null) {
    if (initial) seed(initial)
    else load()
  }

  async function save(body: Record<string, unknown>, id?: string | null): Promise<boolean> {
    try {
      if (id) await upr.updateSectionItem<T>(section, id, body)
      else await upr.createSectionItem<T>(section, { report_id: toValue(reportId), ...filter, ...body })
      toast.success(id ? 'Entry updated' : 'Entry added')
      await load()
      return true
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save entry')
      return false
    }
  }

  async function remove(item: T): Promise<boolean> {
    busyId.value = item.id
    try {
      await upr.deleteSectionItem(section, item.id)
      toast.success('Entry removed')
      await load()
      return true
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove entry')
      return false
    } finally {
      busyId.value = null
    }
  }

  /** Moves the item one step up (-1) or down (+1). Positions are 1-based. */
  async function move(item: T, delta: -1 | 1) {
    const index = items.value.findIndex(i => i.id === item.id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= items.value.length) return
    busyId.value = item.id
    // Optimistic swap so the row moves immediately; reload restores truth on failure.
    const next = [...items.value]
    ;[next[index], next[target]] = [next[target], next[index]]
    items.value = next
    try {
      await upr.moveSectionItem(section, item.id, target + 1)
    } catch (err: any) {
      toast.error(err?.message || 'Failed to reorder')
      await load()
    } finally {
      busyId.value = null
    }
  }

  return { items, loading, busyId, load, seed, init, save, remove, move }
}

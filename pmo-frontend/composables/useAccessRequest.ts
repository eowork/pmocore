// Self-service page access requests (Request Access page and onboarding).
//
// A request names one system module and one or more of its pages:
//   POST /api/access-requests { requested_module: 'operations', requested_pages: ['operations_upr'], justification? }
// Picking pages in several modules sends one request per module. Approval assigns the module
// (module_assignments) and grants those pages (page_grants); what the user may do on them
// then follows their role's page permissions.
//
// Only University Operations and Infrastructure Projects can be requested
// (SELF_REQUESTABLE_MODULES); the administrative modules are granted explicitly by an admin.
import type { AccessRequest } from '~/utils/accessControl'
import { ACCESS_REQUEST_MODULE_OPTIONS, humanizeCode, labelForAccessModule } from '~/utils/accessControl'
import { SYSTEM_MODULE_CODES } from '~/composables/usePermissions'

export interface RequestablePage { code: string; name: string; description: string | null; note: string }
export interface RequestableModule { code: string; name: string; icon: string; note: string; pages: RequestablePage[] }
/** Module code -> selected page codes. */
export type PageSelection = Record<string, string[]>

/**
 * The only modules a user may request themselves. Every other module (Repairs, GAD, Reference
 * Data, Reviews, Activity, Website, User Management) is administrative and is granted to a user
 * explicitly by an administrator on Manage Access.
 */
export const SELF_REQUESTABLE_MODULES = ['operations', 'construction'] as const

/** What each requestable module is for, shown in the picker. */
const MODULE_INFO: Record<string, { icon: string; note: string }> = {
  operations: {
    icon: 'mdi-school-outline',
    note: 'Quarterly reporting of university offices across the four pillars — Higher Education, '
      + 'Advanced Education, Research and Technical Advisory.',
  },
  construction: {
    icon: 'mdi-office-building-cog-outline',
    note: 'Monitoring of the university\'s infrastructure and construction projects — contracts, '
      + 'schedules, physical progress and documents.',
  },
}

/** What each requestable page lets the user do, shown under its name. */
const PAGE_NOTES: Record<string, string> = {
  operations_bar: 'Encode and submit your office\'s quarterly physical and financial accomplishments '
    + '(BAR) per pillar for review.',
  operations_upr: 'Prepare your office\'s Unified Performance Report — initiatives, best practices, '
    + 'challenges and future goals — and submit it for review.',
  construction_infrastructure_projects: 'Browse infrastructure projects, encode new ones, update '
    + 'progress, milestones and attachments of projects you are assigned to, and submit them for review.',
}

export function useAccessRequest() {
  const api = useApi()
  const ac = useAccessControl()
  const authStore = useAuthStore()
  const { isPageCodeGranted } = usePermissions()

  const catalog = ref<RequestableModule[]>([])
  const myRequests = ref<AccessRequest[]>([])
  const loading = ref(false)

  /**
   * Every active page by module. Names come from the module/page lists; a role that may not
   * read them falls back to the page_routes on the user, labelled from their codes.
   */
  async function loadCatalog() {
    try {
      const [modules, pages] = await Promise.all([ac.listModules(), ac.listPages()])
      catalog.value = modules
        .filter(m => m.is_active && isSelfRequestable(m.code))
        .map(m => moduleEntry(m.code, m.name, pages
          .filter(p => p.module.id === m.id && p.is_active)
          .map(p => pageEntry(p.code, p.name, p.description))))
    } catch {
      // The module/page lists are not readable by every role: build from page_routes instead.
      const byModule = new Map<string, RequestableModule>()
      const assigned = new Map((authStore.user?.moduleAssignments ?? []).map(a => [a.code, a.name]))
      for (const p of authStore.user?.pageRoutes ?? []) {
        if (!isSelfRequestable(p.module)) continue
        let m = byModule.get(p.module)
        if (!m) {
          m = moduleEntry(p.module, assigned.get(p.module) ?? humanizeCode(p.module), [])
          byModule.set(p.module, m)
        }
        const name = humanizeCode(p.code.startsWith(`${p.module}_`) ? p.code.slice(p.module.length + 1) : p.code)
        m.pages.push(pageEntry(p.code, name, null))
      }
      catalog.value = [...byModule.values()]
    }
    // Module order: as listed in SELF_REQUESTABLE_MODULES.
    catalog.value.sort((a, b) =>
      SELF_REQUESTABLE_MODULES.indexOf(a.code as any) - SELF_REQUESTABLE_MODULES.indexOf(b.code as any))
  }

  function isSelfRequestable(moduleCode: string): boolean {
    return (SELF_REQUESTABLE_MODULES as readonly string[]).includes(moduleCode)
  }
  function moduleEntry(code: string, name: string, pages: RequestablePage[]): RequestableModule {
    const info = MODULE_INFO[code]
    return { code, name, icon: info?.icon ?? 'mdi-view-module', note: info?.note ?? '', pages }
  }
  function pageEntry(code: string, name: string, description: string | null): RequestablePage {
    return { code, name, description, note: PAGE_NOTES[code] ?? description ?? '' }
  }

  async function loadMine() {
    try {
      myRequests.value = await api.get<AccessRequest[]>('/api/access-requests/mine')
    } catch { /* non-fatal */ }
  }

  async function load() {
    loading.value = true
    try {
      await Promise.all([loadCatalog(), loadMine()])
    } finally {
      loading.value = false
    }
  }

  /** Page codes in a pending request. */
  const pendingPages = computed(() => new Set(
    myRequests.value.filter(r => r.status === 'PENDING').flatMap(r => r.requested_pages ?? []),
  ))

  /** Modules with at least one page the user neither holds nor has asked for. */
  const requestable = computed<RequestableModule[]>(() =>
    catalog.value
      .map(m => ({
        ...m,
        pages: m.pages.filter(p => !isPageCodeGranted(p.code) && !pendingPages.value.has(p.code)),
      }))
      .filter(m => m.pages.length > 0),
  )

  // Legacy requests name the old module keys ('coi', 'university_operations'): label those too.
  const moduleName = (code: string) =>
    catalog.value.find(m => m.code === code)?.name
    ?? (ACCESS_REQUEST_MODULE_OPTIONS.some(o => o.value === code) ? labelForAccessModule(code) : humanizeCode(code))
  const pageName = (code: string) =>
    catalog.value.flatMap(m => m.pages).find(p => p.code === code)?.name ?? humanizeCode(code)
  /** Name and note of a page, for showing what a requested page is for. */
  const pageInfo = (code: string): { code: string; name: string; note: string } => {
    const p = catalog.value.flatMap(m => m.pages).find(x => x.code === code)
    return { code, name: p?.name ?? humanizeCode(code), note: p?.note ?? PAGE_NOTES[code] ?? '' }
  }

  /** Frontend module key (?module=coi from the middleware) -> system module code. */
  const moduleCodeFor = (key: string) => SYSTEM_MODULE_CODES[key] ?? key

  /** One request per module with pages selected. Returns how many were sent. */
  async function submit(selection: PageSelection, justification?: string): Promise<number> {
    const entries = Object.entries(selection).filter(([, pages]) => pages.length)
    for (const [module, pages] of entries) {
      await api.post('/api/access-requests', {
        requested_module: module,
        requested_pages: pages,
        justification: justification || undefined,
      })
    }
    return entries.length
  }

  /** "Module · Page A, Page B" for a request (legacy rows show their level). */
  function describeRequest(r: AccessRequest): { module: string; pages: string[] } {
    return {
      module: moduleName(r.requested_module),
      pages: r.requested_pages?.length ? r.requested_pages.map(pageName) : (r.requested_level ? [r.requested_level] : []),
    }
  }

  return {
    catalog, myRequests, loading, requestable, isSelfRequestable,
    load, loadCatalog, loadMine, submit, moduleName, pageName, pageInfo, moduleCodeFor, describeRequest,
  }
}

/** Number of pages selected across modules. */
export function countSelected(selection: PageSelection): number {
  return Object.values(selection).reduce((n, pages) => n + pages.length, 0)
}

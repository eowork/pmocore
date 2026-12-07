// Self-service page access requests (Request Access page and onboarding).
//
// A request names one system module and one or more of its pages:
//   POST /api/access-requests { requested_module: 'operations', requested_pages: ['operations_upr'], justification? }
// Picking pages in several modules sends one request per module. Approval assigns the module
// (module_assignments) and grants those pages (page_grants); what the user may do on them
// then follows their role's page permissions.
import type { AccessRequest } from '~/utils/accessControl'
import { humanizeCode } from '~/utils/accessControl'
import { SYSTEM_MODULE_CODES } from '~/composables/usePermissions'

export interface RequestablePage { code: string; name: string; description: string | null }
export interface RequestableModule { code: string; name: string; pages: RequestablePage[] }
/** Module code -> selected page codes. */
export type PageSelection = Record<string, string[]>

/** Pages granted by role alone, never requested. */
const NON_REQUESTABLE_PAGES = new Set(['user_management_access_control'])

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
        .filter(m => m.is_active)
        .map(m => ({
          code: m.code,
          name: m.name,
          pages: pages
            .filter(p => p.module.id === m.id && p.is_active)
            .map(p => ({ code: p.code, name: p.name, description: p.description })),
        }))
    } catch {
      const byModule = new Map<string, RequestableModule>()
      const assigned = new Map((authStore.user?.moduleAssignments ?? []).map(a => [a.code, a.name]))
      for (const p of authStore.user?.pageRoutes ?? []) {
        let m = byModule.get(p.module)
        if (!m) {
          m = { code: p.module, name: assigned.get(p.module) ?? humanizeCode(p.module), pages: [] }
          byModule.set(p.module, m)
        }
        const name = humanizeCode(p.code.startsWith(`${p.module}_`) ? p.code.slice(p.module.length + 1) : p.code)
        m.pages.push({ code: p.code, name, description: p.route })
      }
      catalog.value = [...byModule.values()]
    }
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
        pages: m.pages.filter(p =>
          !NON_REQUESTABLE_PAGES.has(p.code) && !isPageCodeGranted(p.code) && !pendingPages.value.has(p.code)),
      }))
      .filter(m => m.pages.length > 0),
  )

  const moduleName = (code: string) => catalog.value.find(m => m.code === code)?.name ?? humanizeCode(code)
  const pageName = (code: string) =>
    catalog.value.flatMap(m => m.pages).find(p => p.code === code)?.name ?? humanizeCode(code)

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
    catalog, myRequests, loading, requestable,
    load, loadMine, submit, moduleName, pageName, moduleCodeFor, describeRequest,
  }
}

/** Number of pages selected across modules. */
export function countSelected(selection: PageSelection): number {
  return Object.values(selection).reduce((n, pages) => n + pages.length, 0)
}

// Access Control — typed client for the access-control module (all under /api):
//   /system-module        modules        (list: any role; create/update/delete: SuperAdmin)
//   /page-module          module pages   (list: any role; create/update/delete: SuperAdmin)
//   /permission           permissions    (Admin, SuperAdmin) — each may belong to one page
//   /role                 roles          (Admin, SuperAdmin) — each lists its permissions
//   /role-permission      role <-> permission links (Admin, SuperAdmin)
// Lists are paginated ({ data, meta }, limit max 100); fetchAll() walks every page.

export interface AcPaginated<T> {
  data: T[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

export interface AcSystemModule {
  id: string
  name: string
  code: string
  description: string | null
  sort_order: number
  is_active: boolean
}

export interface AcPageModule {
  id: string
  module: { id: string; code?: string; name?: string }
  name: string
  code: string
  route: string
  description: string | null
  sort_order: number
  is_active: boolean
}

export interface AcPermission {
  id: string
  name: string
  display_name: string | null
  description: string | null
  resource: string
  action: string
  module: string | null
  page_module: {
    id: string
    code: string
    name: string
    is_active: boolean
    module: { id: string; code: string; name: string }
  } | null
  is_system: boolean
}

export interface AcRole {
  id: string
  name: string
  display_name: string | null
  description: string | null
  rank: number | null
  is_system: boolean
  is_protected: boolean
  user_count: number
  permissions: { id: string; name: string; display_name: string | null; page_module: { id: string; code: string; name: string } | null }[]
}

export type AcSystemModuleInput = Omit<AcSystemModule, 'id'>
export interface AcPageModuleInput {
  module_id: string
  name: string
  code: string
  route: string
  description: string | null
  sort_order: number
  is_active: boolean
}
export interface AcPermissionInput {
  name: string
  display_name: string | null
  description: string | null
  resource: string
  action: string
  page_module_id: string | null
}
export interface AcRoleInput {
  name: string
  display_name: string | null
  description: string | null
  rank: number | null
}

/** Lowercase letters and digits, words joined by "-" or "_" — the backend's code rule. */
export const AC_CODE_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/
/** Permission names also allow "." between words, e.g. "coi.project.edit". */
export const AC_PERMISSION_NAME_PATTERN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/
export const AC_ROLE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9 _-]*$/

export function useAccessControl() {
  const api = useApi()

  /** Every row of a paginated list, 100 at a time. */
  async function fetchAll<T>(path: string, params: Record<string, string> = {}): Promise<T[]> {
    const rows: T[] = []
    let page = 1
    for (;;) {
      const qs = new URLSearchParams({ ...params, page: String(page), limit: '100' })
      const res = await api.get<AcPaginated<T>>(`${path}?${qs}`)
      rows.push(...res.data)
      if (page >= (res.meta?.totalPages ?? 1)) break
      page++
    }
    return rows
  }

  return {
    // Modules
    listModules: () => fetchAll<AcSystemModule>('/api/system-module', { sort: 'sort_order', order: 'asc' }),
    createModule: (body: AcSystemModuleInput) => api.post<AcSystemModule>('/api/system-module', body),
    updateModule: (id: string, body: Partial<AcSystemModuleInput>) => api.patch<AcSystemModule>(`/api/system-module/${id}`, body),
    deleteModule: (id: string) => api.del<void>(`/api/system-module/${id}`),

    // Module pages
    listPages: () => fetchAll<AcPageModule>('/api/page-module', { sort: 'sort_order', order: 'asc' }),
    createPage: (body: AcPageModuleInput) => api.post<AcPageModule>('/api/page-module', body),
    updatePage: (id: string, body: Partial<AcPageModuleInput>) => api.patch<AcPageModule>(`/api/page-module/${id}`, body),
    deletePage: (id: string) => api.del<void>(`/api/page-module/${id}`),

    // Permissions
    listPermissions: () => fetchAll<AcPermission>('/api/permission', { sort: 'name', order: 'asc' }),
    createPermission: (body: AcPermissionInput) => api.post<AcPermission>('/api/permission', body),
    updatePermission: (id: string, body: Partial<AcPermissionInput>) => api.patch<AcPermission>(`/api/permission/${id}`, body),
    deletePermission: (id: string) => api.del<void>(`/api/permission/${id}`),

    // Roles
    listRoles: () => fetchAll<AcRole>('/api/role', { sort: 'name', order: 'asc' }),
    createRole: (body: AcRoleInput) => api.post<AcRole>('/api/role', body),
    updateRole: (id: string, body: Partial<AcRoleInput>) => api.patch<AcRole>(`/api/role/${id}`, body),
    deleteRole: (id: string) => api.del<void>(`/api/role/${id}`),

    // Role <-> permission
    grantRolePermission: (roleId: string, permissionId: string) =>
      api.post('/api/role-permission', { role_id: roleId, permission_id: permissionId }),
    revokeRolePermission: (roleId: string, permissionId: string) =>
      api.del<void>(`/api/role-permission/${roleId}/${permissionId}`),
  }
}

/** "Name" or the code when no name, for selects. */
export function acPermissionLabel(p: Pick<AcPermission, 'name' | 'display_name'>): string {
  return p.display_name ? `${p.display_name} (${p.name})` : p.name
}

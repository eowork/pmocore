<script setup lang="ts">
// Phase HR-5: Dedicated Access Control page (Directive 184)
//
// Module Scope -> user module assignments (/api/user-module-assignment): which system modules
//   the user may see at all.
// Page Access  -> user page assignments (/api/user/page-assignment): which pages of an assigned
//   module the user may open. No page grants in a module = every page of it is open.
//   The Level column still writes the per-module CRUD level through the permission overrides
//   (/api/users/:id/permissions), which decide add/edit/approve rights.
// Pillar Access -> unchanged.
definePageMeta({
  middleware: ['auth', 'permission'],
})

const route = useRoute()
const router = useRouter()
const api = useApi()
const toast = useToast()

const userId = route.params.id as string

if (!userId) {
  router.push('/users')
}

const loading = ref(true)
const userDisplayName = ref('')
// The User Management module only makes sense for Admin/SuperAdmin target users — a
// Staff/Viewer/Contractor account has no User Management screen to gate.
const targetUserIsAdmin = ref(false)

// Tab state
const activeTab = ref('modules')

interface Paginated<T> { data: T[]; meta: { total: number } }

// ── Catalogue: system modules and their pages ─────────────────────────
interface SystemModule {
  id: string
  code: string
  name: string
  description: string | null
  sort_order: number
  is_active: boolean
}

interface PageModule {
  id: string
  code: string
  name: string
  route: string
  description: string | null
  sort_order: number
  is_active: boolean
  module: { id: string; code?: string; name?: string }
}

const systemModules = ref<SystemModule[]>([])
const pageModules = ref<PageModule[]>([])

async function fetchCatalogue() {
  try {
    const [mods, pages] = await Promise.all([
      api.get<Paginated<SystemModule>>('/api/system-module?limit=100&sort=sort_order&order=asc'),
      api.get<Paginated<PageModule>>('/api/page-module?limit=100&sort=sort_order&order=asc'),
    ])
    systemModules.value = mods.data.filter(m => m.is_active)
    pageModules.value = pages.data
  } catch (err: unknown) {
    const apiError = err as { message?: string }
    toast.error(apiError.message || 'Failed to load modules and pages')
  }
}

// Modules offered for this user — User Management is hidden for a non-Admin target user.
const visibleModules = computed(() =>
  systemModules.value.filter(m => targetUserIsAdmin.value || m.code !== 'user_management'),
)

function pagesOf(moduleId: string): PageModule[] {
  return pageModules.value.filter(p => p.module.id === moduleId)
}

// ── Module assignments (/api/user-module-assignment) ──────────────────
interface ModuleAssignment {
  id: string
  system_module: { id: string; code?: string; name?: string } | null
  /** 'ALL' marks a legacy all-modules row (no system module). */
  legacy_module: string | null
  assigned_at: string
}

const moduleAssignments = ref<ModuleAssignment[]>([])
const modulesLoading = ref(false)
const moduleBusy = ref(false)

async function fetchModuleAssignments() {
  if (!userId) return
  try {
    modulesLoading.value = true
    const res = await api.get<Paginated<ModuleAssignment>>(
      `/api/user-module-assignment?user_id=${userId}&limit=100`,
    )
    moduleAssignments.value = res.data
  } catch {
    // Don't show error toast - assignments may not exist yet
  } finally {
    modulesLoading.value = false
  }
}

/** Legacy "All Modules" rows: they cover every module and lock the individual checkboxes. */
const legacyAllRows = computed(() =>
  moduleAssignments.value.filter(a => !a.system_module && a.legacy_module === 'ALL'),
)
const hasLegacyAll = computed(() => legacyAllRows.value.length > 0)

function assignmentFor(moduleId: string): ModuleAssignment | undefined {
  return moduleAssignments.value.find(a => a.system_module?.id === moduleId)
}

// Check if module is assigned
function isModuleAssigned(moduleId: string): boolean {
  return hasLegacyAll.value || !!assignmentFor(moduleId)
}

// Individual modules are locked while a legacy All Modules row exists.
function isModuleDisabled(): boolean {
  return hasLegacyAll.value || moduleBusy.value
}

/** All Modules: a legacy ALL row, or every visible module assigned one by one. */
const allModulesChecked = computed(
  () => hasLegacyAll.value
    || (visibleModules.value.length > 0 && visibleModules.value.every(m => !!assignmentFor(m.id))),
)

const assignedModuleNames = computed(() => {
  if (hasLegacyAll.value) return ['All Modules']
  return moduleAssignments.value
    .filter(a => a.system_module)
    .map(a => a.system_module!.name || a.system_module!.code || a.system_module!.id)
})

// Handle module assignment change
async function handleModuleChange(mod: SystemModule, checked: boolean) {
  moduleBusy.value = true
  try {
    if (checked) {
      await api.post('/api/user-module-assignment', { user_id: userId, module_id: mod.id })
      toast.success(`${mod.name} module assigned`)
    } else {
      const assignment = assignmentFor(mod.id)
      if (assignment) {
        // The backend also deletes the user's page grants under this module.
        await api.del(`/api/user-module-assignment/${assignment.id}`)
        toast.success(`${mod.name} module removed`)
      }
    }
  } catch (err: unknown) {
    const apiError = err as { message?: string }
    toast.error(apiError.message || 'Failed to update module assignment')
  } finally {
    moduleBusy.value = false
    await Promise.all([fetchModuleAssignments(), fetchPageGrants()])
  }
}

// All Modules: checking assigns every missing module; unchecking asks first, then removes
// the legacy ALL row or every module assignment (and with it every page grant).
const revokeModulesDialog = ref(false)

async function handleAllModulesChange(checked: boolean) {
  if (!checked) {
    revokeModulesDialog.value = true
    return
  }
  moduleBusy.value = true
  try {
    // Sequential, so a long list does not trip the rate limiter.
    for (const mod of visibleModules.value) {
      if (!assignmentFor(mod.id)) {
        await api.post('/api/user-module-assignment', { user_id: userId, module_id: mod.id })
      }
    }
    toast.success('All modules assigned')
  } catch (err: unknown) {
    const apiError = err as { message?: string; status?: number }
    toast.error(apiError.status === 429 ? 'Too many requests. Please wait and try again.' : (apiError.message || 'Failed to assign all modules'))
  } finally {
    moduleBusy.value = false
    await Promise.all([fetchModuleAssignments(), fetchPageGrants()])
  }
}

async function revokeAllModuleAssignments() {
  revokeModulesDialog.value = false
  moduleBusy.value = true
  try {
    for (const a of moduleAssignments.value) {
      await api.del(`/api/user-module-assignment/${a.id}`)
    }
    toast.success('All module assignments removed')
  } catch (err: unknown) {
    const apiError = err as { message?: string; status?: number }
    toast.error(apiError.status === 429 ? 'Too many requests. Please wait and try again.' : (apiError.message || 'Failed to remove module assignments'))
  } finally {
    moduleBusy.value = false
    await Promise.all([fetchModuleAssignments(), fetchPageGrants()])
  }
}

// ── Page grants (/api/user/page-assignment) ───────────────────────────
interface PageGrant {
  id: string
  user_module_assignment_id: string
  page: { id: string; code: string; name: string; module: { id: string } }
}

const pageGrants = ref<PageGrant[]>([])
const pagesLoading = ref(false)
const pageBusy = ref(false)

async function fetchPageGrants() {
  if (!userId) return
  try {
    pagesLoading.value = true
    const res = await api.get<Paginated<PageGrant>>(`/api/user/page-assignment?user_id=${userId}&limit=100`)
    pageGrants.value = res.data
  } catch {
    // Don't show error toast - grants may not exist yet
  } finally {
    pagesLoading.value = false
  }
}

function grantFor(pageId: string): PageGrant | undefined {
  return pageGrants.value.find(g => g.page.id === pageId)
}

function grantsInModule(moduleId: string): PageGrant[] {
  return pageGrants.value.filter(g => g.page.module.id === moduleId)
}

/** Page grants hang off a real module assignment; a legacy ALL row cannot hold them. */
function canGrantPages(moduleId: string): boolean {
  return !!assignmentFor(moduleId)
}

async function handlePageChange(mod: SystemModule, page: PageModule, checked: boolean) {
  const assignment = assignmentFor(mod.id)
  if (!assignment) return
  pageBusy.value = true
  try {
    if (checked) {
      await api.post('/api/user/page-assignment', {
        user_module_assignment_id: assignment.id,
        page_module_id: page.id,
      })
      toast.success(`${page.name} page granted`)
    } else {
      const grant = grantFor(page.id)
      if (grant) {
        await api.del(`/api/user/page-assignment/${grant.id}`)
        // Removing the last grant lifts the restriction: every page of the module opens.
        toast.success(
          grantsInModule(mod.id).length === 1
            ? `${page.name} removed — no page restrictions left, every ${mod.name} page is open`
            : `${page.name} page removed`,
        )
      }
    }
  } catch (err: unknown) {
    const apiError = err as { message?: string }
    toast.error(apiError.message || 'Failed to update page access')
  } finally {
    pageBusy.value = false
    await fetchPageGrants()
  }
}

// Grant every active page of every assigned module.
async function grantAllPages() {
  pageBusy.value = true
  try {
    for (const mod of visibleModules.value) {
      const assignment = assignmentFor(mod.id)
      if (!assignment) continue
      for (const page of pagesOf(mod.id)) {
        if (page.is_active && !grantFor(page.id)) {
          await api.post('/api/user/page-assignment', {
            user_module_assignment_id: assignment.id,
            page_module_id: page.id,
          })
        }
      }
    }
    toast.success('All pages of the assigned modules granted')
  } catch (err: unknown) {
    const apiError = err as { message?: string; status?: number }
    toast.error(apiError.status === 429 ? 'Too many requests. Please wait and try again.' : (apiError.message || 'Failed to grant all pages'))
  } finally {
    pageBusy.value = false
    await fetchPageGrants()
  }
}

// Show confirmation dialog for clearing page restrictions
const revokeConfirmDialog = ref(false)
function confirmRevokeAll() {
  revokeConfirmDialog.value = true
}

// Delete every page grant: each assigned module goes back to "all pages open".
async function clearPageRestrictions() {
  revokeConfirmDialog.value = false
  pageBusy.value = true
  try {
    for (const grant of pageGrants.value) {
      await api.del(`/api/user/page-assignment/${grant.id}`)
    }
    toast.success('Page restrictions cleared — every page of the assigned modules is open')
  } catch (err: unknown) {
    const apiError = err as { message?: string; status?: number }
    toast.error(apiError.status === 429 ? 'Too many requests. Please wait and try again.' : (apiError.message || 'Failed to clear page restrictions'))
  } finally {
    pageBusy.value = false
    await fetchPageGrants()
  }
}

type AccessState = 'unassigned' | 'granted' | 'open' | 'restricted'

function pageState(mod: SystemModule, page: PageModule): AccessState {
  if (!isModuleAssigned(mod.id)) return 'unassigned'
  if (grantFor(page.id)) return 'granted'
  return grantsInModule(mod.id).length ? 'restricted' : 'open'
}

const STATE_META: Record<AccessState, { label: string; color: string }> = {
  unassigned: { label: 'Not Assigned', color: 'grey' },
  granted: { label: 'Granted', color: 'success' },
  open: { label: 'All Pages', color: 'info' },
  restricted: { label: 'Not Granted', color: 'error' },
}

function moduleStatus(mod: SystemModule): { label: string; color: string } {
  if (!isModuleAssigned(mod.id)) return STATE_META.unassigned
  const granted = grantsInModule(mod.id).length
  if (!granted) return STATE_META.open
  return { label: `${granted} of ${pagesOf(mod.id).filter(p => p.is_active).length} Pages`, color: 'success' }
}

// ── Levels: permission overrides (/api/users/:id/permissions) ─────────
interface PermissionOverride {
  id: string
  user_id: string
  module_key: string
  can_access: boolean
  granted_level: string | null
}

// Layer 3 module CRUD tiers (technical-reference/architecture.md) — mirrors
// pmo-backend/src/common/enums/access-level.enum.ts AccessLevel.
const LEVEL_OPTIONS = ['Viewer', 'Contributor', 'Approver', 'Manager']

// University Operations approval authority is reserved for Admin/SuperAdmin only —
// it is NOT delegable via a module-level grant, because an Approver/Manager level on
// any of these 3 keys also unlocks admin/pending-reviews.vue's Approve/Reject/Unlock
// actions for the shared FY+quarter report (one submission covers every pillar at
// once — see quarterly_reports schema). Granting Approver/Manager here would hand out
// that admin-only authority through the back door, so these keys only ever offer
// Viewer/Contributor.
const UO_APPROVAL_RESTRICTED_KEYS = [
  'university_operations',
  'university-operations-physical',
  'university-operations-financial',
]

/**
 * System module code -> the override keys its level is written to. Modules not listed have
 * no CRUD level. University Operations writes the parent and both pillar sub-modules, the
 * same cascade the old grant used, so the Physical/Financial pages follow the parent.
 */
const LEVEL_KEYS: Record<string, string[]> = {
  operations: UO_APPROVAL_RESTRICTED_KEYS,
  construction: ['coi'],
  repair: ['repairs'],
  reference_data: ['contractors', 'funding_sources'],
  user_management: ['users'],
}

function getLevelOptions(moduleKey: string): string[] {
  if (UO_APPROVAL_RESTRICTED_KEYS.includes(moduleKey)) return ['Viewer', 'Contributor']
  return LEVEL_OPTIONS
}

const permissionOverrides = ref<PermissionOverride[]>([])
const permissionsLoading = ref(false)

// Fetch permission overrides
async function fetchPermissions() {
  if (!userId) return
  try {
    permissionsLoading.value = true
    const response = await api.get<PermissionOverride[]>(`/api/users/${userId}/permissions`)
    permissionOverrides.value = response
  } catch {
    // Don't show error toast - permissions may not exist yet
  } finally {
    permissionsLoading.value = false
  }
}

// Check if module has override
function hasOverride(moduleKey: string): boolean {
  return permissionOverrides.value.some(p => p.module_key === moduleKey)
}

// Get override access value
function getOverrideAccess(moduleKey: string): boolean | null {
  const override = permissionOverrides.value.find(p => p.module_key === moduleKey)
  return override ? override.can_access : null
}

function levelKeysOf(mod: SystemModule): string[] {
  return LEVEL_KEYS[mod.code] ?? []
}

/** The level shown for a module: its first key's granted level, or empty when none is set. */
function getModuleLevel(mod: SystemModule): string | null {
  const key = levelKeysOf(mod)[0]
  if (!key) return null
  const override = permissionOverrides.value.find(p => p.module_key === key)
  return override?.can_access ? override.granted_level || 'Viewer' : null
}

// Handle CRUD level change for an assigned module (Layer 3 tier — Viewer/Contributor/Approver/Manager)
async function handleLevelChange(mod: SystemModule, level: string | null) {
  const keys = levelKeysOf(mod)
  if (!keys.length) return
  try {
    if (level) {
      await api.post(`/api/users/${userId}/permissions/bulk`, {
        updates: keys.map(module_key => ({ module_key, can_access: true, granted_level: level })),
      })
      toast.success(`${level} level set for ${mod.name}`)
    } else {
      // Cleared: drop the overrides, so the module has no CRUD level (read-only).
      await api.post(`/api/users/${userId}/permissions/bulk`, {
        updates: keys.map(module_key => ({ module_key, can_access: null })),
      })
      toast.success(`${mod.name} level cleared`)
    }
  } catch (err: unknown) {
    const apiError = err as { message?: string }
    toast.error(apiError.message || 'Failed to update access level')
  } finally {
    await fetchPermissions()
  }
}

// Reset all levels (overrides) of the visible modules
async function resetAllOverrides() {
  try {
    const keys = visibleModules.value.flatMap(levelKeysOf).filter(hasOverride)
    if (keys.length === 0) {
      toast.info('No levels to reset')
      return
    }
    const updates = keys.map(module_key => ({ module_key, can_access: null }))
    await api.post(`/api/users/${userId}/permissions/bulk`, { updates })
    toast.success('All levels cleared')
    await fetchPermissions()
  } catch (err: unknown) {
    const apiError = err as { message?: string; status?: number }
    toast.error(apiError.status === 429 ? 'Too many requests. Please wait and try again.' : (apiError.message || 'Failed to reset levels'))
  }
}

// Phase HV: Pillar tab requires parent UO access AND at least one sub-module accessible (Directive 219)
const showPillarTab = computed(() => {
  if (getOverrideAccess('university_operations') === false) return false
  const physRevoked = getOverrideAccess('university-operations-physical') === false
  const finRevoked = getOverrideAccess('university-operations-financial') === false
  return !(physRevoked && finRevoked)
})

watch(showPillarTab, (visible) => {
  if (!visible && activeTab.value === 'pillars') {
    activeTab.value = 'modules'
  }
})

// Fetch user name for display
async function fetchUserName() {
  try {
    const response = await api.get<{
      first_name: string
      last_name: string
      roles?: Array<{ name: string; is_superadmin: boolean }>
    }>(`/api/users/${userId}`)
    userDisplayName.value = `${response.first_name} ${response.last_name}`
    targetUserIsAdmin.value = (response.roles ?? []).some(
      r => r.is_superadmin || r.name === 'Admin' || r.name === 'SuperAdmin',
    )
  } catch {
    userDisplayName.value = 'User'
  }
}

// --- Pillar Assignments (Phase HN, Directive 160) ---

const PILLAR_OPTIONS = [
  { value: 'HIGHER_EDUCATION', label: 'Higher Education Program' },
  { value: 'ADVANCED_EDUCATION', label: 'Advanced Education Program' },
  { value: 'RESEARCH', label: 'Research Program' },
  { value: 'TECHNICAL_ADVISORY', label: 'Technical Advisory Extension Program' },
]

const selectedPillars = ref<string[]>([])
const pillarsLoading = ref(false)

async function fetchPillarAssignments() {
  if (!userId) return
  pillarsLoading.value = true
  try {
    selectedPillars.value = await api.get<string[]>(`/api/users/${userId}/pillar-assignments`)
  } catch { /* ignore — no assignments yet */ } finally {
    pillarsLoading.value = false
  }
}

// In array mode (v-model bound to selectedPillars with :value), Vuetify emits the new
// selection array — or null when the selection is cleared. Both must be accepted.
async function handlePillarToggle(pillarType: string, checked: string[] | boolean | null) {
  const isChecked = Array.isArray(checked) ? checked.includes(pillarType) : !!checked
  const pillarLabel = PILLAR_OPTIONS.find(p => p.value === pillarType)?.label || pillarType
  try {
    if (isChecked) {
      await api.post(`/api/users/${userId}/pillar-assignments`, { pillar_type: pillarType })
      toast.success(`${pillarLabel} access granted`)
    } else {
      await api.del(`/api/users/${userId}/pillar-assignments/${pillarType}`)
      toast.success(`${pillarLabel} access revoked`)
    }
  } catch (err: any) {
    toast.error(err.message || 'Failed to update pillar access')
    await fetchPillarAssignments()
  }
}

// Navigation
function goBack() {
  router.back()
}

function goToEditProfile() {
  router.push(`/users/edit-${userId}`)
}

onMounted(async () => {
  loading.value = true
  await Promise.all([
    fetchUserName(),
    fetchCatalogue(),
    fetchPermissions(),
    fetchModuleAssignments(),
    fetchPageGrants(),
    fetchPillarAssignments(),
  ])
  loading.value = false
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="d-flex justify-space-between align-center mb-4">
      <div class="d-flex align-center ga-3">
        <v-btn icon="mdi-arrow-left" variant="text" @click="goBack" />
        <div>
          <h1 class="text-h4 font-weight-bold text-grey-darken-3">
            Manage Access — {{ userDisplayName }}
          </h1>
          <p class="text-subtitle-1 text-grey-darken-1">
            Module, page, and pillar permissions
          </p>
        </div>
      </div>
      <v-btn color="primary" variant="outlined" prepend-icon="mdi-pencil" @click="goToEditProfile">
        Edit Profile
      </v-btn>
    </div>

    <!-- Loading State -->
    <v-card v-if="loading" class="pa-6">
      <v-skeleton-loader type="article, actions" />
    </v-card>

    <!-- Tabs Card -->
    <v-card v-else>
      <v-tabs v-model="activeTab" color="primary">
        <v-tab value="modules">Module Scope</v-tab>
        <v-tab value="permissions">Page Access</v-tab>
        <v-tab v-if="showPillarTab" value="pillars">Pillar Access</v-tab>
      </v-tabs>

      <v-divider />

      <v-window v-model="activeTab">
        <!-- Module Scope Tab -->
        <v-window-item value="modules">
          <v-card-text class="pa-6">
            <v-alert type="info" variant="tonal" density="compact" icon="mdi-view-module" class="mb-4">
              <div class="text-subtitle-2 mb-1">Module Scope</div>
              <div class="text-caption">
                Assign which modules this user can see. A module that is not assigned is hidden
                or locked in the sidebar, and its pending reviews are not shown. Removing a
                module also removes the user's page grants under it.
                Selecting "All Modules" assigns every module.
              </div>
            </v-alert>

            <div v-if="modulesLoading && !moduleAssignments.length" class="text-center pa-4">
              <v-progress-circular indeterminate color="primary" />
            </div>

            <v-list v-else density="comfortable">
              <v-list-item
                v-for="mod in visibleModules"
                :key="mod.id"
                :disabled="isModuleDisabled()"
              >
                <template #prepend>
                  <v-checkbox
                    :model-value="isModuleAssigned(mod.id)"
                    hide-details
                    density="compact"
                    color="primary"
                    :disabled="isModuleDisabled()"
                    @update:model-value="(val: boolean | null) => handleModuleChange(mod, !!val)"
                  />
                </template>
                <v-list-item-title class="font-weight-medium">{{ mod.name }}</v-list-item-title>
                <v-list-item-subtitle>{{ mod.description }}</v-list-item-subtitle>
              </v-list-item>

              <v-list-item :disabled="moduleBusy">
                <template #prepend>
                  <v-checkbox
                    :model-value="allModulesChecked"
                    hide-details
                    density="compact"
                    color="primary"
                    :disabled="moduleBusy"
                    @update:model-value="(val: boolean | null) => handleAllModulesChange(!!val)"
                  />
                </template>
                <v-list-item-title class="font-weight-medium">
                  All Modules
                  <v-chip size="x-small" color="purple" variant="tonal" class="ml-2">
                    Full Access
                  </v-chip>
                </v-list-item-title>
                <v-list-item-subtitle>Assign every module listed above</v-list-item-subtitle>
              </v-list-item>
            </v-list>

            <v-divider class="my-4" />
            <div class="text-caption text-grey">
              <strong>Current Assignments:</strong>
              <span v-if="assignedModuleNames.length === 0" class="ml-2">None assigned</span>
              <v-chip
                v-for="name in assignedModuleNames"
                :key="name"
                size="small"
                color="primary"
                variant="tonal"
                class="ml-2"
              >
                {{ name }}
              </v-chip>
            </div>

            <v-alert
              v-if="hasLegacyAll"
              type="success"
              variant="tonal"
              density="compact"
              icon="mdi-check-circle"
              class="mt-4"
            >
              User has a legacy <strong>All Modules</strong> assignment. Uncheck "All Modules"
              to assign modules one by one (needed for page grants).
            </v-alert>
          </v-card-text>
        </v-window-item>

        <!-- Page Access Tab -->
        <v-window-item value="permissions">
          <v-card-text class="pa-6">
            <v-alert type="info" variant="tonal" density="compact" icon="mdi-shield-account" class="mb-4">
              <div class="text-subtitle-2 mb-1">Page Access</div>
              <div class="text-caption">
                Choose which pages of each assigned module the user can open. A module with
                <strong>no pages checked is fully open</strong>; once a page is checked, only
                the checked pages are open. Assign the module in Module Scope first.
                The Level sets what the user can do in the module (Viewer, Contributor,
                Approver, Manager).
              </div>
            </v-alert>

            <div class="d-flex justify-space-between align-center mb-4">
              <div class="text-subtitle-2 text-grey-darken-2">Page Permissions</div>
              <div class="d-flex ga-2">
                <v-btn size="small" variant="outlined" color="success" prepend-icon="mdi-check-all" :disabled="pageBusy || !pageModules.length" @click="grantAllPages">
                  Grant All
                </v-btn>
                <v-btn size="small" variant="outlined" color="error" prepend-icon="mdi-close-circle-outline" :disabled="pageBusy || !pageGrants.length" @click="confirmRevokeAll">
                  Clear Restrictions
                </v-btn>
                <v-btn size="small" variant="outlined" prepend-icon="mdi-refresh" :disabled="permissionsLoading" @click="resetAllOverrides">
                  Reset Levels
                </v-btn>
              </div>
            </div>

            <div v-if="(pagesLoading || permissionsLoading) && !pageModules.length" class="text-center pa-4">
              <v-progress-circular indeterminate color="primary" />
            </div>

            <v-table v-else density="comfortable">
              <thead>
                <tr>
                  <th class="text-left" style="width: 60px">Access</th>
                  <th class="text-left">Module / Page</th>
                  <th class="text-left">Description</th>
                  <th class="text-left" style="width: 160px">Level</th>
                  <th class="text-left" style="width: 130px">Status</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="mod in visibleModules" :key="mod.id">
                  <!-- Module row: checkbox = module assignment, Level = CRUD tier -->
                  <tr class="bg-grey-lighten-5">
                    <td>
                      <v-checkbox
                        :model-value="isModuleAssigned(mod.id)"
                        hide-details
                        density="compact"
                        color="primary"
                        :disabled="isModuleDisabled()"
                        @update:model-value="(val: boolean | null) => handleModuleChange(mod, !!val)"
                      />
                    </td>
                    <td class="font-weight-bold">{{ mod.name }}</td>
                    <td class="text-grey-darken-1">{{ mod.description }}</td>
                    <td>
                      <v-select
                        v-if="levelKeysOf(mod).length"
                        :model-value="getModuleLevel(mod)"
                        :items="getLevelOptions(levelKeysOf(mod)[0])"
                        :disabled="!isModuleAssigned(mod.id)"
                        placeholder="Read only"
                        density="compact"
                        variant="outlined"
                        hide-details
                        clearable
                        @update:model-value="(val: string | null) => handleLevelChange(mod, val)"
                      />
                      <span v-else class="text-caption text-grey">—</span>
                    </td>
                    <td>
                      <v-chip :color="moduleStatus(mod).color" size="small" variant="tonal">
                        {{ moduleStatus(mod).label }}
                      </v-chip>
                    </td>
                  </tr>
                  <!-- Page rows (Phase HV: Directive 220 indent) -->
                  <tr v-for="page in pagesOf(mod.id)" :key="page.id">
                    <td>
                      <v-checkbox
                        :model-value="!!grantFor(page.id)"
                        hide-details
                        density="compact"
                        color="primary"
                        :disabled="pageBusy || !page.is_active || !canGrantPages(mod.id)"
                        @update:model-value="(val: boolean | null) => handlePageChange(mod, page, !!val)"
                      />
                    </td>
                    <td class="font-weight-medium pl-8 text-grey-darken-2">
                      <span class="text-caption mr-1 text-grey">↳</span>{{ page.name }}
                      <v-chip v-if="!page.is_active" size="x-small" variant="tonal" color="grey" class="ml-2">Soon</v-chip>
                    </td>
                    <td class="text-grey-darken-1">
                      {{ page.description || page.route }}
                    </td>
                    <td />
                    <td>
                      <v-chip
                        v-if="page.is_active"
                        :color="STATE_META[pageState(mod, page)].color"
                        size="small"
                        variant="tonal"
                      >
                        {{ STATE_META[pageState(mod, page)].label }}
                      </v-chip>
                    </td>
                  </tr>
                </template>
              </tbody>
            </v-table>

            <v-divider class="my-4" />
            <div class="text-caption text-grey">
              <strong>Status Legend:</strong>
              <v-chip size="x-small" color="grey" variant="tonal" class="ml-2">Not Assigned</v-chip>
              <span class="ml-1">= Module not assigned — hidden from the user</span>
              <v-chip size="x-small" color="info" variant="tonal" class="ml-3">All Pages</v-chip>
              <span class="ml-1">= No page restriction in the module</span>
              <v-chip size="x-small" color="success" variant="tonal" class="ml-3">Granted</v-chip>
              <span class="ml-1">= Page explicitly granted</span>
              <v-chip size="x-small" color="error" variant="tonal" class="ml-3">Not Granted</v-chip>
              <span class="ml-1">= Other pages of the module are granted, not this one</span>
            </div>
          </v-card-text>
        </v-window-item>

        <!-- Pillar Access Tab (Phase HN) -->
        <v-window-item v-if="showPillarTab" value="pillars">
          <v-card flat>
            <v-card-title class="text-subtitle-1">Pillar Access Control</v-card-title>
            <v-card-subtitle class="text-caption mb-2">
              Restrict which BAR No. 1/2 pillar tabs this user can access.
              At least one pillar must be checked — leaving all unchecked denies this
              user access to Physical/Financial Accomplishments entirely (they'll be
              redirected with a "contact your administrator" message).
            </v-card-subtitle>
            <v-card-text>
              <!-- Phase HV: Directive 222 — Warn when sub-module access is partially revoked -->
              <v-alert
                v-if="getOverrideAccess('university-operations-physical') === false || getOverrideAccess('university-operations-financial') === false"
                type="warning"
                variant="tonal"
                density="compact"
                class="mb-3 text-caption"
              >
                Note: Pillar access only applies to accessible sub-modules.
                <span v-if="getOverrideAccess('university-operations-physical') === false">Physical is revoked. </span>
                <span v-if="getOverrideAccess('university-operations-financial') === false">Financial is revoked.</span>
              </v-alert>
              <div v-if="pillarsLoading" class="d-flex justify-center pa-4">
                <v-progress-circular indeterminate />
              </div>
              <div v-else>
                <v-checkbox
                  v-for="pillar in PILLAR_OPTIONS"
                  :key="pillar.value"
                  v-model="selectedPillars"
                  :value="pillar.value"
                  :label="pillar.label"
                  density="compact"
                  hide-details
                  color="primary"
                  @update:model-value="handlePillarToggle(pillar.value, $event)"
                />
                <v-alert type="info" variant="tonal" density="compact" class="mt-3 text-caption">
                  Admins and SuperAdmins always see all pillars regardless of this setting.
                </v-alert>
              </div>
            </v-card-text>
          </v-card>
        </v-window-item>
      </v-window>
    </v-card>

    <!-- Clear Page Restrictions Confirmation Dialog -->
    <v-dialog v-model="revokeConfirmDialog" max-width="450" persistent>
      <v-card>
        <v-card-title class="text-h6 text-error">
          <v-icon start color="error">mdi-alert-circle</v-icon>
          Confirm Clear Page Restrictions
        </v-card-title>
        <v-card-text>
          <p class="mb-2">
            Remove all <strong>{{ pageGrants.length }}</strong> page grants for this user?
          </p>
          <p class="text-body-2 text-grey-darken-1">
            With no page grants, the user can open <strong>every page</strong> of the modules
            assigned to them. To block a module, remove it in Module Scope instead.
          </p>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="revokeConfirmDialog = false">Cancel</v-btn>
          <v-btn color="error" variant="flat" @click="clearPageRestrictions">
            Clear Restrictions
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Remove All Module Assignments Confirmation Dialog -->
    <v-dialog v-model="revokeModulesDialog" max-width="450" persistent>
      <v-card>
        <v-card-title class="text-h6 text-error">
          <v-icon start color="error">mdi-alert-circle</v-icon>
          Confirm Remove All Modules
        </v-card-title>
        <v-card-text>
          <p class="mb-2">
            Are you sure you want to <strong>remove every module assignment</strong> for this user?
          </p>
          <p class="text-body-2 text-grey-darken-1">
            Their page grants are removed too. The user will only be able to view the Dashboard.
          </p>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="revokeModulesDialog = false">Cancel</v-btn>
          <v-btn color="error" variant="flat" @click="revokeAllModuleAssignments">
            Remove All
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

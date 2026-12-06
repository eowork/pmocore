<script setup lang="ts">
import { useDisplay } from 'vuetify'

const router = useRouter()
const authStore = useAuthStore()
const api = useApi()
const { canAccessAdmin, canManageUsers, canAccessModule, canViewModule, canViewPage, isPageGranted, currentRole, isSuperAdmin, isAdmin, isContractor, canApprove } = usePermissions()

/**
 * Page-level nav filter (module_assignments + page_grants on the user).
 *
 * A link is shown only if the user may open its page: its module is granted AND the page
 * itself is in page_grants. A module assignment alone shows no page. Same rule as the PAGE
 * GATE in middleware/permission.ts, so the sidebar never offers a link the route guard would
 * bounce. Admins and SuperAdmins see every page.
 */
const canSeePage = (to: string) => canViewPage(to)

// Routed children of the two expandable module groups. "Soon" placeholders have no route and
// are not page-gated.
const uoPages = computed(() =>
  [
    { title: 'BAR', icon: 'mdi-chart-bar', to: '/university-operations' },
    { title: 'UPR', icon: 'mdi-file-document', to: '/university-operations/upr' },
  ].filter(p => canSeePage(p.to)),
)
const coiPages = computed(() =>
  [
    { title: 'Infrastructure Projects', icon: 'mdi-office-building-outline', to: '/coi' },
  ].filter(p => canSeePage(p.to)),
)

/**
 * Every system module's routed pages, keyed by the sidebar's module key. Mirrors the
 * page_modules catalogue (system module code -> page code -> route):
 *   operations      operations_bar, operations_upr
 *   construction    construction_infrastructure_projects
 *   repair          repair_projects
 *   gad             gad_parity
 *   reviews         reviews_pending_reviews
 *   activity        activity_logs
 *   website         website_homepage
 *   reference_data  reference_data_contractors, reference_data_funding_sources
 *   user_management user_management_users, _access_requests, _password_resets, _identity_review
 * Used to tell whether an assigned module has any page granted (hasNoPages).
 */
const MODULE_PAGE_ROUTES: Record<string, string[]> = {
  university_operations: ['/university-operations', '/university-operations/upr'],
  coi: ['/coi'],
  repairs: ['/repairs'],
  gad: ['/gad'],
  reviews: ['/admin/pending-reviews'],
  activity: ['/coi/activity-logs'],
  homepage: ['/admin/homepage-management'],
  reference_data: ['/contractors', '/funding-sources'],
  users: ['/users', '/admin/access-requests', '/admin/password-resets', '/admin/identity-review'],
}

/**
 * Whether a module is locked for this user: it is not in module_assignments.
 *
 * Locked entries stay visible on purpose: hiding them leaves a user wondering where a module
 * went, whereas a padlock says the module exists and access can be requested. The route guard
 * in middleware/permission.ts enforces the same rule for anyone typing the URL.
 */
function isModuleLocked(moduleKey: string): boolean {
  return !canViewModule(moduleKey)
}

function lockTooltip(_moduleKey: string): string {
  return 'Module not assigned to you — click to request access'
}

/**
 * An assigned module none of whose pages is in page_grants. It is NOT locked: it stays in the
 * sidebar as usual, but has nothing to open, so it only shows NO_PAGES_TOOLTIP.
 */
function hasNoPages(moduleKey: string): boolean {
  if (isModuleLocked(moduleKey)) return false
  const routes = MODULE_PAGE_ROUTES[moduleKey]
  return !!routes && !routes.some(canSeePage)
}

const NO_PAGES_TOOLTIP = 'No page granted to view in this module'

/** Request Access, pre-aimed at the module whose padlock was clicked. */
function lockedTo(moduleKey: string) {
  return { path: '/access-request', query: { module: moduleKey } }
}

// PHASE BBCH (Track 1, R-372): approval authority via Layer 1 (admin) OR Layer 3 (Approver/Manager
// module level) in any reviewable module — drives Pending Reviews nav visibility.
const canReviewAny = computed(
  () =>
    canAccessAdmin.value ||
    canApprove('coi') ||
    canApprove('repairs') ||
    canApprove('university_operations'),
)

// Responsive drawer - closed on mobile, open on desktop
const { mdAndUp } = useDisplay()
const drawer = ref(mdAndUp.value)

// Dropdown expand states - persist in localStorage
const referenceDataOpen = ref(false)
// PHASE BBBB (BBBB-1a): User Management multi-level group expand state.
const userMgmtOpen = ref(false)
// T-NAV: Expandable module group states for UO and COI.
const uoOpen = ref(false)
const coiOpen = ref(false)
// T-HOME-CMS-3 (TH3-6): Public Website group (Homepage Management + reserved
// future children) — same expand/persist pattern as the groups above.
const publicWebsiteOpen = ref(false)
// PHASE BBBB (BBBB-2a): pending access-request count for the nav badge (admins only).
const pendingAccessCount = ref(0)

// Initialize states from localStorage
onMounted(() => {
  if (import.meta.client) {
    // Drawer state: use saved preference if exists, otherwise use screen size default
    const savedDrawer = localStorage.getItem('sidebar_drawer')
    if (savedDrawer !== null) {
      drawer.value = savedDrawer === 'true'
    }
    // Dropdown states
    referenceDataOpen.value = localStorage.getItem('sidebar_referenceData') === 'true'
    userMgmtOpen.value = localStorage.getItem('sidebar_userMgmt') === 'true'
    uoOpen.value = localStorage.getItem('sidebar_uo') === 'true'
    coiOpen.value = localStorage.getItem('sidebar_coi') === 'true'
    publicWebsiteOpen.value = localStorage.getItem('sidebar_publicWebsite') === 'true'
  }
  // PHASE BBBB (BBBB-2a): load the pending access-request count for the badge.
  loadPendingAccessCount()
})

// PHASE BBBB (BBBB-2a): poll-light pending access-request count (admins only).
async function loadPendingAccessCount() {
  if (!canAccessAdmin.value) return
  try {
    const res = await api.get<{ count: number }>('/api/access-requests/pending-count')
    pendingAccessCount.value = res?.count ?? 0
  } catch {
    // non-fatal — leave at 0
  }
}

// Watch and persist drawer state
watch(drawer, (val) => {
  if (import.meta.client) {
    localStorage.setItem('sidebar_drawer', String(val))
  }
})

// Watch and persist expand states
watch(referenceDataOpen, (val) => {
  if (import.meta.client) {
    localStorage.setItem('sidebar_referenceData', String(val))
  }
})
watch(userMgmtOpen, (val) => {
  if (import.meta.client) {
    localStorage.setItem('sidebar_userMgmt', String(val))
  }
})
watch(uoOpen, (val) => {
  if (import.meta.client) {
    localStorage.setItem('sidebar_uo', String(val))
  }
})
watch(coiOpen, (val) => {
  if (import.meta.client) {
    localStorage.setItem('sidebar_coi', String(val))
  }
})
watch(publicWebsiteOpen, (val) => {
  if (import.meta.client) {
    localStorage.setItem('sidebar_publicWebsite', String(val))
  }
})

// Main operational modules - filtered by user permissions
const mainModules = computed(() => {
  // MMM-C: workflow-ordered — Dashboard → Repair → GAD
  // T-NAV: UO and COI are now expandable groups rendered separately in the template.
  const allModules = [
    { title: 'Dashboard', icon: 'mdi-view-dashboard', to: '/dashboard', key: 'dashboard' },
    { title: 'Repair Projects', icon: 'mdi-tools', to: '/repairs', key: 'repairs' },
    { title: 'GAD Parity', icon: 'mdi-gender-male-female', to: '/gad', key: 'gad' },
  ]

  return allModules.filter(m => {
    // Dashboard always visible
    if (m.key === 'dashboard') return true
    // Locked modules stay listed (padlock); assigned modules with no granted page stay listed
    // too, without a link (hasNoPages).
    // QA-B: GAD uses canAccessModule (contractors excluded via CONTRACTOR_ALLOWED_MODULES)
    if (m.key === 'gad') return canAccessModule('gad')
    // Check module access
    return canAccessModule(m.key)
  })
})

// Reference data management - filtered by user permissions
const referenceData = computed(() => {
  const allReferenceData = [
    { title: 'Contractors', icon: 'mdi-account-hard-hat', to: '/contractors', key: 'contractors' },
    { title: 'Funding Sources', icon: 'mdi-cash-multiple', to: '/funding-sources', key: 'funding_sources' },
  ]

  // Admins by role, or anyone granted the page (reference_data in page_grants).
  return allReferenceData.filter(m => (canAccessModule(m.key) && canSeePage(m.to)) || isPageGranted(m.to))
})

// Check if any reference data modules are accessible
const hasReferenceDataAccess = computed(() => referenceData.value.length > 0)

// PHASE BBBB (BBBB-1a, Option 2): Administration → "User Management" multi-level group.
// Children: Users, Access Requests (badged), Identity Review, Password Resets.
interface NavChild { title: string; icon: string; to: string; badge?: number }
const userManagementItems = computed<NavChild[]>(() => {
  const items: NavChild[] = [
    { title: 'Users', icon: 'mdi-account-group', to: '/users' },
    { title: 'Access Requests', icon: 'mdi-account-key-outline', to: '/admin/access-requests', badge: pendingAccessCount.value || undefined },
    { title: 'Password Resets', icon: 'mdi-lock-reset', to: '/admin/password-resets' },
    { title: 'Identity Review', icon: 'mdi-account-multiple-check-outline', to: '/admin/identity-review' },
  ]
  // The 'users' grant by role, or each page granted on its own (user_management in page_grants).
  return items.filter(i => (canManageUsers.value && canSeePage(i.to)) || isPageGranted(i.to))
})
const hasUserManagementAccess = computed(() => userManagementItems.value.length > 0)
// Access Control: Admin and SuperAdmin by role alone — no module or page grant opens it.
const canSeeAccessControl = computed(() => isAdmin.value || isSuperAdmin.value)
const hasSystemAdministration = computed(() => hasUserManagementAccess.value || canSeeAccessControl.value)

// Administration — operational items (daily workflows), outside the User Management group.
const operationsItems = computed(() => {
  const items: Array<{ title: string; icon: string; to: string }> = []
  // PHASE BBCH (Track 1): Pending Reviews is visible to anyone with approval authority (module
  // level Approver/Manager included), not just system admins. Activity Logs stays admin-only.
  // Each also opens to a non-admin granted the page (reviews / activity in page_grants).
  if ((canReviewAny.value && canSeePage('/admin/pending-reviews')) || isPageGranted('/admin/pending-reviews')) {
    items.push({ title: 'Pending Reviews', icon: 'mdi-clipboard-check-outline', to: '/admin/pending-reviews' })
  }
  if ((canAccessAdmin.value && canSeePage('/coi/activity-logs')) || isPageGranted('/coi/activity-logs')) {
    items.push({ title: 'Activity Logs', icon: 'mdi-history', to: '/coi/activity-logs' })
  }
  // T-HOME-CMS-3 (TH3-6): Homepage Management moved into its own "Public
  // Website" v-list-group (below) — no longer a flat operationsItems entry.
  return items
})
// Public Website group: shown when the module is granted (module_assignments, or the legacy
// 'homepage' override); the Homepage link inside needs its page grant.
const hasPublicWebsiteAccess = computed(() => canViewModule('homepage'))
const canSeeHomepage = computed(() => canSeePage('/admin/homepage-management'))
const hasOperationsAccess = computed(() => operationsItems.value.length > 0)

async function handleLogout() {
  await authStore.logout()
  router.push('/login')
}
</script>

<template>
  <div>
    <!-- App Bar -->
    <v-app-bar color="primary" elevation="2">
      <v-app-bar-nav-icon @click="drawer = !drawer" />

      <v-toolbar-title class="font-weight-bold">
        CSU CORE Dashboard
      </v-toolbar-title>

      <v-spacer />

      <!-- User Menu -->
      <v-menu>
        <template #activator="{ props }">
          <v-btn v-bind="props" variant="text">
            <!-- NNN-F: avatar image when present, else initials fallback -->
            <v-avatar color="secondary" size="32" class="mr-2">
              <v-img
                v-if="authStore.userAvatarUrl"
                :src="authStore.userAvatarUrl"
                alt="Profile"
                cover
              />
              <span v-else class="text-caption font-weight-bold text-primary">
                {{ authStore.userFullName?.charAt(0) || 'U' }}
              </span>
            </v-avatar>
            <span class="d-none d-sm-inline">{{ authStore.userFullName }}</span>
            <v-icon end>mdi-chevron-down</v-icon>
          </v-btn>
        </template>
        <v-list density="compact">
          <v-list-item prepend-icon="mdi-account" :title="authStore.userEmail">
            <template #subtitle>
              <v-chip
                size="x-small"
                :color="isSuperAdmin ? 'purple' : 'primary'"
                variant="tonal"
                class="mt-1"
              >
                {{ currentRole }}
              </v-chip>
            </template>
          </v-list-item>
          <v-divider />
          <!-- T-HOME-CMS-11 (TH11-1): Home relocated from the app bar into
           the user menu — cleaner navbar, conventional placement. Every
           authenticated user (all roles) can reach both Dashboard and Home,
           since the public homepage is accessible while logged in (TH10-1). -->
          <v-list-item
            prepend-icon="mdi-view-dashboard-outline"
            title="Dashboard"
            to="/dashboard"
          />
          <v-list-item
            prepend-icon="mdi-home-outline"
            title="Home"
            to="/"
          />
          <v-divider />
          <!-- MMM-E: account navigation (hidden for contractors) -->
          <template v-if="!isContractor">
            <v-list-item
              prepend-icon="mdi-account-circle"
              title="My Profile"
              to="/profile"
            />
            <!-- PHASE BBBD (Track 5/Task F): Request Access relocated here from the dashboard. -->
            <v-list-item
              prepend-icon="mdi-lock-open-outline"
              title="Request Access"
              to="/access-request"
            />
            <v-list-item
              prepend-icon="mdi-cog-outline"
              title="Account Settings"
              to="/profile?tab=settings"
            />
            <v-list-item
              prepend-icon="mdi-lock-reset"
              title="Change Password"
              to="/profile?tab=security"
            />
            <v-divider />
          </template>
          <v-list-item
            prepend-icon="mdi-logout"
            title="Logout"
            base-color="error"
            @click="handleLogout"
          />
        </v-list>
      </v-menu>
    </v-app-bar>

    <!-- Navigation Drawer -->
    <v-navigation-drawer v-model="drawer" elevation="1">
      <!-- Logo Header - Horizontal Layout
           NNN-A: logo restored to 44×44 (branding proportions preserved per Section C1);
           horizontal gap kept at me-1 (~50% reduction from original me-2). -->
      <div class="d-flex align-center px-2 py-2">
        <v-img
          src="/csu-logo.svg"
          alt="CSU Logo"
          width="44"
          height="44"
          class="flex-shrink-0 me-1"
        />
        <span class="font-weight-bold text-darken-2 sidebar-header-text">
          Caraga State University
        </span>
      </div>

      <v-divider />

      <!-- Main Modules -->
      <v-list nav density="comfortable">
        <v-list-subheader>MODULES</v-list-subheader>

        <!-- T-HOME-CMS-6 (TH6-1): required order — Dashboard, University
             Operations, Infrastructure Projects, Repair Projects, GAD Parity.
             Dashboard renders alone first; Repair/GAD render after the two
             expandable groups from the same (unchanged) mainModules array.
             Template-order-only; mainModules/guards/routes untouched. -->
        <v-list-item
          v-for="item in mainModules.filter(m => m.key === 'dashboard')"
          :key="item.to"
          :to="item.to"
          :prepend-icon="item.icon"
          :title="item.title"
          color="primary"
          rounded="lg"
          class="mb-1 ga-1"
        />

        <!-- University Operations — locked users get a padlocked entry that routes to Request
             Access instead of an expandable group with unreachable children. -->
        <v-list-item
          v-if="isModuleLocked('university_operations')"
          :to="lockedTo('university_operations')"
          prepend-icon="mdi-school"
          append-icon="mdi-lock-outline"
          color="primary"
          rounded="lg"
          class="mb-1 nav-locked-item"
        >
          <template #title>
            University Operations
            <v-chip size="x-small" variant="tonal" color="grey" class="ml-2">Locked</v-chip>
          </template>
          <v-tooltip activator="parent" location="end">
            {{ lockTooltip('university_operations') }}
          </v-tooltip>
        </v-list-item>

        <!-- T-NAV: University Operations — expandable group (same v-list-group pattern as User Management) -->
        <!-- Children filtered by page grants. With none granted the group still shows (not
             locked), with a tooltip saying so. -->
        <v-list-group v-else-if="canAccessModule('university_operations')" v-model="uoOpen" value="universityOps">
          <template #activator="{ props }">
            <v-list-item v-bind="props" prepend-icon="mdi-school" title="University Operations" color="primary" rounded="lg" class="mb-1">
              <v-tooltip v-if="hasNoPages('university_operations')" activator="parent" location="end">
                {{ NO_PAGES_TOOLTIP }}
              </v-tooltip>
            </v-list-item>
          </template>
          <v-list-item
            v-for="page in uoPages"
            :key="page.to"
            :to="page.to"
            :prepend-icon="page.icon"
            :title="page.title"
            color="primary"
            rounded="lg"
            class="mb-1 nav-child-item"
          />
          <v-list-item
            prepend-icon="mdi-file-chart-outline"
            color="primary"
            rounded="lg"
            class="mb-1 nav-child-item"
            disabled
          >
            <template #title>
              BED
              <v-chip size="x-small" variant="tonal" color="grey" class="ml-2">Soon</v-chip>
            </template>
          </v-list-item>
          <v-list-item
            prepend-icon="mdi-file-document-outline"
            color="primary"
            rounded="lg"
            class="mb-1 nav-child-item"
            disabled
          >
            <template #title>
              FAR
              <v-chip size="x-small" variant="tonal" color="grey" class="ml-2">Soon</v-chip>
            </template>
          </v-list-item>
        </v-list-group>

        <!-- Infrastructure Projects — padlocked entry when no access level is granted. -->
        <v-list-item
          v-if="isModuleLocked('coi')"
          :to="lockedTo('coi')"
          prepend-icon="mdi-office-building"
          append-icon="mdi-lock-outline"
          color="primary"
          rounded="lg"
          class="mb-1 nav-locked-item"
        >
          <template #title>
            Infrastructure Projects
            <v-chip size="x-small" variant="tonal" color="grey" class="ml-2">Locked</v-chip>
          </template>
          <v-tooltip activator="parent" location="end">
            {{ lockTooltip('coi') }}
          </v-tooltip>
        </v-list-item>

        <!-- T-NAV: Infrastructure Projects (COI) — expandable group (same v-list-group pattern as User Management) -->
        <!-- Children filtered by page grants. With none granted the group still shows (not
             locked), with a tooltip saying so. -->
        <v-list-group v-else-if="canAccessModule('coi')" v-model="coiOpen" value="infraProjects">
          <template #activator="{ props }">
            <v-list-item v-bind="props" prepend-icon="mdi-office-building" title="Infrastructure Projects" color="primary" rounded="lg" class="mb-1">
              <v-tooltip v-if="hasNoPages('coi')" activator="parent" location="end">
                {{ NO_PAGES_TOOLTIP }}
              </v-tooltip>
            </v-list-item>
          </template>
          <v-list-item
            v-for="page in coiPages"
            :key="page.to"
            :to="page.to"
            :prepend-icon="page.icon"
            :title="page.title"
            color="primary"
            rounded="lg"
            class="mb-1 nav-child-item"
          />
          <v-list-item
            prepend-icon="mdi-file-send-outline"
            color="primary"
            rounded="lg"
            class="mb-1 nav-child-item"
            disabled
          >
            <template #title>
              Project Proposals
              <v-chip size="x-small" variant="tonal" color="grey" class="ml-2">Soon</v-chip>
            </template>
          </v-list-item>
          <v-list-item
            prepend-icon="mdi-layers-outline"
            color="primary"
            rounded="lg"
            class="mb-1 nav-child-item"
            disabled
          >
            <template #title>
              Tranche Management
              <v-chip size="x-small" variant="tonal" color="grey" class="ml-2">Soon</v-chip>
            </template>
          </v-list-item>
        </v-list-group>

        <!-- T-HOME-CMS-6 (TH6-1): Repair Projects + GAD Parity after the
             expandable groups. T-HOME-CMS-5 (TH5-2) "Soon" chip retained —
             dev-status indicator only; pages stay fully accessible. -->
        <v-list-item
          v-for="item in mainModules.filter(m => m.key !== 'dashboard')"
          :key="item.to"
          :to="isModuleLocked(item.key) ? lockedTo(item.key) : hasNoPages(item.key) ? undefined : item.to"
          :prepend-icon="item.icon"
          :append-icon="isModuleLocked(item.key) ? 'mdi-lock-outline' : undefined"
          color="primary"
          rounded="lg"
          class="mb-1 ga-1"
          :class="{ 'nav-locked-item': isModuleLocked(item.key) }"
        >
          <template #title>
            {{ item.title }}
            <!-- A locked module shows only the padlock: its dev status is beside the point
                 until the user can open it at all. -->
            <v-chip
              v-if="isModuleLocked(item.key)"
              size="x-small"
              variant="tonal"
              color="grey"
              class="ml-2"
            >
              Locked
            </v-chip>
            <v-chip
              v-else-if="item.key === 'repairs' || item.key === 'gad'"
              size="x-small"
              variant="tonal"
              color="grey"
              class="ml-2"
            >
              Soon
            </v-chip>
          </template>
          <v-tooltip v-if="isModuleLocked(item.key)" activator="parent" location="end">
            {{ lockTooltip(item.key) }}
          </v-tooltip>
          <v-tooltip v-else-if="hasNoPages(item.key)" activator="parent" location="end">
            {{ NO_PAGES_TOOLTIP }}
          </v-tooltip>
        </v-list-item>
      </v-list>

      <!-- PHASE BBBC (Task A): three labelled administration sections. -->

      <!-- A. Operations & Monitoring (Admin + SuperAdmin) -->
      <template v-if="hasOperationsAccess || hasPublicWebsiteAccess">
        <v-divider class="my-2" />
        <v-list nav density="comfortable">
          <v-list-subheader>OPERATIONS &amp; MONITORING</v-list-subheader>
          <v-list-item
            v-for="item in operationsItems"
            :key="item.to"
            :to="item.to"
            :prepend-icon="item.icon"
            :title="item.title"
            color="primary"
            rounded="lg"
            class="mb-1"
          />

          <!-- T-HOME-CMS-3 (TH3-6): Public Website group — Homepage is real;
               remaining children are reserved placeholders (same disabled +
               "Soon"-chip pattern as University Operations/Infrastructure
               Projects above) so future public-site pages need no nav
               restructuring later. -->
          <v-list-group v-if="hasPublicWebsiteAccess" v-model="publicWebsiteOpen" value="publicWebsite">
            <template #activator="{ props }">
              <v-list-item v-bind="props" prepend-icon="mdi-web" title="Public Website" color="primary" rounded="lg" class="mb-1">
                <v-tooltip v-if="hasNoPages('homepage')" activator="parent" location="end">
                  {{ NO_PAGES_TOOLTIP }}
                </v-tooltip>
              </v-list-item>
            </template>
            <v-list-item
              v-if="canSeeHomepage"
              to="/admin/homepage-management"
              prepend-icon="mdi-home-outline"
              title="Homepage"
              color="primary"
              rounded="lg"
              class="mb-1 nav-child-item"
            />
            <v-list-item
              v-for="future in ['Announcements', 'Carousel', 'Quick Links', 'Contact Information', 'Footer', 'Themes', 'Future Public Pages']"
              :key="future"
              prepend-icon="mdi-file-outline"
              color="primary"
              rounded="lg"
              class="mb-1 nav-child-item"
              disabled
            >
              <template #title>
                {{ future }}
                <v-chip size="x-small" variant="tonal" color="grey" class="ml-2">Soon</v-chip>
              </template>
            </v-list-item>
          </v-list-group>
        </v-list>
      </template>

      <!-- B. System Administration (SuperAdmin, or Admin with explicit Users access) -->
      <template v-if="hasSystemAdministration">
        <v-divider class="my-2" />
        <v-list nav density="comfortable">
          <v-list-subheader>SYSTEM ADMINISTRATION</v-list-subheader>
          <v-list-item
            v-if="canSeeAccessControl"
            to="/admin/access-control"
            prepend-icon="mdi-shield-key"
            title="Access Control"
            color="primary"
            rounded="lg"
            class="mb-1"
          />
          <v-list-group v-if="hasUserManagementAccess" v-model="userMgmtOpen" value="userMgmt">
            <template #activator="{ props }">
              <v-list-item
                v-bind="props"
                prepend-icon="mdi-account-cog"
                title="User Management"
                color="primary"
              />
            </template>
            <v-list-item
              v-for="item in userManagementItems"
              :key="item.to"
              :to="item.to"
              :prepend-icon="item.icon"
              color="primary"
              rounded="lg"
              class="mb-1"
            >
              <template #title>
                <span class="d-inline-flex align-center ga-2">
                  {{ item.title }}
                  <v-chip v-if="item.badge" size="x-small" color="error" variant="flat">{{ item.badge }}</v-chip>
                </span>
              </template>
            </v-list-item>
          </v-list-group>
        </v-list>
      </template>

      <!-- C. References (reference-data management) -->
      <template v-if="hasReferenceDataAccess">
        <v-divider class="my-2" />
        <v-list nav density="comfortable">
          <v-list-subheader>REFERENCES</v-list-subheader>
          <v-list-group v-model="referenceDataOpen" value="referenceData">
            <template #activator="{ props }">
              <v-list-item
                v-bind="props"
                prepend-icon="mdi-database"
                title="Reference Data"
                color="primary"
              />
            </template>
            <v-list-item
              v-for="item in referenceData"
              :key="item.to"
              :to="item.to"
              :prepend-icon="item.icon"
              :title="item.title"
              color="primary"
              rounded="lg"
              class="mb-1"
            />
          </v-list-group>
        </v-list>
      </template>
    </v-navigation-drawer>

    <!-- Main Content — NNN-B: subtle grey background so white cards visibly float -->
    <v-main class="bg-grey-lighten-5">
      <v-container fluid class="pa-4">
        <slot />
      </v-container>
    </v-main>
  </div>
</template>

<style>
/* GLOBAL TYPOGRAPHY REDUCTION - Reduce font size by 1.5px */
/* Per research.md Section 1.3: Root font-size adjustment */
html {
  font-size: 14.5px !important;
}
</style>

<style scoped>
/* SIDEBAR HEADER - Ensure text doesn't wrap */
.sidebar-header-text {
  font-size: 0.85rem;
  line-height: 1.2;
}

/* SIDEBAR DROPDOWN NORMALIZATION - No indentation for child items */
/* Override Vuetify's default indent size to 0 for flush alignment */
:deep(.v-list-group__items) {
  --indent-padding: 0px !important;
}

/* SIDEBAR ICON GRID ALIGNMENT - Match parent and child icon positions */
/* Per research.md Section 1.2: All icons share same X-axis */
:deep(.v-list-group__items .v-list-item) {
  padding-inline-start: 16px !important;
  margin-inline-start: 0 !important;
}

/* Ensure icon containers have consistent width */
:deep(.v-navigation-drawer .v-list-item__prepend) {
  width: 24px;
  min-width: 24px;
}

/* SIDEBAR LAYOUT STABILITY - Prioritize stable layout over wrapping */
/* Per research.md Section 1.3: Use nowrap to prevent layout cascade */
:deep(.v-navigation-drawer .v-list-item-title) {
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  line-height: 1.3;
}

/* Locked module rows stay legible but visibly inactive — dimmed rather than hidden, so the
   module's existence (and the way to request it) is still discoverable. */
.nav-locked-item {
  opacity: 0.55;
}
.nav-locked-item:hover {
  opacity: 0.8;
}

/* T-NAV: Child nav items — flush indent matching v-list-group__items override above */
.nav-child-item {
  padding-inline-start: 16px !important;
  margin-inline-start: 0 !important;
}
</style>

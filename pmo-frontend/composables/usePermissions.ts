/**
 * Permission Composable - authorization for UI elements
 *
 * Entry: module_assignments (modules) + page_grants (pages inside them).
 * Actions: page_permission_grants — per page code, the permission names granted there
 * (e.g. operations_upr: ['upr.create', 'upr.edit']). The action is the last segment of
 * the name: create → add, edit/update → edit, delete, submit, export, approve.
 *
 * Resolution: SuperAdmin (everything) > Admin (everything; User Management needs the
 * 'users' grant) > page permission grants of a granted page > nothing.
 */
import type { PageRoute } from "~/utils/adapters";

export interface ModulePermissions {
  canView: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canSubmit: boolean;
  canExport: boolean;
  canApprove: boolean;
}

/** Permission action (last segment of a permission name). */
export type PageAction = "create" | "edit" | "delete" | "submit" | "export" | "approve";

export type RoleName =
  | "SuperAdmin"
  | "Admin"
  | "Staff"
  | "Viewer"
  | "Auditor"
  | string;

/**
 * Module key mapping for consistency between routes and overrides
 * Route path (e.g., /coi) -> Override key (e.g., coi)
 */
const MODULE_KEY_MAP: Record<string, string> = {
  coi: "coi",
  repairs: "repairs",
  contractors: "contractors",
  "funding-sources": "funding_sources",
  funding_sources: "funding_sources",
  "university-operations": "university_operations",
  university_operations: "university_operations",
  users: "users",
};

const FULL_ACCESS: ModulePermissions = {
  canView: true, canAdd: true, canEdit: true, canDelete: true,
  canSubmit: true, canExport: true, canApprove: true,
};
const VIEW_ONLY: ModulePermissions = {
  canView: true, canAdd: false, canEdit: false, canDelete: false,
  canSubmit: false, canExport: false, canApprove: false,
};
const NO_ACCESS: ModulePermissions = { ...VIEW_ONLY, canView: false };

/**
 * Frontend module key -> the page (page_routes code) whose permission grants decide what the
 * user may do there. A page code may also be passed straight to the checks.
 */
const MODULE_PAGE_CODES: Record<string, string> = {
  coi: "construction_infrastructure_projects",
  repairs: "repair_projects",
  operations: "operations_bar",
  university_operations: "operations_bar",
  "university-operations-physical": "operations_bar",
  "university-operations-financial": "operations_bar",
  upr: "operations_upr",
  contractors: "reference_data_contractors",
  funding_sources: "reference_data_funding_sources",
  gad: "gad_parity",
  homepage: "website_homepage",
  users: "user_management_users",
};

/** Permission-name action segment -> PageAction ('update' is an alias of 'edit'). */
const ACTION_ALIASES: Record<string, PageAction> = {
  create: "create",
  add: "create",
  edit: "edit",
  update: "edit",
  delete: "delete",
  submit: "submit",
  export: "export",
  approve: "approve",
};

// Phase JT-E-3 — Restricted Editor (section overrides) — DESIGN ONLY (no enforcement here).
// Override keys: 'coi:contract', 'coi:progress', 'coi:documents', 'coi:personnel'.
// Pattern: moduleOverrides['coi:contract'] === true → allow contract section actions
// regardless of base role. Enforcement deferred to a follow-up phase per JT-D4.
// Example consumer (future): v-if="canEditCurrentProject || moduleOverrides['coi:contract']"

/**
 * Modules that require Admin or SuperAdmin access by default (no override)
 * Includes User Management and Reference Data modules (Contractors, Funding Sources)
 * Per research.md Section 1.33.E: Reference Data hidden from sidebar for non-Admin users
 */
const ADMIN_ONLY_MODULES = [
  "users",
  "contractors",
  "funding-sources",
  "funding_sources",
];

// QA-A: Modules contractors are permitted to access (sidebar + route guard)
const CONTRACTOR_ALLOWED_MODULES = ["coi", "dashboard"];

// Project/operational modules whose entry is gated by module assignment. Admins and SuperAdmins
// administer all of them; for everyone else entry requires the assignment, and CRUD inside then
// follows the role (see getModulePermissions).
const GATED_MODULES = ["coi", "repairs", "university_operations"];

/**
 * Frontend module key -> system module code (system_modules.code, as in the user's
 * module_assignments). A non-admin sees a module only when assigned to its system module. Keys
 * not listed (dashboard, ...) are not gated by assignment.
 */
export const SYSTEM_MODULE_CODES: Record<string, string> = {
  university_operations: "operations",
  "university-operations-physical": "operations",
  "university-operations-financial": "operations",
  coi: "construction",
  repairs: "repair",
  gad: "gad",
  homepage: "website",
  reviews: "reviews",
  activity: "activity",
  users: "user_management",
  contractors: "reference_data",
  funding_sources: "reference_data",
};

/**
 * Route prefixes of the modules whose entry is gated, mapped to their override/level key.
 *
 * Longest prefix first: /university-operations/physical must resolve before the parent so a
 * sub-module grant is judged against its own key.
 */
export const GATED_MODULE_ROUTES: { prefix: string; module: string }[] = [
  { prefix: "/university-operations", module: "university_operations" },
  { prefix: "/repairs", module: "repairs" },
  { prefix: "/coi", module: "coi" },
];

/**
 * Routes under a gated prefix that are NOT gated — the public project pages, which render on
 * the public layout without authentication at all.
 */
const GATE_EXEMPT_PREFIXES = ["/coi/public"];

/** The gated module a path belongs to, or null when the path is ungated or exempt. */
export function gatedModuleForPath(path: string): string | null {
  if (GATE_EXEMPT_PREFIXES.some((p) => path === p || path.startsWith(p + "/")))
    return null;
  const hit = GATED_MODULE_ROUTES.find(
    ({ prefix }) => path === prefix || path.startsWith(prefix + "/"),
  );
  return hit?.module ?? null;
}

/**
 * The active page a path belongs to: the page whose route is the longest prefix of the path,
 * so /coi/activity-logs resolves to Activity Logs rather than to /coi. Detail and edit paths
 * (/coi/detail-123) fall under their page's route. Null when no page owns the path.
 */
export function pageForPath(
  path: string,
  pages: readonly PageRoute[],
): PageRoute | null {
  let best: PageRoute | null = null;
  for (const page of pages) {
    const owns =
      path === page.route ||
      path.startsWith(page.route + "/") ||
      page.route === "/";
    if (owns && (!best || page.route.length > best.route.length)) best = page;
  }
  return best;
}

export function usePermissions() {
  const authStore = useAuthStore();

  /**
   * Check if current user is SuperAdmin
   */
  const isSuperAdmin = computed(() => {
    return authStore.user?.isSuperAdmin ?? false;
  });

  /**
   * Check if current user is Admin (or higher)
   */
  const isAdmin = computed(() => {
    if (isSuperAdmin.value) return true;
    const roleName = authStore.user?.roleName?.toLowerCase() ?? "";
    return roleName === "admin";
  });

  /**
   * Check if current user is Staff (or higher)
   */
  const isStaff = computed(() => {
    if (isAdmin.value) return true;
    const roleName = authStore.user?.roleName?.toLowerCase() ?? "";
    return roleName === "staff";
  });

  /**
   * Get the current user's role name
   */
  const currentRole = computed((): RoleName => {
    if (isSuperAdmin.value) return "SuperAdmin";
    const roleName = authStore.user?.roleName ?? "";
    // Normalize role name to match our permission matrix
    if (roleName.toLowerCase() === "admin") return "Admin";
    if (roleName.toLowerCase() === "staff") return "Staff";
    if (roleName.toLowerCase() === "viewer") return "Viewer";
    if (roleName.toLowerCase() === "auditor") return "Auditor";
    return roleName || "Viewer"; // Default to Viewer for unknown roles
  });

  /**
   * QA-A: Check if current user is a Contractor
   * Contractors have scoped project access — COI + Dashboard only.
   */
  const isContractor = computed(() => {
    return currentRole.value === "Contractor";
  });

  /**
   * Get user's module overrides
   */
  const moduleOverrides = computed(() => {
    return authStore.user?.moduleOverrides ?? {};
  });

  /**
   * The modules the user is granted (module_assignments on the auth payload), in module order.
   */
  const moduleAssignments = computed(() => {
    return authStore.user?.moduleAssignments ?? [];
  });

  /**
   * Get user's rank level
   *
   * GOVERNANCE DECISION (research.md Section 1.35):
   * Rank is APPROVAL-AUTHORITY ONLY, not CRUD-tier.
   * - Used for: approval chain validation, user hierarchy management
   * - NOT used for: canAdd, canEdit, canDelete (these are role-based)
   *
   * Lower rank_level = higher authority (10 = SuperAdmin, 100 = Viewer)
   */
  const rankLevel = computed(() => {
    return authStore.user?.rankLevel ?? 100;
  });

  /**
   * Normalize module ID to override key
   */
  function normalizeModuleKey(moduleId: string): string {
    const lowered = moduleId.toLowerCase();
    return MODULE_KEY_MAP[lowered] || lowered;
  }

  /**
   * Check if user can access a module (for sidebar filtering)
   * Resolution: SuperAdmin > Override > Role Default
   */
  function canAccessModule(moduleId: string): boolean {
    // SuperAdmin bypasses all checks
    if (isSuperAdmin.value) return true;

    // QA-A: Contractors see only their permitted modules — no override bypass
    if (isContractor.value) {
      return CONTRACTOR_ALLOWED_MODULES.includes(moduleId.toLowerCase());
    }

    const role = currentRole.value;
    const normalizedId = moduleId.toLowerCase();

    // Dashboard is always accessible.
    if (normalizedId === "dashboard") return true;

    // T-HOME-CMS-6 (TH6-5): Public Website / Homepage Management — SuperAdmin
    // (returned true above), or an explicit 'homepage' module override. An
    // Admin role alone no longer qualifies — mirrors canManageUsers' shape.
    // The Public Website module assignment ('website' in module_assignments) also qualifies;
    // which of its pages open is then decided by page_grants (canViewPage).
    if (normalizedId === "homepage") {
      return moduleOverrides.value["homepage"] === true || hasModuleCode("website");
    }

    // Admin-only modules (User Management + reference-data management) — Admin/SuperAdmin only.
    if (ADMIN_ONLY_MODULES.includes(normalizedId)) {
      return role === "Admin" || role === "SuperAdmin";
    }

    // PHASE BBBE (Track 2 / Task H): VISIBILITY LAYER — any authenticated CSU user may VIEW
    // project/operational modules (read-only). "Viewing ≠ modifying." Write capability is gated
    // separately by canAdd/canEdit (level-based). Supersedes the BBBA default-deny on reads (R-344).
    return true;
  }

  /** Codes of the system modules the user is granted (from module_assignments). */
  const moduleCodes = computed(() => moduleAssignments.value.map((a) => a.code));

  /** Whether the user is assigned to the system module with this code, e.g. 'operations'. */
  function hasModuleCode(code: string): boolean {
    return moduleCodes.value.includes(code);
  }

  /**
   * Whether the user may ENTER a module at all (sidebar lock + route guard).
   *
   * Entry is decided by user module assignments (module_assignments): a non-admin sees a module only
   * when assigned to its system module (SYSTEM_MODULE_CODES). Approved access requests create
   * that assignment, so it replaces the old override/level check for COI, Repairs and
   * University Operations. The role rules in canAccessModule still apply on top (e.g. admin-only
   * modules). Admins and SuperAdmins administer every project module, so they are never locked
   * out of those. Contractors keep their fixed allowlist.
   */
  function canViewModule(moduleId: string): boolean {
    if (isSuperAdmin.value) return true;
    if (isContractor.value) {
      return CONTRACTOR_ALLOWED_MODULES.includes(moduleId.toLowerCase());
    }

    const key = normalizeModuleKey(moduleId);
    if (isAdmin.value) {
      return GATED_MODULES.includes(key) || canAccessModule(moduleId);
    }

    const code = SYSTEM_MODULE_CODES[key];
    if (code && !hasModuleCode(code)) return false;
    return canAccessModule(moduleId);
  }

  /**
   * Page-level gate from user module and page assignments.
   *
   * A page opens only when BOTH hold:
   * 1. its module is one the user is granted (module_assignments), and
   * 2. the page itself is granted (page_grants[module] contains its code).
   * A module assignment alone opens no page: with no page grants in a module, none of its
   * pages are reachable. Paths that belong to no page (dashboard, profile, ...) are not gated
   * here. Admins and SuperAdmins bypass it, as they do the module gate; contractors too (their
   * fixed allowlist in the middleware decides). The backend remains the authority for the data
   * itself.
   */
  function canViewPage(path: string): boolean {
    if (isSuperAdmin.value || isAdmin.value || isContractor.value) return true;
    const page = pageForPath(path, authStore.user?.pageRoutes ?? []);
    if (!page) return true;
    if (!hasModuleCode(page.module)) return false;
    return authStore.user?.pageGrants?.[page.module]?.includes(page.code) ?? false;
  }

  /**
   * Whether this path's page is explicitly granted to the user: it belongs to a page in
   * page_routes, its module is in module_assignments, and its code is in page_grants. No role
   * bypass — used to open admin-area pages (Pending Reviews, Activity Logs, Reference Data, User
   * Management) to a non-admin who was granted them.
   */
  function isPageGranted(path: string): boolean {
    const page = pageForPath(path, authStore.user?.pageRoutes ?? []);
    if (!page || !hasModuleCode(page.module)) return false;
    return authStore.user?.pageGrants?.[page.module]?.includes(page.code) ?? false;
  }

  /**
   * Whether a link to this path should be offered: the module entry gate (COI, Repairs,
   * University Operations) and the page gate together — the same two checks the permission
   * middleware runs. Use it for links outside the sidebar (dashboard tiles, quick actions).
   */
  function canOpenPath(path: string): boolean {
    const gated = gatedModuleForPath(path);
    if (gated && !canViewModule(gated)) return false;
    return canViewPage(path);
  }

  /** The page code behind a module key, or the argument itself when it is a page code. */
  function pageCodeFor(moduleOrPage: string): string | null {
    const mapped = MODULE_PAGE_CODES[normalizeModuleKey(moduleOrPage)];
    if (mapped) return mapped;
    const pages = authStore.user?.pageRoutes ?? [];
    return pages.some((p) => p.code === moduleOrPage) ? moduleOrPage : null;
  }

  /**
   * Whether the page with this code is granted: its module is assigned (module_assignments)
   * and the page is in page_grants. No role bypass.
   */
  function isPageCodeGranted(pageCode: string): boolean {
    const page = (authStore.user?.pageRoutes ?? []).find((p) => p.code === pageCode);
    if (!page || !hasModuleCode(page.module)) return false;
    return authStore.user?.pageGrants?.[page.module]?.includes(pageCode) ?? false;
  }

  /**
   * The actions granted on a page (page_permission_grants), read from the last segment of each
   * permission name. Empty when the page itself is not granted — permissions on a page the
   * user cannot open give nothing.
   */
  function pageActions(pageCode: string): Set<PageAction> {
    const actions = new Set<PageAction>();
    if (!isPageCodeGranted(pageCode)) return actions;
    for (const name of authStore.user?.pagePermissionGrants?.[pageCode] ?? []) {
      const action = ACTION_ALIASES[name.slice(name.lastIndexOf(".") + 1).toLowerCase()];
      if (action) actions.add(action);
    }
    return actions;
  }

  /**
   * Whether the user holds a permission on a page: by full name ('upr.create') or by action
   * ('create'). Accepts a module key or a page code. SuperAdmin and Admin always pass.
   */
  function hasPagePermission(moduleOrPage: string, permission: string): boolean {
    if (isSuperAdmin.value || isAdmin.value) return true;
    const code = pageCodeFor(moduleOrPage);
    if (!code || !isPageCodeGranted(code)) return false;
    if (permission.includes(".")) {
      return authStore.user?.pagePermissionGrants?.[code]?.includes(permission) ?? false;
    }
    const action = ACTION_ALIASES[permission.toLowerCase()];
    return !!action && pageActions(code).has(action);
  }

  /**
   * What the user may do in a module (or on a page, by page code).
   *
   * SuperAdmin and Admin: everything (User Management writes still need the 'users' grant —
   * canManageUsers — even for an Admin). Contractors: read only; their project rights come from
   * record assignments (useCoiAccess). Everyone else: the page permission grants of the module's
   * page; a page that is not granted gives nothing, and a module with no page gives read only.
   */
  function getModulePermissions(moduleId: string): ModulePermissions {
    if (isSuperAdmin.value) return FULL_ACCESS;

    if (normalizeModuleKey(moduleId) === "users" && isAdmin.value) {
      return canManageUsers.value ? FULL_ACCESS : VIEW_ONLY;
    }
    if (isAdmin.value) return FULL_ACCESS;
    if (isContractor.value) return VIEW_ONLY;

    const code = pageCodeFor(moduleId);
    if (!code) return VIEW_ONLY;
    if (!isPageCodeGranted(code)) return NO_ACCESS;

    const actions = pageActions(code);
    return {
      canView: true,
      canAdd: actions.has("create"),
      canEdit: actions.has("edit"),
      canDelete: actions.has("delete"),
      canSubmit: actions.has("submit"),
      canExport: actions.has("export"),
      canApprove: actions.has("approve"),
    };
  }

  /**
   * Check if user can view a module
   */
  function canView(moduleId: string): boolean {
    return getModulePermissions(moduleId).canView;
  }

  /**
   * Check if user can add records to a module
   */
  function canAdd(moduleId: string): boolean {
    return getModulePermissions(moduleId).canAdd;
  }

  /**
   * Check if user can edit records in a module
   */
  function canEdit(moduleId: string): boolean {
    return getModulePermissions(moduleId).canEdit;
  }

  /**
   * Check if user can delete records in a module
   */
  function canDelete(moduleId: string): boolean {
    return getModulePermissions(moduleId).canDelete;
  }

  /** Whether the user may submit records for review in a module (page 'submit' grant). */
  function canSubmit(moduleId: string): boolean {
    return getModulePermissions(moduleId).canSubmit;
  }

  /** Whether the user may export from a module (page 'export' grant). */
  function canExport(moduleId: string): boolean {
    return getModulePermissions(moduleId).canExport;
  }

  /**
   * Whether the user may approve records in a module (Draft Governance Workflow): SuperAdmin,
   * Admin, or an 'approve' permission granted on the module's page.
   *
   * @param moduleId - module key (e.g. 'coi', 'repairs', 'university_operations') or page code
   */
  function canApprove(moduleId: string): boolean {
    return getModulePermissions(moduleId).canApprove;
  }

  /**
   * Phase JT-E-2: Activity log access — SuperAdmin, Admin, or Auditor only.
   */
  function canViewActivityLog(): boolean {
    if (isSuperAdmin.value) return true;
    const role = currentRole.value;
    return role === "Admin" || role === "Auditor";
  }

  /**
   * Check if user can access administration section
   */
  const canAccessAdmin = computed(() => {
    return isSuperAdmin.value || canAccessModule("users");
  });

  /**
   * Check if user can manage users / access System Administration.
   * PHASE BBBC (Task E, decision 2): SuperAdmin by default; an Admin qualifies ONLY with an
   * explicit 'users' module grant (override === true) — not by role alone.
   */
  const canManageUsers = computed(() => {
    return isSuperAdmin.value || moduleOverrides.value["users"] === true;
  });

  return {
    // Role checks
    isSuperAdmin,
    isAdmin,
    isStaff,
    isContractor,
    currentRole,
    rankLevel,

    // Module access (for sidebar filtering)
    canAccessModule,
    canViewModule,
    canViewPage,
    canOpenPath,
    isPageGranted,
    moduleCodes,
    hasModuleCode,
    moduleOverrides,
    moduleAssignments,

    // Permission checks
    getModulePermissions,
    canView,
    canAdd,
    canEdit,
    canDelete,
    canSubmit,
    canExport,
    canApprove,
    canViewActivityLog,
    hasPagePermission,
    isPageCodeGranted,
    pageCodeFor,

    // Special permissions
    canAccessAdmin,
    canManageUsers,
  };
}

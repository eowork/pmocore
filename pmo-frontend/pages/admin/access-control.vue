<script setup lang="ts">
// Access Control — modules, module pages, permissions, roles and role permissions in one
// place. Admin and SuperAdmin only, by role alone (see middleware/permission.ts); no
// module or page grant applies. Module and page changes are SuperAdmin-only on the backend.
import type { AcPageModule, AcPermission, AcRole, AcSystemModule } from '~/composables/useAccessControl'

definePageMeta({ middleware: ['auth', 'permission'] })

const { isSuperAdmin } = usePermissions()
const ac = useAccessControl()
const toast = useToast()

type Tab = 'modules' | 'permissions' | 'roles' | 'role-permissions'
const tab = ref<Tab>('modules')

const modules = ref<AcSystemModule[]>([])
const pages = ref<AcPageModule[]>([])
const permissions = ref<AcPermission[]>([])
const roles = ref<AcRole[]>([])

const loading = reactive({ modules: false, pages: false, permissions: false, roles: false })

// Passed to the Permissions and Role Permissions tabs from the other tabs.
const permissionPageFilter = ref<string | null>(null)
const selectedRoleId = ref<string | null>(null)

const loaders = {
  modules: async () => { modules.value = await ac.listModules() },
  pages: async () => { pages.value = await ac.listPages() },
  permissions: async () => { permissions.value = await ac.listPermissions() },
  roles: async () => { roles.value = await ac.listRoles() },
}
type Kind = keyof typeof loaders

/** Reload the named lists; `quiet` skips the loading state (no flicker after a toggle). */
async function reload(kinds: Kind[], quiet = false) {
  await Promise.all(kinds.map(async (k) => {
    if (!quiet) loading[k] = true
    try {
      await loaders[k]()
    } catch (err: any) {
      toast.error(err?.message || `Failed to load ${k}`)
    } finally {
      loading[k] = false
    }
  }))
}

onMounted(() => reload(['modules', 'pages', 'permissions', 'roles']))

// Pages and permissions carry their module/page names, so renames ripple downward.
function onStructureReload(what: 'modules' | 'pages') {
  reload(what === 'modules' ? ['modules', 'pages', 'permissions'] : ['pages', 'permissions'])
}
// Roles list each role's permissions.
function onPermissionsReload() {
  reload(['permissions', 'roles'])
}

function showPermissions(pageId: string) {
  permissionPageFilter.value = pageId
  tab.value = 'permissions'
}
function managePermissions(roleId: string) {
  selectedRoleId.value = roleId
  tab.value = 'role-permissions'
}

const stats = computed(() => [
  { label: 'Modules', value: modules.value.length, icon: 'mdi-view-module', color: 'primary' },
  { label: 'Pages', value: pages.value.length, icon: 'mdi-file-document-multiple-outline', color: 'teal' },
  { label: 'Permissions', value: permissions.value.length, icon: 'mdi-key-chain-variant', color: 'deep-purple' },
  { label: 'Roles', value: roles.value.length, icon: 'mdi-account-key', color: 'orange-darken-2' },
])
</script>

<template>
  <div>
    <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-6">
      <div>
        <h1 class="text-h4 font-weight-bold text-grey-darken-2">Access Control</h1>
        <p class="text-subtitle-1 text-grey-darken-1">
          Modules, pages, permissions and roles of the system
        </p>
      </div>
      <v-btn
        variant="outlined"
        prepend-icon="mdi-refresh"
        :loading="Object.values(loading).some(Boolean)"
        @click="reload(['modules', 'pages', 'permissions', 'roles'])"
      >
        Refresh
      </v-btn>
    </div>

    <v-row class="mb-2">
      <v-col v-for="s in stats" :key="s.label" cols="6" md="3">
        <v-card variant="outlined" class="pa-4 d-flex align-center ga-3">
          <v-avatar :color="s.color" variant="tonal" rounded="lg">
            <v-icon>{{ s.icon }}</v-icon>
          </v-avatar>
          <div>
            <div class="text-h5 font-weight-bold">{{ s.value }}</div>
            <div class="text-caption text-grey-darken-1">{{ s.label }}</div>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <v-card>
      <v-tabs v-model="tab" color="primary" show-arrows>
        <v-tab value="modules" prepend-icon="mdi-view-module">Modules &amp; Pages</v-tab>
        <v-tab value="permissions" prepend-icon="mdi-key-chain-variant">Permissions</v-tab>
        <v-tab value="roles" prepend-icon="mdi-account-key">Roles</v-tab>
        <v-tab value="role-permissions" prepend-icon="mdi-shield-key">Role Permissions</v-tab>
      </v-tabs>
      <v-divider />
      <v-card-text class="pa-4">
        <v-window v-model="tab">
          <v-window-item value="modules">
            <AcModulesTab
              :modules="modules"
              :pages="pages"
              :permissions="permissions"
              :loading="loading.modules || loading.pages"
              :can-manage="isSuperAdmin"
              @reload="onStructureReload"
              @show-permissions="showPermissions"
            />
          </v-window-item>
          <v-window-item value="permissions">
            <AcPermissionsTab
              v-model:page-filter="permissionPageFilter"
              :permissions="permissions"
              :modules="modules"
              :pages="pages"
              :loading="loading.permissions"
              @reload="onPermissionsReload"
            />
          </v-window-item>
          <v-window-item value="roles">
            <AcRolesTab
              :roles="roles"
              :loading="loading.roles"
              @reload="reload(['roles'])"
              @manage-permissions="managePermissions"
            />
          </v-window-item>
          <v-window-item value="role-permissions">
            <AcRolePermissionsTab
              v-model:role-id="selectedRoleId"
              :roles="roles"
              :permissions="permissions"
              :modules="modules"
              :loading="loading.roles || loading.permissions"
              @changed="reload(['roles'], true)"
            />
          </v-window-item>
        </v-window>
      </v-card-text>
    </v-card>
  </div>
</template>

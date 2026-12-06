<script setup lang="ts">
/**
 * Modules & Pages: system modules, each with its pages. Creating, editing and deleting
 * modules and pages is SuperAdmin-only in the API, so Admins get a read-only view.
 */
import type { AcPageModule, AcPermission, AcSystemModule } from '~/composables/useAccessControl'
import { AC_CODE_PATTERN } from '~/composables/useAccessControl'

const props = defineProps<{
  modules: AcSystemModule[]
  pages: AcPageModule[]
  permissions: AcPermission[]
  loading: boolean
  /** SuperAdmin: may change modules and pages. */
  canManage: boolean
}>()
const emit = defineEmits<{
  reload: [what: 'modules' | 'pages']
  showPermissions: [pageId: string]
}>()

const ac = useAccessControl()
const toast = useToast()

const search = ref('')
const openPanels = ref<string[]>([])

function pagesOf(moduleId: string) {
  return props.pages.filter(p => p.module.id === moduleId)
}
function permissionCount(pageId: string) {
  return props.permissions.filter(p => p.page_module?.id === pageId).length
}

const filteredModules = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return props.modules
  return props.modules.filter(m =>
    [m.name, m.code].some(v => v.toLowerCase().includes(q))
    || pagesOf(m.id).some(p => [p.name, p.code, p.route].some(v => v.toLowerCase().includes(q))),
  )
})

const rules = {
  required: (v: unknown) => (v !== null && v !== undefined && String(v).trim() !== '') || 'This field is required',
  code: (v: string) => !v || AC_CODE_PATTERN.test(v) || 'Lowercase letters and digits, words joined by "-" or "_"',
  route: (v: string) => !v || v.startsWith('/') || 'Route must start with "/"',
  int: (v: unknown) => v === null || v === '' || Number.isInteger(Number(v)) || 'Whole number',
}

// ── Module dialog ───────────────────────────────────────────────────
const moduleDialog = ref(false)
const moduleFormRef = ref()
const savingModule = ref(false)
const editingModule = ref<AcSystemModule | null>(null)
const moduleForm = reactive({ name: '', code: '', description: '', sort_order: 0, is_active: true })

function openModule(mod: AcSystemModule | null) {
  editingModule.value = mod
  Object.assign(moduleForm, {
    name: mod?.name ?? '',
    code: mod?.code ?? '',
    description: mod?.description ?? '',
    sort_order: mod?.sort_order ?? (Math.max(0, ...props.modules.map(m => m.sort_order)) + 10),
    is_active: mod?.is_active ?? true,
  })
  moduleDialog.value = true
  nextTick(() => moduleFormRef.value?.resetValidation())
}

async function saveModule() {
  const { valid } = await moduleFormRef.value.validate()
  if (!valid) return
  savingModule.value = true
  try {
    const body = {
      name: moduleForm.name.trim(),
      code: moduleForm.code.trim(),
      description: moduleForm.description.trim() || null,
      sort_order: Number(moduleForm.sort_order) || 0,
      is_active: moduleForm.is_active,
    }
    if (editingModule.value) await ac.updateModule(editingModule.value.id, body)
    else await ac.createModule(body)
    toast.success(editingModule.value ? 'Module updated' : 'Module created')
    moduleDialog.value = false
    emit('reload', 'modules')
  } catch (err: any) {
    toast.error(err?.message || 'Failed to save module')
  } finally {
    savingModule.value = false
  }
}

// ── Page dialog ─────────────────────────────────────────────────────
const pageDialog = ref(false)
const pageFormRef = ref()
const savingPage = ref(false)
const editingPage = ref<AcPageModule | null>(null)
const pageForm = reactive({ module_id: '', name: '', code: '', route: '', description: '', sort_order: 0, is_active: true })

function openPage(moduleId: string, page: AcPageModule | null) {
  editingPage.value = page
  const siblings = pagesOf(moduleId)
  Object.assign(pageForm, {
    module_id: page?.module.id ?? moduleId,
    name: page?.name ?? '',
    code: page?.code ?? '',
    route: page?.route ?? '',
    description: page?.description ?? '',
    sort_order: page?.sort_order ?? (Math.max(0, ...siblings.map(p => p.sort_order)) + 10),
    is_active: page?.is_active ?? true,
  })
  pageDialog.value = true
  nextTick(() => pageFormRef.value?.resetValidation())
}

// Suggest "<module code>_<name>" while creating, until the user types a code themselves.
const codeTouched = ref(false)
watch(() => pageForm.name, (name) => {
  if (editingPage.value || codeTouched.value) return
  const mod = props.modules.find(m => m.id === pageForm.module_id)
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
  pageForm.code = slug && mod ? `${mod.code}_${slug}` : ''
})
watch(pageDialog, (v) => { if (v) codeTouched.value = false })

async function savePage() {
  const { valid } = await pageFormRef.value.validate()
  if (!valid) return
  savingPage.value = true
  try {
    const body = {
      module_id: pageForm.module_id,
      name: pageForm.name.trim(),
      code: pageForm.code.trim(),
      route: pageForm.route.trim(),
      description: pageForm.description.trim() || null,
      sort_order: Number(pageForm.sort_order) || 0,
      is_active: pageForm.is_active,
    }
    if (editingPage.value) await ac.updatePage(editingPage.value.id, body)
    else await ac.createPage(body)
    toast.success(editingPage.value ? 'Page updated' : 'Page created')
    pageDialog.value = false
    emit('reload', 'pages')
  } catch (err: any) {
    toast.error(err?.message || 'Failed to save page')
  } finally {
    savingPage.value = false
  }
}

// ── Delete ──────────────────────────────────────────────────────────
const pendingDelete = ref<{ kind: 'module' | 'page'; id: string; label: string } | null>(null)
const deleting = ref(false)

async function confirmDelete() {
  const target = pendingDelete.value
  if (!target) return
  deleting.value = true
  try {
    if (target.kind === 'module') await ac.deleteModule(target.id)
    else await ac.deletePage(target.id)
    toast.success(`${target.kind === 'module' ? 'Module' : 'Page'} deleted`)
    pendingDelete.value = null
    emit('reload', target.kind === 'module' ? 'modules' : 'pages')
  } catch (err: any) {
    // 409: still in use (assignments, page grants or permissions point at it).
    toast.error(err?.message || 'Failed to delete')
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center ga-2 mb-4">
      <v-text-field
        v-model="search"
        placeholder="Search modules, pages, codes or routes..."
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        style="max-width: 380px"
      />
      <v-chip size="small" variant="tonal" color="primary">
        {{ modules.length }} modules · {{ pages.length }} pages
      </v-chip>
      <v-spacer />
      <v-tooltip :disabled="canManage" text="Only a SuperAdmin can add modules" location="bottom">
        <template #activator="{ props: tip }">
          <span v-bind="tip">
            <v-btn color="primary" prepend-icon="mdi-plus" :disabled="!canManage" @click="openModule(null)">
              Add Module
            </v-btn>
          </span>
        </template>
      </v-tooltip>
    </div>

    <v-alert v-if="!canManage" type="info" variant="tonal" density="compact" class="mb-4">
      Modules and pages can only be changed by a SuperAdmin. You can still review them and their
      permissions.
    </v-alert>

    <v-skeleton-loader v-if="loading && !modules.length" type="list-item-two-line@5" />

    <div v-else-if="!filteredModules.length" class="text-center text-grey py-8">
      <v-icon size="48" color="grey-lighten-1">mdi-view-module-outline</v-icon>
      <div class="mt-2">No modules match your search</div>
    </div>

    <v-expansion-panels v-else v-model="openPanels" multiple variant="accordion">
      <v-expansion-panel v-for="mod in filteredModules" :key="mod.id" :value="mod.id">
        <v-expansion-panel-title>
          <div class="d-flex align-center ga-3 flex-grow-1 mr-2">
            <v-avatar size="32" color="primary" variant="tonal">
              <v-icon size="18">mdi-view-module</v-icon>
            </v-avatar>
            <div class="flex-grow-1">
              <div class="font-weight-bold">{{ mod.name }}</div>
              <div class="text-caption text-grey-darken-1">
                <code>{{ mod.code }}</code>
                <span v-if="mod.description"> · {{ mod.description }}</span>
              </div>
            </div>
            <v-chip size="x-small" variant="tonal">{{ pagesOf(mod.id).length }} pages</v-chip>
            <v-chip size="x-small" variant="tonal" :color="mod.is_active ? 'success' : 'grey'">
              {{ mod.is_active ? 'Active' : 'Inactive' }}
            </v-chip>
            <template v-if="canManage">
              <v-btn icon="mdi-pencil" size="small" variant="text" @click.stop="openModule(mod)" />
              <v-btn
                icon="mdi-delete"
                size="small"
                variant="text"
                color="error"
                @click.stop="pendingDelete = { kind: 'module', id: mod.id, label: mod.name }"
              />
            </template>
          </div>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <div class="d-flex align-center mb-2">
            <div class="text-subtitle-2 text-grey-darken-2">Pages</div>
            <v-spacer />
            <v-btn
              v-if="canManage"
              size="small"
              variant="tonal"
              color="primary"
              prepend-icon="mdi-plus"
              @click="openPage(mod.id, null)"
            >
              Add Page
            </v-btn>
          </div>
          <div v-if="!pagesOf(mod.id).length" class="text-caption text-grey py-2">
            No pages in this module yet.
          </div>
          <v-table v-else density="compact">
            <thead>
              <tr>
                <th>Page</th>
                <th>Code</th>
                <th>Route</th>
                <th style="width: 110px">Status</th>
                <th style="width: 140px">Permissions</th>
                <th v-if="canManage" style="width: 96px" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="page in pagesOf(mod.id)" :key="page.id">
                <td class="font-weight-medium">
                  {{ page.name }}
                  <div v-if="page.description" class="text-caption text-grey">{{ page.description }}</div>
                </td>
                <td><code class="text-caption">{{ page.code }}</code></td>
                <td><code class="text-caption">{{ page.route }}</code></td>
                <td>
                  <v-chip size="x-small" variant="tonal" :color="page.is_active ? 'success' : 'grey'">
                    {{ page.is_active ? 'Active' : 'Soon' }}
                  </v-chip>
                </td>
                <td>
                  <v-btn
                    size="small"
                    variant="text"
                    color="primary"
                    prepend-icon="mdi-key-chain-variant"
                    class="text-none"
                    @click="emit('showPermissions', page.id)"
                  >
                    {{ permissionCount(page.id) }}
                  </v-btn>
                </td>
                <td v-if="canManage" class="text-right">
                  <v-btn icon="mdi-pencil" size="small" variant="text" @click="openPage(mod.id, page)" />
                  <v-btn
                    icon="mdi-delete"
                    size="small"
                    variant="text"
                    color="error"
                    @click="pendingDelete = { kind: 'page', id: page.id, label: page.name }"
                  />
                </td>
              </tr>
            </tbody>
          </v-table>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>

    <!-- Module dialog -->
    <v-dialog v-model="moduleDialog" max-width="560" persistent>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="primary">mdi-view-module</v-icon>
          {{ editingModule ? 'Edit Module' : 'New Module' }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="moduleFormRef" @submit.prevent="saveModule">
            <v-row>
              <v-col cols="12" sm="7">
                <v-text-field v-model="moduleForm.name" label="Name *" :rules="[rules.required]" counter="100" maxlength="100" />
              </v-col>
              <v-col cols="12" sm="5">
                <v-text-field v-model="moduleForm.code" label="Code *" placeholder="e.g., operations" :rules="[rules.required, rules.code]" maxlength="100" />
              </v-col>
              <v-col cols="12">
                <v-textarea v-model="moduleForm.description" label="Description" rows="2" auto-grow variant="outlined" density="comfortable" />
              </v-col>
              <v-col cols="6">
                <v-text-field v-model.number="moduleForm.sort_order" type="number" label="Sort Order" :rules="[rules.int]" />
              </v-col>
              <v-col cols="6" class="d-flex align-center">
                <v-switch v-model="moduleForm.is_active" label="Active" color="success" hide-details inset />
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="savingModule" @click="moduleDialog = false">Cancel</v-btn>
          <v-btn color="primary" variant="flat" :loading="savingModule" @click="saveModule">
            {{ editingModule ? 'Save Changes' : 'Create Module' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Page dialog -->
    <v-dialog v-model="pageDialog" max-width="600" persistent>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="primary">mdi-file-tree</v-icon>
          {{ editingPage ? 'Edit Page' : 'New Page' }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="pageFormRef" @submit.prevent="savePage">
            <v-row>
              <v-col cols="12">
                <v-select
                  v-model="pageForm.module_id"
                  label="Module *"
                  :items="modules"
                  item-title="name"
                  item-value="id"
                  :rules="[rules.required]"
                  variant="outlined"
                  density="comfortable"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="pageForm.name" label="Name *" :rules="[rules.required]" maxlength="100" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="pageForm.code"
                  label="Code *"
                  placeholder="e.g., operations_upr"
                  :rules="[rules.required, rules.code]"
                  maxlength="100"
                  @update:model-value="codeTouched = true"
                />
              </v-col>
              <v-col cols="12">
                <v-text-field
                  v-model="pageForm.route"
                  label="Route *"
                  placeholder="e.g., /university-operations/upr"
                  hint="The frontend path the page lives at; sub-paths fall under it"
                  persistent-hint
                  :rules="[rules.required, rules.route]"
                />
              </v-col>
              <v-col cols="12">
                <v-textarea v-model="pageForm.description" label="Description" rows="2" auto-grow variant="outlined" density="comfortable" />
              </v-col>
              <v-col cols="6">
                <v-text-field v-model.number="pageForm.sort_order" type="number" label="Sort Order" :rules="[rules.int]" />
              </v-col>
              <v-col cols="6" class="d-flex align-center">
                <v-switch
                  v-model="pageForm.is_active"
                  label="Active"
                  color="success"
                  hint="Inactive pages show as &quot;Soon&quot; and cannot be granted"
                  persistent-hint
                  inset
                />
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="savingPage" @click="pageDialog = false">Cancel</v-btn>
          <v-btn color="primary" variant="flat" :loading="savingPage" @click="savePage">
            {{ editingPage ? 'Save Changes' : 'Create Page' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Delete confirmation -->
    <v-dialog :model-value="!!pendingDelete" max-width="400" persistent>
      <v-card>
        <v-card-title class="text-h6">Confirm Delete</v-card-title>
        <v-card-text>
          Delete the {{ pendingDelete?.kind }} <strong>{{ pendingDelete?.label }}</strong>?
          It must not be in use: a {{ pendingDelete?.kind }} still assigned to users or linked to
          permissions is refused. This action cannot be undone.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="deleting" @click="pendingDelete = null">Cancel</v-btn>
          <v-btn color="error" variant="flat" :loading="deleting" @click="confirmDelete">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

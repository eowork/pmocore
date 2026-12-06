<script setup lang="ts">
/**
 * Permissions, each optionally tied to one module page. Filter by module, page or
 * "no page"; create, edit and delete (system permissions cannot be deleted).
 */
import type { AcPageModule, AcPermission, AcSystemModule } from '~/composables/useAccessControl'
import { AC_CODE_PATTERN, AC_PERMISSION_NAME_PATTERN } from '~/composables/useAccessControl'

const props = defineProps<{
  permissions: AcPermission[]
  modules: AcSystemModule[]
  pages: AcPageModule[]
  loading: boolean
}>()
const emit = defineEmits<{ reload: [] }>()
/** Page filter, set from the Modules tab's permission counts. 'none' = no page. */
const pageFilter = defineModel<string | null>('pageFilter', { default: null })

const ac = useAccessControl()
const toast = useToast()

const search = ref('')
const moduleFilter = ref<string | null>(null)

// Picking a page from the Modules tab also selects its module.
watch(pageFilter, (id) => {
  if (id && id !== 'none') moduleFilter.value = props.pages.find(p => p.id === id)?.module.id ?? null
}, { immediate: true })

const pageFilterItems = computed(() => [
  { title: 'No page (unlinked)', value: 'none' },
  ...props.pages
    .filter(p => !moduleFilter.value || p.module.id === moduleFilter.value)
    .map(p => ({ title: `${p.module.name ?? ''} › ${p.name}`, value: p.id })),
])

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return props.permissions.filter((p) => {
    if (pageFilter.value === 'none' && p.page_module) return false
    if (pageFilter.value && pageFilter.value !== 'none' && p.page_module?.id !== pageFilter.value) return false
    if (moduleFilter.value && p.page_module?.module.id !== moduleFilter.value) return false
    if (!q) return true
    return [p.name, p.display_name, p.description, p.resource, p.action]
      .some(v => v?.toLowerCase().includes(q))
  })
})

const hasFilters = computed(() => !!(search.value || moduleFilter.value || pageFilter.value))
function clearFilters() {
  search.value = ''
  moduleFilter.value = null
  pageFilter.value = null
}

const headers = [
  { title: 'Permission', key: 'name' },
  { title: 'Resource · Action', key: 'resource', width: 200 },
  { title: 'Module › Page', key: 'page', sortable: false, width: 260 },
  { title: '', key: 'actions', sortable: false, align: 'end' as const, width: 96 },
]

// Page select in the dialog, grouped by module through the title.
const pageItems = computed(() =>
  props.pages.map(p => ({ title: `${p.module.name ?? ''} › ${p.name}`, value: p.id, active: p.is_active })),
)

// ── Dialog ──────────────────────────────────────────────────────────
const dialog = ref(false)
const formRef = ref()
const saving = ref(false)
const editing = ref<AcPermission | null>(null)
const form = reactive({
  name: '',
  display_name: '',
  description: '',
  resource: '',
  action: '',
  page_module_id: null as string | null,
})

const rules = {
  required: (v: unknown) => (v !== null && v !== undefined && String(v).trim() !== '') || 'This field is required',
  name: (v: string) => !v || AC_PERMISSION_NAME_PATTERN.test(v) || 'Lowercase words joined by ".", "_" or "-", e.g. coi.project.edit',
  segment: (v: string) => !v || AC_CODE_PATTERN.test(v) || 'Lowercase letters and digits, words joined by "_" or "-"',
}

function open(perm: AcPermission | null) {
  editing.value = perm
  Object.assign(form, {
    name: perm?.name ?? '',
    display_name: perm?.display_name ?? '',
    description: perm?.description ?? '',
    resource: perm?.resource ?? '',
    action: perm?.action ?? '',
    page_module_id: perm?.page_module?.id
      ?? (pageFilter.value && pageFilter.value !== 'none' ? pageFilter.value : null),
  })
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

// Suggest the name from resource + action while creating, until the name is typed.
const nameTouched = ref(false)
watch(dialog, (v) => { if (v) nameTouched.value = false })
watch(() => [form.resource, form.action], ([r, a]) => {
  if (editing.value || nameTouched.value) return
  form.name = r && a ? `${r}.${a}` : ''
})

async function save() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  try {
    const body = {
      name: form.name.trim(),
      display_name: form.display_name.trim() || null,
      description: form.description.trim() || null,
      resource: form.resource.trim(),
      action: form.action.trim(),
      page_module_id: form.page_module_id,
    }
    if (editing.value) await ac.updatePermission(editing.value.id, body)
    else await ac.createPermission(body)
    toast.success(editing.value ? 'Permission updated' : 'Permission created')
    dialog.value = false
    emit('reload')
  } catch (err: any) {
    toast.error(err?.message || 'Failed to save permission')
  } finally {
    saving.value = false
  }
}

// ── Delete ──────────────────────────────────────────────────────────
const pendingDelete = ref<AcPermission | null>(null)
const deleting = ref(false)

async function confirmDelete() {
  if (!pendingDelete.value) return
  deleting.value = true
  try {
    await ac.deletePermission(pendingDelete.value.id)
    toast.success('Permission deleted')
    pendingDelete.value = null
    emit('reload')
  } catch (err: any) {
    toast.error(err?.message || 'Failed to delete permission')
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
        placeholder="Search name, resource or action..."
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        style="max-width: 300px"
      />
      <v-select
        v-model="moduleFilter"
        :items="modules"
        item-title="name"
        item-value="id"
        label="Module"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        style="max-width: 220px"
        @update:model-value="pageFilter = null"
      />
      <v-autocomplete
        v-model="pageFilter"
        :items="pageFilterItems"
        label="Page"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        style="max-width: 280px"
      />
      <v-btn v-if="hasFilters" variant="text" size="small" prepend-icon="mdi-filter-remove" @click="clearFilters">
        Clear
      </v-btn>
      <v-chip size="small" variant="tonal" color="primary">{{ filtered.length }} of {{ permissions.length }}</v-chip>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" @click="open(null)">Add Permission</v-btn>
    </div>

    <v-data-table
      :headers="headers"
      :items="filtered"
      :loading="loading"
      :items-per-page="25"
      density="comfortable"
      hover
    >
      <template #item.name="{ item }">
        <div class="py-2">
          <div class="d-flex align-center ga-2">
            <code class="text-body-2">{{ item.name }}</code>
            <v-chip v-if="item.is_system" size="x-small" color="purple" variant="tonal">System</v-chip>
          </div>
          <div v-if="item.display_name" class="text-body-2">{{ item.display_name }}</div>
          <div v-if="item.description" class="text-caption text-grey">{{ item.description }}</div>
        </div>
      </template>
      <template #item.resource="{ item }">
        <v-chip size="x-small" variant="outlined" class="mr-1">{{ item.resource }}</v-chip>
        <v-chip size="x-small" variant="tonal" color="primary">{{ item.action }}</v-chip>
      </template>
      <template #item.page="{ item }">
        <template v-if="item.page_module">
          <div class="text-caption text-grey-darken-1">{{ item.page_module.module.name }}</div>
          <div class="text-body-2 font-weight-medium">
            {{ item.page_module.name }}
            <v-chip v-if="!item.page_module.is_active" size="x-small" variant="tonal" color="grey" class="ml-1">Soon</v-chip>
          </div>
        </template>
        <span v-else class="text-caption text-grey">No page</span>
      </template>
      <template #item.actions="{ item }">
        <v-btn icon="mdi-pencil" size="small" variant="text" @click="open(item)" />
        <v-tooltip :disabled="!item.is_system" text="System permissions cannot be deleted" location="start">
          <template #activator="{ props: tip }">
            <span v-bind="tip">
              <v-btn
                icon="mdi-delete"
                size="small"
                variant="text"
                color="error"
                :disabled="item.is_system"
                @click="pendingDelete = item"
              />
            </span>
          </template>
        </v-tooltip>
      </template>
      <template #no-data>
        <div class="text-center text-grey py-6">
          <v-icon size="40" color="grey-lighten-1">mdi-key-chain-variant</v-icon>
          <div class="mt-2">{{ hasFilters ? 'No permissions match the filters' : 'No permissions yet' }}</div>
        </div>
      </template>
    </v-data-table>

    <!-- Permission dialog -->
    <v-dialog v-model="dialog" max-width="600" persistent>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="primary">mdi-key-chain-variant</v-icon>
          {{ editing ? 'Edit Permission' : 'New Permission' }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-alert v-if="editing?.is_system" type="warning" variant="tonal" density="compact" class="mb-4">
            System permission — code checks it by name, so rename it only with a matching code change.
          </v-alert>
          <v-form ref="formRef" @submit.prevent="save">
            <v-row>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.resource" label="Resource *" placeholder="e.g., upr_report" :rules="[rules.required, rules.segment]" maxlength="100" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.action" label="Action *" placeholder="e.g., approve" :rules="[rules.required, rules.segment]" maxlength="100" />
              </v-col>
              <v-col cols="12">
                <v-text-field
                  v-model="form.name"
                  label="Name *"
                  placeholder="e.g., upr_report.approve"
                  :rules="[rules.required, rules.name]"
                  maxlength="100"
                  @update:model-value="nameTouched = true"
                />
              </v-col>
              <v-col cols="12">
                <v-text-field v-model="form.display_name" label="Display Name" maxlength="255" />
              </v-col>
              <v-col cols="12">
                <v-textarea v-model="form.description" label="Description" rows="2" auto-grow variant="outlined" density="comfortable" />
              </v-col>
              <v-col cols="12">
                <v-autocomplete
                  v-model="form.page_module_id"
                  :items="pageItems"
                  label="Module Page"
                  hint="The page this permission belongs to; leave empty for a general permission"
                  persistent-hint
                  clearable
                  variant="outlined"
                  density="comfortable"
                >
                  <template #item="{ props: itemProps, item }">
                    <v-list-item v-bind="itemProps">
                      <template v-if="!item.raw.active" #append>
                        <v-chip size="x-small" variant="tonal" color="grey">Soon</v-chip>
                      </template>
                    </v-list-item>
                  </template>
                </v-autocomplete>
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" variant="flat" :loading="saving" @click="save">
            {{ editing ? 'Save Changes' : 'Create Permission' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Delete confirmation -->
    <v-dialog :model-value="!!pendingDelete" max-width="400" persistent>
      <v-card>
        <v-card-title class="text-h6">Confirm Delete</v-card-title>
        <v-card-text>
          Delete the permission <code>{{ pendingDelete?.name }}</code>? Every role that holds it
          loses it at once. This action cannot be undone.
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

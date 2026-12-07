<script setup lang="ts">
/**
 * Roles: create, edit and delete. Protected/system roles cannot be renamed or
 * deleted, and a role still held by users cannot be deleted.
 */
import type { AcRole } from '~/composables/useAccessControl'
import { AC_ROLE_NAME_PATTERN } from '~/composables/useAccessControl'

const props = defineProps<{
  roles: AcRole[]
  loading: boolean
}>()
const emit = defineEmits<{ reload: []; managePermissions: [roleId: string] }>()

const ac = useAccessControl()
const toast = useToast()

const search = ref('')
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return props.roles
  return props.roles.filter(r =>
    [r.name, r.display_name, r.description].some(v => v?.toLowerCase().includes(q)))
})

const headers = [
  { title: 'Role', key: 'name' },
  { title: 'Rank', key: 'rank', width: 90 },
  { title: 'Users', key: 'user_count', width: 90 },
  { title: 'Permissions', key: 'permissions', sortable: false, width: 140 },
  { title: '', key: 'actions', sortable: false, align: 'end' as const, width: 96 },
]

function deleteBlockReason(r: AcRole): string {
  if (r.is_protected || r.is_system) return 'Built-in roles cannot be deleted'
  if (r.user_count > 0) return `Held by ${r.user_count} user${r.user_count === 1 ? '' : 's'} — reassign them first`
  return ''
}

// ── Dialog ──────────────────────────────────────────────────────────
const dialog = ref(false)
const formRef = ref()
const saving = ref(false)
const editing = ref<AcRole | null>(null)
const form = reactive({
  name: '',
  display_name: '',
  description: '',
  rank: null as number | null,
})
const nameLocked = computed(() => !!editing.value && (editing.value.is_protected || editing.value.is_system))

const rules = {
  required: (v: unknown) => (v !== null && v !== undefined && String(v).trim() !== '') || 'This field is required',
  name: (v: string) => !v || AC_ROLE_NAME_PATTERN.test(v) || 'Start with a letter; letters, digits, spaces, "_" or "-"',
  rank: (v: unknown) => v === null || v === '' || Number.isInteger(Number(v)) || 'Whole number',
}

function open(role: AcRole | null) {
  editing.value = role
  Object.assign(form, {
    name: role?.name ?? '',
    display_name: role?.display_name ?? '',
    description: role?.description ?? '',
    rank: role?.rank ?? null,
  })
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

async function save() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  try {
    const rank = form.rank === null || (form.rank as unknown) === '' ? null : Number(form.rank)
    const body = {
      display_name: form.display_name.trim() || null,
      description: form.description.trim() || null,
      rank,
    }
    if (editing.value) {
      await ac.updateRole(editing.value.id, nameLocked.value ? body : { ...body, name: form.name.trim() })
    } else {
      await ac.createRole({ ...body, name: form.name.trim() })
    }
    toast.success(editing.value ? 'Role updated' : 'Role created')
    dialog.value = false
    emit('reload')
  } catch (err: any) {
    toast.error(err?.message || 'Failed to save role')
  } finally {
    saving.value = false
  }
}

// ── Delete ──────────────────────────────────────────────────────────
const pendingDelete = ref<AcRole | null>(null)
const deleting = ref(false)

async function confirmDelete() {
  if (!pendingDelete.value) return
  deleting.value = true
  try {
    await ac.deleteRole(pendingDelete.value.id)
    toast.success('Role deleted')
    pendingDelete.value = null
    emit('reload')
  } catch (err: any) {
    toast.error(err?.message || 'Failed to delete role')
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
        placeholder="Search roles..."
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        style="max-width: 300px"
      />
      <v-chip size="small" variant="tonal" color="primary">{{ filtered.length }} roles</v-chip>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" @click="open(null)">Add Role</v-btn>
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
            <span class="font-weight-medium">{{ item.display_name || item.name }}</span>
            <v-chip v-if="item.is_system" size="x-small" color="purple" variant="tonal">System</v-chip>
            <v-chip v-if="item.is_protected" size="x-small" color="amber-darken-2" variant="tonal" prepend-icon="mdi-lock">Protected</v-chip>
          </div>
          <code v-if="item.display_name" class="text-caption">{{ item.name }}</code>
          <div v-if="item.description" class="text-caption text-grey">{{ item.description }}</div>
        </div>
      </template>
      <template #item.rank="{ item }">
        <span v-if="item.rank !== null">{{ item.rank }}</span>
        <span v-else class="text-grey">—</span>
      </template>
      <template #item.user_count="{ item }">
        <v-chip size="small" variant="tonal" :color="item.user_count ? 'info' : 'grey'">{{ item.user_count }}</v-chip>
      </template>
      <template #item.permissions="{ item }">
        <v-btn size="small" variant="tonal" color="primary" prepend-icon="mdi-key-chain-variant" @click="emit('managePermissions', item.id)">
          {{ item.permissions.length }}
        </v-btn>
      </template>
      <template #item.actions="{ item }">
        <v-btn icon="mdi-pencil" size="small" variant="text" @click="open(item)" />
        <v-tooltip :disabled="!deleteBlockReason(item)" :text="deleteBlockReason(item)" location="start">
          <template #activator="{ props: tip }">
            <span v-bind="tip">
              <v-btn
                icon="mdi-delete"
                size="small"
                variant="text"
                color="error"
                :disabled="!!deleteBlockReason(item)"
                @click="pendingDelete = item"
              />
            </span>
          </template>
        </v-tooltip>
      </template>
      <template #no-data>
        <div class="text-center text-grey py-6">
          <v-icon size="40" color="grey-lighten-1">mdi-account-key</v-icon>
          <div class="mt-2">{{ search ? 'No roles match the search' : 'No roles yet' }}</div>
        </div>
      </template>
    </v-data-table>

    <!-- Role dialog -->
    <v-dialog v-model="dialog" max-width="500" persistent>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="primary">mdi-account-key</v-icon>
          {{ editing ? 'Edit Role' : 'New Role' }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="formRef" @submit.prevent="save">
            <v-text-field
              v-model="form.name"
              label="Name *"
              placeholder="e.g., Encoder"
              :rules="nameLocked ? [] : [rules.required, rules.name]"
              :disabled="nameLocked"
              :hint="nameLocked ? 'Built-in role names cannot be changed' : ''"
              :persistent-hint="nameLocked"
              maxlength="100"
              class="mb-2"
            />
            <v-text-field v-model="form.display_name" label="Display Name" maxlength="255" class="mb-2" />
            <v-textarea v-model="form.description" label="Description" rows="2" auto-grow variant="outlined" density="comfortable" class="mb-2" />
            <v-text-field
              v-model.number="form.rank"
              label="Rank"
              type="number"
              :rules="[rules.rank]"
            />
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" variant="flat" :loading="saving" @click="save">
            {{ editing ? 'Save Changes' : 'Create Role' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Delete confirmation -->
    <v-dialog :model-value="!!pendingDelete" max-width="400" persistent>
      <v-card>
        <v-card-title class="text-h6">Confirm Delete</v-card-title>
        <v-card-text>
          Delete the role <strong>{{ pendingDelete?.display_name || pendingDelete?.name }}</strong>?
          Its permission links are removed with it.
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

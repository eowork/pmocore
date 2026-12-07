<script setup lang="ts">
/**
 * Role ↔ permission matrix for one role: permissions grouped module › page, plus
 * the ones tied to no page. Each checkbox grants or revokes at once.
 */
import type { AcPermission, AcRole, AcSystemModule } from '~/composables/useAccessControl'

const props = defineProps<{
  roles: AcRole[]
  permissions: AcPermission[]
  modules: AcSystemModule[]
  loading: boolean
}>()
const emit = defineEmits<{ changed: [] }>()
const roleId = defineModel<string | null>('roleId', { default: null })

const ac = useAccessControl()
const toast = useToast()

const role = computed(() => props.roles.find(r => r.id === roleId.value) ?? null)
const roleItems = computed(() => props.roles.map(r => ({
  title: r.display_name || r.name,
  value: r.id,
  subtitle: `${r.permissions.length} permissions`,
})))

// Held permission ids — local copy so toggles show at once; resynced from the role.
const held = ref(new Set<string>())
watch(role, (r) => { held.value = new Set(r?.permissions.map(p => p.id) ?? []) }, { immediate: true })

const search = ref('')
const onlyHeld = ref(false)

interface PageGroup { id: string; name: string; inactive: boolean; perms: AcPermission[] }
interface ModuleGroup { id: string; name: string; pages: PageGroup[]; total: number }

const groups = computed<ModuleGroup[]>(() => {
  const q = search.value.trim().toLowerCase()
  const visible = props.permissions.filter((p) => {
    if (onlyHeld.value && !held.value.has(p.id)) return false
    if (!q) return true
    return [p.name, p.display_name, p.resource, p.action, p.page_module?.name, p.page_module?.module.name]
      .some(v => v?.toLowerCase().includes(q))
  })

  const byModule = new Map<string, ModuleGroup>()
  const moduleOrder = new Map(props.modules.map((m, i) => [m.id, i]))
  for (const p of visible) {
    const mod = p.page_module?.module
    const modKey = mod?.id ?? '__none'
    let g = byModule.get(modKey)
    if (!g) {
      g = { id: modKey, name: mod?.name ?? 'Not linked to a page', pages: [], total: 0 }
      byModule.set(modKey, g)
    }
    const pageKey = p.page_module?.id ?? '__none'
    let pg = g.pages.find(x => x.id === pageKey)
    if (!pg) {
      pg = { id: pageKey, name: p.page_module?.name ?? 'General', inactive: p.page_module ? !p.page_module.is_active : false, perms: [] }
      g.pages.push(pg)
    }
    pg.perms.push(p)
    g.total++
  }
  return [...byModule.values()].sort((a, b) =>
    (moduleOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (moduleOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER))
})

function heldCount(perms: AcPermission[]) {
  return perms.filter(p => held.value.has(p.id)).length
}

// ── Toggling ────────────────────────────────────────────────────────
const busy = ref(new Set<string>())
const bulkBusy = ref(false)

async function setHeld(permId: string, on: boolean): Promise<boolean> {
  if (!role.value || held.value.has(permId) === on) return true
  busy.value = new Set(busy.value).add(permId)
  try {
    if (on) await ac.grantRolePermission(role.value.id, permId)
    else await ac.revokeRolePermission(role.value.id, permId)
    const next = new Set(held.value)
    if (on) next.add(permId)
    else next.delete(permId)
    held.value = next
    return true
  } catch (err: any) {
    toast.error(err?.message || `Failed to ${on ? 'grant' : 'revoke'} permission`)
    return false
  } finally {
    const next = new Set(busy.value)
    next.delete(permId)
    busy.value = next
  }
}

async function toggle(permId: string, on: boolean | null) {
  if (await setHeld(permId, !!on)) emit('changed')
}

/** Grant or revoke every permission in a group, one call each. */
async function setGroup(perms: AcPermission[], on: boolean) {
  bulkBusy.value = true
  let failed = 0
  try {
    for (const p of perms) if (!(await setHeld(p.id, on))) failed++
  } finally {
    bulkBusy.value = false
  }
  if (!failed) toast.success(on ? 'Permissions granted' : 'Permissions revoked')
  emit('changed')
}
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center ga-2 mb-4">
      <v-autocomplete
        v-model="roleId"
        :items="roleItems"
        label="Role"
        prepend-inner-icon="mdi-account-key"
        variant="outlined"
        density="compact"
        hide-details
        style="max-width: 300px; min-width: 240px"
      >
        <template #item="{ props: itemProps, item }">
          <v-list-item v-bind="itemProps" :subtitle="item.raw.subtitle" />
        </template>
      </v-autocomplete>
      <v-text-field
        v-model="search"
        placeholder="Search permissions..."
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        hide-details
        clearable
        :disabled="!role"
        style="max-width: 280px"
      />
      <v-switch v-model="onlyHeld" label="Granted only" color="primary" density="compact" hide-details inset :disabled="!role" />
      <v-spacer />
      <v-chip v-if="role" size="small" variant="tonal" color="primary">
        {{ held.size }} of {{ permissions.length }} granted
      </v-chip>
    </div>

    <div v-if="loading" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="!role" class="text-center text-grey py-10">
      <v-icon size="48" color="grey-lighten-1">mdi-account-key</v-icon>
      <div class="mt-2">Pick a role to manage its permissions</div>
    </div>

    <div v-else-if="!groups.length" class="text-center text-grey py-10">
      <v-icon size="48" color="grey-lighten-1">mdi-key-remove</v-icon>
      <div class="mt-2">{{ search || onlyHeld ? 'No permissions match' : 'No permissions defined yet' }}</div>
    </div>

    <v-expansion-panels v-else multiple variant="accordion">
      <v-expansion-panel v-for="g in groups" :key="g.id">
        <v-expansion-panel-title>
          <div class="d-flex align-center ga-3 flex-grow-1">
            <v-icon :color="g.id === '__none' ? 'grey' : 'primary'">
              {{ g.id === '__none' ? 'mdi-link-off' : 'mdi-view-module' }}
            </v-icon>
            <span class="font-weight-medium">{{ g.name }}</span>
            <v-chip
              size="x-small"
              variant="tonal"
              :color="heldCount(g.pages.flatMap(p => p.perms)) === g.total ? 'success' : heldCount(g.pages.flatMap(p => p.perms)) ? 'warning' : 'grey'"
            >
              {{ heldCount(g.pages.flatMap(p => p.perms)) }} / {{ g.total }}
            </v-chip>
          </div>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <div v-for="pg in g.pages" :key="pg.id" class="mb-4">
            <div class="d-flex align-center ga-2 mb-1">
              <v-icon size="18" color="grey-darken-1">mdi-file-document-outline</v-icon>
              <span class="text-subtitle-2">{{ pg.name }}</span>
              <v-chip v-if="pg.inactive" size="x-small" variant="tonal" color="grey">Soon</v-chip>
              <span class="text-caption text-grey">{{ heldCount(pg.perms) }} / {{ pg.perms.length }}</span>
              <v-spacer />
              <v-btn size="x-small" variant="text" color="primary" :disabled="bulkBusy || heldCount(pg.perms) === pg.perms.length" @click="setGroup(pg.perms, true)">
                Grant all
              </v-btn>
              <v-btn size="x-small" variant="text" color="error" :disabled="bulkBusy || !heldCount(pg.perms)" @click="setGroup(pg.perms, false)">
                Revoke all
              </v-btn>
            </div>
            <v-row dense>
              <v-col v-for="p in pg.perms" :key="p.id" cols="12" sm="6" lg="4">
                <v-checkbox
                  :model-value="held.has(p.id)"
                  :disabled="busy.has(p.id) || bulkBusy"
                  color="primary"
                  density="compact"
                  hide-details
                  @update:model-value="toggle(p.id, $event)"
                >
                  <template #label>
                    <div>
                      <div class="text-body-2">{{ p.display_name || p.name }}</div>
                      <code v-if="p.display_name" class="text-caption">{{ p.name }}</code>
                    </div>
                  </template>
                </v-checkbox>
              </v-col>
            </v-row>
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
  </div>
</template>

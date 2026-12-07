<script setup lang="ts">
// PHASE BBBA (BBBA-3e) + BBBF (Track 4): admin Access Requests queue with bulk actions, search & filters.
//
// A request names a module and the pages asked for (requested_pages). Approving grants the
// pages the admin keeps checked (granted_pages, at least one); the user gets the module
// assignment and those page grants. Legacy level-based requests (no pages) still show and
// approve with a level.
import {
  ACCESS_LEVEL_OPTIONS,
  type AccessRequest,
} from '~/utils/accessControl'

definePageMeta({ middleware: ['auth', 'permission'] })

const api = useApi()
const toast = useToast()
// Module and page names/notes for the requested pages.
const req = useAccessRequest()
const isPageRequest = (r: AccessRequest | null) => !!r?.requested_pages?.length

const rows = ref<AccessRequest[]>([])
const loading = ref(false)
const selected = ref<string[]>([])

// Filters
const statusFilter = ref('PENDING')
const search = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const STATUS_OPTIONS = [
  { title: 'Pending', value: 'PENDING' },
  { title: 'Approved', value: 'APPROVED' },
  { title: 'Denied', value: 'DENIED' },
  { title: 'Revoked', value: 'REVOKED' },
  { title: 'Cancelled', value: 'CANCELLED' },
  { title: 'Expired', value: 'EXPIRED' },
  { title: 'Archived', value: 'ARCHIVED' },
  { title: 'All', value: 'ALL' },
]

// Per-row decision dialog
const dialog = ref(false)
const mode = ref<'APPROVE' | 'DENY'>('APPROVE')
const active = ref<AccessRequest | null>(null)
const grantedLevel = ref('')
/** Pages to grant on approval — starts as every requested page; the admin may uncheck some. */
const grantedPages = ref<string[]>([])
const note = ref('')
const saving = ref(false)
const levelOptions = ACCESS_LEVEL_OPTIONS

const headers = [
  { title: 'User', key: 'user', sortable: false },
  { title: 'Module', key: 'requested_module' },
  { title: 'Requested Pages', key: 'requested_pages', sortable: false },
  { title: 'Status', key: 'status' },
  { title: 'Requested On', key: 'requested_at' },
  { title: 'Actions', key: 'actions', sortable: false, align: 'end' as const },
]

function fullName(r: AccessRequest): string {
  if (!r.user) return '—'
  return `${r.user.first_name || ''} ${r.user.last_name || ''}`.trim() || r.user.email || '—'
}
function statusColor(s: string): string {
  const map: Record<string, string> = {
    APPROVED: 'success',
    DENIED: 'error',
    REVOKED: 'deep-orange',
    CANCELLED: 'blue-grey',
    EXPIRED: 'grey-darken-1',
    ARCHIVED: 'grey',
    PENDING: 'warning',
  }
  return map[s] || 'warning'
}

async function load() {
  loading.value = true
  selected.value = []
  try {
    const params = new URLSearchParams()
    params.set('status', statusFilter.value)
    if (search.value) params.set('q', search.value)
    if (dateFrom.value) params.set('from', dateFrom.value)
    if (dateTo.value) params.set('to', dateTo.value)
    rows.value = await api.get<AccessRequest[]>(`/api/access-requests?${params.toString()}`)
  } catch (e: any) {
    toast.error(e?.data?.message || 'Failed to load access requests.')
  } finally {
    loading.value = false
  }
}

// Per-row
function openApprove(r: AccessRequest) {
  active.value = r; mode.value = 'APPROVE'
  grantedLevel.value = r.requested_level ?? ''
  grantedPages.value = [...(r.requested_pages ?? [])]
  note.value = ''; dialog.value = true
}
function openDeny(r: AccessRequest) {
  active.value = r; mode.value = 'DENY'; note.value = ''; dialog.value = true
}
function toggleGranted(code: string) {
  grantedPages.value = grantedPages.value.includes(code)
    ? grantedPages.value.filter(c => c !== code)
    : [...grantedPages.value, code]
}
const canConfirm = computed(() =>
  mode.value === 'DENY' || !isPageRequest(active.value) || grantedPages.value.length > 0)

/** Pages shown for a row: granted ones once approved (when the backend reports them), else requested. */
function rowPages(r: AccessRequest): { code: string; name: string; note: string; granted: boolean | null }[] {
  const granted = r.status !== 'PENDING' && r.granted_pages ? new Set(r.granted_pages) : null
  return (r.requested_pages ?? []).map(code => ({ ...req.pageInfo(code), granted: granted ? granted.has(code) : null }))
}

async function confirm() {
  if (!active.value || !canConfirm.value) return
  saving.value = true
  try {
    const payload: Record<string, unknown> = { decision: mode.value, decision_note: note.value || undefined }
    if (mode.value === 'APPROVE') {
      if (isPageRequest(active.value)) payload.granted_pages = grantedPages.value
      else payload.granted_level = grantedLevel.value
    }
    await api.patch(`/api/access-requests/${active.value.id}/decide`, payload)
    toast.success(mode.value === 'APPROVE' ? 'Access granted.' : 'Request denied.')
    dialog.value = false
    await load()
  } catch (e: any) {
    toast.error(e?.data?.message || 'Could not record the decision.')
  } finally {
    saving.value = false
  }
}

// PHASE BBBG (Track 2): lifecycle actions — revoke (confirm; removes access), reopen, expire.
const revokeDialog = ref(false)
const revokeTarget = ref<AccessRequest | null>(null)
const revokeNote = ref('')
const lifecycleBusy = ref(false)

function openRevoke(r: AccessRequest) {
  revokeTarget.value = r; revokeNote.value = ''; revokeDialog.value = true
}
async function doRevoke() {
  if (!revokeTarget.value) return
  lifecycleBusy.value = true
  try {
    await api.patch(`/api/access-requests/${revokeTarget.value.id}/revoke`, {
      decision_note: revokeNote.value || undefined,
    })
    toast.success('Access revoked.')
    revokeDialog.value = false
    await load()
  } catch (e: any) {
    toast.error(e?.data?.message || 'Could not revoke access.')
  } finally {
    lifecycleBusy.value = false
  }
}
async function reopen(r: AccessRequest) {
  lifecycleBusy.value = true
  try {
    await api.patch(`/api/access-requests/${r.id}/reopen`, {})
    toast.success('Request reopened (pending).')
    await load()
  } catch (e: any) {
    toast.error(e?.data?.message || 'Could not reopen the request.')
  } finally {
    lifecycleBusy.value = false
  }
}
async function expire(r: AccessRequest) {
  lifecycleBusy.value = true
  try {
    await api.patch(`/api/access-requests/${r.id}/expire`, {})
    toast.success('Request marked expired.')
    await load()
  } catch (e: any) {
    toast.error(e?.data?.message || 'Could not expire the request.')
  } finally {
    lifecycleBusy.value = false
  }
}

// Bulk
const acting = ref(false)
async function bulkDecide(decision: 'APPROVE' | 'DENY') {
  if (!selected.value.length) return
  acting.value = true
  try {
    const res = await api.patch<{ approved: number; denied: number; skipped: number }>(
      '/api/access-requests/bulk-decide', { ids: selected.value, decision })
    toast.success(`${decision === 'APPROVE' ? 'Approved' : 'Denied'}: ${res.approved + res.denied}, skipped: ${res.skipped}`)
    await load()
  } catch (e: any) {
    toast.error(e?.data?.message || 'Bulk action failed.')
  } finally {
    acting.value = false
  }
}
async function bulkArchive() {
  if (!selected.value.length) return
  acting.value = true
  try {
    const res = await api.patch<{ archived: number }>('/api/access-requests/bulk-archive', { ids: selected.value })
    toast.success(`Archived ${res.archived} request(s).`)
    await load()
  } catch (e: any) {
    toast.error(e?.data?.message || 'Archive failed.')
  } finally {
    acting.value = false
  }
}

let searchTimer: ReturnType<typeof setTimeout> | null = null
watch(search, () => { if (searchTimer) clearTimeout(searchTimer); searchTimer = setTimeout(load, 350) })
watch([statusFilter, dateFrom, dateTo], load)

onMounted(() => {
  load()
  req.loadCatalog()
})
</script>

<template>
  <v-container fluid class="pa-4">
    <div class="d-flex align-center ga-2 mb-4">
      <v-icon color="primary">mdi-account-key-outline</v-icon>
      <h1 class="text-h6 font-weight-bold mb-0">Access Requests</h1>
      <v-spacer />
      <v-btn variant="text" prepend-icon="mdi-refresh" :loading="loading" @click="load">Refresh</v-btn>
    </div>

    <!-- Sticky filter bar -->
    <v-card elevation="1" rounded="lg" class="mb-3 pa-3" style="position: sticky; top: 8px; z-index: 2">
      <v-row dense align="center">
        <v-col cols="12" sm="4" md="3">
          <v-text-field v-model="search" label="Search user / module / status" density="compact"
                        variant="outlined" hide-details prepend-inner-icon="mdi-magnify" clearable />
        </v-col>
        <v-col cols="6" sm="3" md="2">
          <v-select v-model="statusFilter" :items="STATUS_OPTIONS" item-title="title" item-value="value"
                    label="Status" density="compact" variant="outlined" hide-details />
        </v-col>
        <v-col cols="6" sm="3" md="2">
          <v-text-field v-model="dateFrom" type="date" label="From" density="compact" variant="outlined" hide-details />
        </v-col>
        <v-col cols="6" sm="3" md="2">
          <v-text-field v-model="dateTo" type="date" label="To" density="compact" variant="outlined" hide-details />
        </v-col>
      </v-row>
    </v-card>

    <!-- Bulk action toolbar -->
    <v-expand-transition>
      <v-card v-if="selected.length" elevation="1" rounded="lg" class="mb-3 pa-2 d-flex align-center ga-2"
              color="primary" variant="tonal">
        <span class="text-body-2 font-weight-medium ms-2">{{ selected.length }} selected</span>
        <v-spacer />
        <v-btn size="small" color="success" variant="flat" :loading="acting" @click="bulkDecide('APPROVE')">Approve</v-btn>
        <v-btn size="small" color="error" variant="flat" :loading="acting" @click="bulkDecide('DENY')">Deny</v-btn>
        <v-btn size="small" color="grey" variant="flat" :loading="acting" @click="bulkArchive">Archive</v-btn>
      </v-card>
    </v-expand-transition>

    <v-card elevation="1" rounded="lg">
      <v-data-table
        v-model="selected"
        :headers="headers"
        :items="rows"
        :loading="loading"
        item-value="id"
        show-select
        density="comfortable"
        no-data-text="No access requests match the current filters."
      >
        <template #item.user="{ item }">
          <div class="font-weight-medium">{{ fullName(item) }}</div>
          <div class="text-caption text-medium-emphasis">{{ item.user?.email }}</div>
        </template>
        <template #item.requested_module="{ item }">
          <span class="font-weight-medium">{{ req.moduleName(item.requested_module) }}</span>
        </template>
        <template #item.requested_pages="{ item }">
          <div v-if="isPageRequest(item)" class="d-flex flex-wrap ga-1 py-2">
            <v-tooltip v-for="p in rowPages(item)" :key="p.code" :text="p.note || p.name" :disabled="!p.note" max-width="320" location="top">
              <template #activator="{ props: tip }">
                <v-chip
                  v-bind="tip"
                  size="small"
                  variant="tonal"
                  :color="p.granted === false ? 'grey' : 'primary'"
                  :class="{ 'text-decoration-line-through': p.granted === false }"
                  :prepend-icon="p.granted ? 'mdi-check' : undefined"
                >
                  {{ p.name }}
                </v-chip>
              </template>
            </v-tooltip>
          </div>
          <v-chip v-else-if="item.requested_level" size="small" variant="outlined" color="grey-darken-1">
            Legacy · {{ item.requested_level }}
          </v-chip>
          <span v-else class="text-caption text-medium-emphasis">—</span>
        </template>
        <template #item.status="{ item }">
          <v-chip size="small" variant="tonal" :color="statusColor(item.status)">{{ item.status }}</v-chip>
        </template>
        <template #item.requested_at="{ item }">
          <span class="text-caption text-medium-emphasis">{{ new Date(item.requested_at).toLocaleDateString() }}</span>
        </template>
        <template #item.actions="{ item }">
          <template v-if="item.status === 'PENDING'">
            <v-btn size="small" color="success" variant="text" @click="openApprove(item)">Approve</v-btn>
            <v-btn size="small" color="error" variant="text" @click="openDeny(item)">Deny</v-btn>
            <v-btn size="small" color="grey-darken-1" variant="text" :loading="lifecycleBusy"
                   @click="expire(item)">Expire</v-btn>
          </template>
          <template v-else-if="item.status === 'APPROVED'">
            <v-btn size="small" color="deep-orange" variant="text" :loading="lifecycleBusy"
                   @click="openRevoke(item)">Revoke</v-btn>
          </template>
          <template v-else-if="['DENIED', 'REVOKED', 'EXPIRED'].includes(item.status)">
            <v-btn size="small" color="primary" variant="text" :loading="lifecycleBusy"
                   @click="reopen(item)">Reopen</v-btn>
          </template>
          <span v-else class="text-caption text-medium-emphasis">—</span>
        </template>
      </v-data-table>
    </v-card>

    <v-dialog v-model="dialog" max-width="560">
      <v-card>
        <v-card-title class="text-subtitle-1 font-weight-bold">
          {{ mode === 'APPROVE' ? 'Approve access' : 'Deny request' }}
        </v-card-title>
        <v-card-text>
          <div class="text-body-2 mb-1">
            <strong>{{ active ? fullName(active) : '' }}</strong> requests
            <strong>{{ active ? req.moduleName(active.requested_module) : '' }}</strong>
          </div>
          <p v-if="active?.justification" class="text-caption text-medium-emphasis mb-3">
            “{{ active.justification }}”
          </p>

          <!-- Page request: check the pages to grant (approve) or list them (deny) -->
          <template v-if="isPageRequest(active)">
            <div class="text-caption text-medium-emphasis mt-2 mb-1">
              {{ mode === 'APPROVE' ? 'Pages to grant — uncheck any you do not want to grant' : 'Requested pages' }}
            </div>
            <v-card variant="outlined" rounded="lg">
              <v-list density="compact" class="py-0">
                <v-list-item
                  v-for="p in rowPages(active!)"
                  :key="p.code"
                  :class="mode === 'APPROVE' ? '' : 'py-2'"
                  @click="mode === 'APPROVE' && toggleGranted(p.code)"
                >
                  <template v-if="mode === 'APPROVE'" #prepend>
                    <v-checkbox-btn
                      :model-value="grantedPages.includes(p.code)"
                      color="success"
                      density="compact"
                      class="mr-2"
                      @click.stop="toggleGranted(p.code)"
                    />
                  </template>
                  <v-list-item-title class="text-body-2 font-weight-medium">{{ p.name }}</v-list-item-title>
                  <div v-if="p.note" class="text-caption text-medium-emphasis mt-1" style="white-space: normal">
                    {{ p.note }}
                  </div>
                </v-list-item>
              </v-list>
            </v-card>
            <p v-if="mode === 'APPROVE'" class="text-caption text-medium-emphasis mt-2 mb-0">
              Approving assigns the module and grants the checked pages. What the user can do on them
              follows their role's page permissions.
            </p>
            <p v-if="mode === 'APPROVE' && !grantedPages.length" class="text-caption text-error mt-1 mb-0">
              Check at least one page, or deny the request instead.
            </p>
          </template>

          <!-- Legacy level request -->
          <template v-else>
            <p class="text-body-2 mb-3">Legacy request · <strong>{{ active?.requested_level }}</strong></p>
            <v-select v-if="mode === 'APPROVE'" v-model="grantedLevel" label="Granted level"
                      :items="levelOptions" item-title="title" item-value="value" variant="outlined"
                      density="compact" hint="You may grant a lower level than requested." persistent-hint />
          </template>
          <v-textarea v-model="note" :label="mode === 'APPROVE' ? 'Note (optional)' : 'Reason (optional)'"
                      variant="outlined" density="compact" rows="2" class="mt-3" counter="1000" maxlength="1000" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialog = false">Cancel</v-btn>
          <v-btn :color="mode === 'APPROVE' ? 'success' : 'error'" variant="flat" :loading="saving"
                 :disabled="!canConfirm" @click="confirm">
            {{ mode === 'APPROVE' ? 'Approve' : 'Deny' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- PHASE BBBG (Track 2): revoke confirmation — revoking removes the user's live module access. -->
    <v-dialog v-model="revokeDialog" max-width="480">
      <v-card>
        <v-card-title class="text-subtitle-1 font-weight-bold">Revoke access</v-card-title>
        <v-card-text>
          <v-alert type="warning" variant="tonal" density="compact" class="mb-3">
            This removes <strong>{{ revokeTarget ? req.moduleName(revokeTarget.requested_module) : '' }}</strong>
            access for <strong>{{ revokeTarget ? fullName(revokeTarget) : '' }}</strong> immediately.
            The request is kept as REVOKED for audit.
          </v-alert>
          <div v-if="revokeTarget && isPageRequest(revokeTarget)" class="mb-3">
            <div class="text-caption text-medium-emphasis mb-1">Pages that lose their grant</div>
            <div class="d-flex flex-wrap ga-1">
              <v-chip
                v-for="p in rowPages(revokeTarget).filter(x => x.granted !== false)"
                :key="p.code"
                size="small"
                variant="tonal"
                color="deep-orange"
              >
                {{ p.name }}
              </v-chip>
            </div>
          </div>
          <v-textarea v-model="revokeNote" label="Reason (optional)" variant="outlined"
                      density="compact" rows="2" counter="1000" maxlength="1000" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="revokeDialog = false">Cancel</v-btn>
          <v-btn color="deep-orange" variant="flat" :loading="lifecycleBusy" @click="doRevoke">Revoke</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

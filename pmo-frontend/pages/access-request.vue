<script setup lang="ts">
// PHASE BBBD (Track 5, BBBD-5c): standalone "Request Access" page reached from the User Menu.
// Replaces the dashboard panel (Task F) — keeps the dashboard analytics-first.
//
// The user asks for pages, not a level: one or more pages in one or more modules. Approval
// assigns the module and grants those pages; what they can do there follows their role's page
// permissions. Only pages the user does not hold and has not already asked for are offered.
import type { AccessRequest } from '~/utils/accessControl'
import { countSelected, type PageSelection } from '~/composables/useAccessRequest'

definePageMeta({ middleware: ['auth'] })

const toast = useToast()
const req = useAccessRequest()

const selection = ref<PageSelection>({})
const justification = ref('')
const submitting = ref(false)
const selectedCount = computed(() => countSelected(selection.value))

async function submit() {
  if (!selectedCount.value) return
  submitting.value = true
  try {
    const sent = await req.submit(selection.value, justification.value)
    toast.success(`${sent === 1 ? 'Request' : `${sent} requests`} submitted — pending administrator approval.`)
    selection.value = {}
    justification.value = ''
    await req.loadMine()
  } catch (e: any) {
    toast.error(e?.data?.message || e?.message || 'Could not submit request.')
    await req.loadMine()
  } finally {
    submitting.value = false
  }
}

function statusColor(s: string): string {
  return s === 'APPROVED' ? 'success' : s === 'DENIED' ? 'error' : s === 'CANCELLED' ? 'blue-grey' : 'warning'
}

// PHASE BBBG (Track 2): let users withdraw their own pending request.
const api = useApi()
const cancelling = ref<string | null>(null)
async function cancelRequest(r: AccessRequest) {
  cancelling.value = r.id
  try {
    await api.patch(`/api/access-requests/${r.id}/cancel`, {})
    toast.success('Request cancelled.')
    await req.loadMine()
  } catch (e: any) {
    toast.error(e?.data?.message || e?.message || 'Could not cancel the request.')
  } finally {
    cancelling.value = null
  }
}

// A locked module redirects here with ?module=<key>&denied=<path>. Name the module the user was
// turned away from and open it in the picker, so the redirect does not read as a dead end.
const route = useRoute()
const deniedModule = computed(() => {
  const m = route.query.module
  const value = Array.isArray(m) ? m[0] : m
  return value ? req.moduleCodeFor(value) : ''
})
const highlight = computed(() =>
  deniedModule.value && req.requestable.value.some(m => m.code === deniedModule.value) ? [deniedModule.value] : [],
)
/** The module the user was turned away from can only be granted by an administrator. */
const deniedAdminOnly = computed(() => !!deniedModule.value && !req.isSelfRequestable(deniedModule.value))

onMounted(() => req.load())
</script>

<template>
  <v-container class="py-6" style="max-width: 760px">
    <div class="d-flex align-center ga-2 mb-4">
      <v-icon color="primary">mdi-lock-open-outline</v-icon>
      <h1 class="text-h6 font-weight-bold mb-0">Request Page Access</h1>
    </div>

    <v-alert
      v-if="deniedModule"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-4"
      icon="mdi-lock-outline"
    >
      <strong>{{ req.moduleName(deniedModule) }}</strong> is locked for your account.
      <template v-if="deniedAdminOnly">
        It cannot be requested here — ask an administrator to grant it to you.
      </template>
      <template v-else>
        Choose the pages you need below — an administrator has to grant them before you can open them.
      </template>
    </v-alert>

    <v-card elevation="1" rounded="lg" class="mb-4">
      <v-card-text>
        <div v-if="req.loading.value" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" />
        </div>
        <template v-else-if="req.requestable.value.length">
          <p class="text-body-2 text-medium-emphasis mb-1">
            Select the pages you need. You can pick several pages, in one module or both.
          </p>
          <p class="text-caption text-medium-emphasis mb-4">
            <v-icon size="14" class="mr-1">mdi-information-outline</v-icon>
            Other modules (Repair Projects, GAD, Reference Data, reviews and administration) are
            granted directly by an administrator and cannot be requested.
          </p>
          <AccessPagePicker v-model="selection" :modules="req.requestable.value" :highlight="highlight" />
          <v-textarea v-model="justification" label="Reason (optional)" variant="outlined" density="compact"
                      rows="2" class="mt-4" counter="1000" maxlength="1000" />
          <p class="text-caption text-medium-emphasis mt-2">
            What you can do on a granted page follows your role's permissions.
          </p>
          <div class="d-flex align-center justify-end ga-3">
            <span v-if="selectedCount" class="text-caption text-medium-emphasis">
              {{ selectedCount }} page{{ selectedCount === 1 ? '' : 's' }} selected
            </span>
            <v-btn color="primary" variant="flat" :loading="submitting"
                   :disabled="!selectedCount" @click="submit">Submit Request</v-btn>
          </div>
        </template>
        <v-alert v-else type="info" variant="tonal" density="compact">
          You already have access to every available page, or your requests are pending review.
        </v-alert>
      </v-card-text>
    </v-card>

    <template v-if="req.myRequests.value.length">
      <div class="text-caption text-medium-emphasis mb-2">Your requests</div>
      <v-card elevation="1" rounded="lg">
        <v-list density="compact">
          <v-list-item v-for="r in req.myRequests.value" :key="r.id">
            <v-list-item-title class="font-weight-medium">{{ req.describeRequest(r).module }}</v-list-item-title>
            <div class="d-flex flex-wrap ga-1 mt-1">
              <v-chip v-for="p in req.describeRequest(r).pages" :key="p" size="x-small" variant="outlined">{{ p }}</v-chip>
            </div>
            <template #append>
              <div class="d-flex align-center ga-2">
                <v-chip size="small" :color="statusColor(r.status)" variant="tonal">{{ r.status }}</v-chip>
                <v-btn v-if="r.status === 'PENDING'" size="x-small" variant="text" color="blue-grey"
                       :loading="cancelling === r.id" @click="cancelRequest(r)">Cancel</v-btn>
              </div>
            </template>
          </v-list-item>
        </v-list>
      </v-card>
    </template>
  </v-container>
</template>

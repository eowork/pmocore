<script setup lang="ts">
// PHASE BBBD (Track 5, BBBD-5b): first-login onboarding wizard. Forced by middleware/auth.ts when
// the authenticated user's profile is incomplete. Collects identity confirmation + professional
// info, lets them request module access (business-friendly), then shows an approval timeline.
import { CAMPUS_OPTIONS } from '~/utils/campus'
import { countSelected, type PageSelection } from '~/composables/useAccessRequest'

definePageMeta({ middleware: ['auth'] })

const api = useApi()
const toast = useToast()
const authStore = useAuthStore()

const STEPS = ['Identity', 'Professional Info', 'Request Access', 'Submit', 'Status']
const step = ref(0)
const submitting = ref(false)

const form = ref({
  position: '',
  office: '',
  campus: (authStore.user as any)?.campus || '',
  justification: '',
})

// Request Access step: one or more pages in one or more modules (no level). Approval assigns the
// module and grants the pages; what the user may do there follows their role's page permissions.
const req = useAccessRequest()
const selection = ref<PageSelection>({})
const selectedCount = computed(() => countSelected(selection.value))
/** Selected pages grouped by module, for the review step. */
const selectedGroups = computed(() =>
  Object.entries(selection.value)
    .filter(([, pages]) => pages.length)
    .map(([module, pages]) => ({ module: req.moduleName(module), pages: pages.map(req.pageName) })),
)
onMounted(() => req.load())

const fullName = computed(() => authStore.userFullName)
const email = computed(() => authStore.userEmail)

// Step 2 is the only required gate (professional info).
const canProceedProfessional = computed(() => !!form.value.position && !!form.value.campus)

function next() {
  if (step.value < STEPS.length - 1) step.value++
}
function back() {
  if (step.value > 0) step.value--
}

async function submit() {
  submitting.value = true
  try {
    // Complete the profile.
    await api.patch('/api/auth/me', {
      position: form.value.position || undefined,
      office: form.value.office || undefined,
      campus: form.value.campus || undefined,
      profile_completed: true,
    })
    // One access request per module with pages selected.
    await req.submit(selection.value, form.value.justification)
    // Refresh the session so the onboarding gate releases.
    await authStore.fetchCurrentUser()
    await req.loadMine()
    toast.success('Onboarding complete.')
    step.value = 4 // Status
  } catch (e: any) {
    toast.error(e?.data?.message || e?.message || 'Could not complete onboarding.')
  } finally {
    submitting.value = false
  }
}

function finish() {
  navigateTo('/dashboard')
}

function statusColor(s: string): string {
  return s === 'APPROVED' ? 'success' : s === 'DENIED' ? 'error' : 'warning'
}
</script>

<template>
  <v-container class="py-6" style="max-width: 720px">
    <div class="text-center mb-4">
      <v-icon color="primary" size="40">mdi-account-arrow-right-outline</v-icon>
      <h1 class="text-h5 font-weight-bold mt-2">Welcome — let's set up your account</h1>
      <p class="text-body-2 text-medium-emphasis">A few quick steps before you get started.</p>
    </div>

    <!-- Step header -->
    <div class="d-flex align-center justify-center ga-2 mb-4 flex-wrap">
      <template v-for="(s, i) in STEPS" :key="s">
        <v-chip :color="i === step ? 'primary' : i < step ? 'success' : 'grey-lighten-1'"
                :variant="i <= step ? 'flat' : 'tonal'" size="small">
          {{ i + 1 }}. {{ s }}
        </v-chip>
      </template>
    </div>

    <v-card elevation="1" rounded="lg">
      <v-window v-model="step">
        <!-- Step 1 — Identity -->
        <v-window-item :value="0">
          <v-card-text>
            <div class="text-subtitle-1 font-weight-bold mb-3">Confirm your identity</div>
            <v-text-field :model-value="fullName" label="Full name" variant="outlined" density="compact" readonly />
            <v-text-field :model-value="email" label="Email" variant="outlined" density="compact" readonly />
            <p class="text-caption text-medium-emphasis">These come from your institutional account and can't be changed here.</p>
          </v-card-text>
        </v-window-item>

        <!-- Step 2 — Professional -->
        <v-window-item :value="1">
          <v-card-text>
            <div class="text-subtitle-1 font-weight-bold mb-3">Professional information</div>
            <v-alert type="info" variant="tonal" density="compact" class="mb-4" icon="mdi-information-outline">
              Please spell out your complete titles. Some positions and offices are project-based and
              may be lengthy — avoid abbreviations where possible.
            </v-alert>
            <v-textarea v-model="form.position" label="Position"
                        placeholder="e.g., Project Development Officer III — Infrastructure Monitoring Unit"
                        hint="Please spell out your complete position title. Avoid abbreviations where possible."
                        persistent-hint auto-grow rows="2" counter="300" maxlength="300"
                        variant="outlined" density="compact" :rules="[(v: string) => !!v || 'Required']" />
            <v-textarea v-model="form.office" label="Office / Unit / Department"
                        placeholder="e.g., Planning, Development and Physical Infrastructure Office"
                        hint="Please provide your complete office, unit, or department name."
                        persistent-hint auto-grow rows="2" counter="300" maxlength="300"
                        variant="outlined" density="compact" class="mt-3" />
            <v-select v-model="form.campus" :items="CAMPUS_OPTIONS" item-title="title" item-value="value"
                      label="Campus" variant="outlined" density="compact" class="mt-3"
                      :rules="[(v: string) => !!v || 'Required']" />
          </v-card-text>
        </v-window-item>

        <!-- Step 3 — Request Access (one or more pages, in one or more modules) -->
        <v-window-item :value="2">
          <v-card-text>
            <div class="text-subtitle-1 font-weight-bold mb-1">Request access (optional)</div>
            <p class="text-caption text-medium-emphasis mb-3">
              The CSU Core Dashboard is already available to you. Select the pages you need in
              University Operations, Infrastructure Projects, or both. An administrator reviews each
              request; what you can do on a granted page follows your role.
            </p>
            <p class="text-caption text-medium-emphasis mb-3">
              <v-icon size="14" class="mr-1">mdi-information-outline</v-icon>
              Other modules are granted directly by an administrator when your work needs them.
            </p>
            <div v-if="req.loading.value" class="d-flex justify-center py-6">
              <v-progress-circular indeterminate color="primary" />
            </div>
            <AccessPagePicker v-else-if="req.requestable.value.length" v-model="selection" :modules="req.requestable.value" />
            <v-alert v-else type="info" variant="tonal" density="compact">
              No additional pages are available to request.
            </v-alert>
            <v-textarea v-model="form.justification" label="Reason (optional)" variant="outlined"
                        density="compact" rows="2" class="mt-3" :disabled="selectedCount === 0" />
          </v-card-text>
        </v-window-item>

        <!-- Step 4 — Submit -->
        <v-window-item :value="3">
          <v-card-text>
            <div class="text-subtitle-1 font-weight-bold mb-3">Review &amp; submit</div>
            <v-list density="compact" class="bg-transparent">
              <v-list-item title="Position" :subtitle="form.position || '—'" />
              <v-list-item title="Office" :subtitle="form.office || '—'" />
              <v-list-item title="Campus" :subtitle="CAMPUS_OPTIONS.find(c => c.value === form.campus)?.title || '—'" />
            </v-list>
            <div v-if="selectedGroups.length" class="mt-2">
              <div class="text-caption text-medium-emphasis mb-1">Requested pages</div>
              <div v-for="g in selectedGroups" :key="g.module" class="mb-2">
                <div class="text-body-2 font-weight-medium">{{ g.module }}</div>
                <div class="d-flex flex-wrap ga-1 mt-1">
                  <v-chip v-for="p in g.pages" :key="p" size="small" variant="tonal" color="primary">{{ p }}</v-chip>
                </div>
              </div>
            </div>
            <p v-else class="text-caption text-medium-emphasis mt-2">No additional access requested (dashboard only).</p>
          </v-card-text>
        </v-window-item>

        <!-- Step 5 — Status -->
        <v-window-item :value="4">
          <v-card-text>
            <div class="text-subtitle-1 font-weight-bold mb-3">You're all set</div>
            <v-alert type="success" variant="tonal" density="compact" class="mb-3">
              Your profile is complete. You now have dashboard access.
            </v-alert>
            <template v-if="req.myRequests.value.length">
              <div class="text-caption text-medium-emphasis mb-2">Access request status</div>
              <v-timeline density="compact" side="end" truncate-line="both">
                <v-timeline-item v-for="r in req.myRequests.value" :key="r.id" :dot-color="statusColor(r.status)" size="small">
                  <div class="text-body-2 font-weight-medium">{{ req.describeRequest(r).module }}</div>
                  <div class="text-caption text-medium-emphasis">{{ req.describeRequest(r).pages.join(', ') }}</div>
                  <div class="text-caption" :class="`text-${statusColor(r.status)}`">{{ r.status }}</div>
                </v-timeline-item>
              </v-timeline>
            </template>
          </v-card-text>
        </v-window-item>
      </v-window>

      <v-divider />
      <v-card-actions class="pa-4">
        <v-btn v-if="step > 0 && step < 4" variant="text" @click="back">Back</v-btn>
        <v-spacer />
        <v-btn v-if="step === 0" color="primary" variant="flat" @click="next">Continue</v-btn>
        <v-btn v-else-if="step === 1" color="primary" variant="flat" :disabled="!canProceedProfessional" @click="next">Continue</v-btn>
        <v-btn v-else-if="step === 2" color="primary" variant="flat" @click="next">Continue</v-btn>
        <v-btn v-else-if="step === 3" color="primary" variant="flat" :loading="submitting" @click="submit">Submit</v-btn>
        <v-btn v-else color="primary" variant="flat" @click="finish">Go to Dashboard</v-btn>
      </v-card-actions>
    </v-card>
  </v-container>
</template>

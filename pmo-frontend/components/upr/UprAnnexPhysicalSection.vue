<script setup lang="ts">
/**
 * M&E Annex B (infrastructure projects) or Annex C (repair, maintenance and fabrication),
 * GET/POST /upr/physical-projects?annex=. Annex B splits into Locally / Externally Funded
 * lists; Annex C has one list. Rows reorder within annex + "Summary for F.Y." year + funding.
 */
import type { UprFundingType, UprPhysicalAnnex, UprPhysicalProject } from '~/composables/useUpr'
import { FUNDING_TYPE_LABEL, amountRule, formatAmount, formatPct, percentRule, toAmount, toText } from '~/composables/useUpr'

const props = defineProps<{ reportId: string; editable: boolean; fiscalYear: number; annex: UprPhysicalAnnex }>()
const emit = defineEmits<{ count: [n: number] }>()

const isInfra = computed(() => props.annex === 'INFRASTRUCTURE')
const groupKey = (p: UprPhysicalProject) => `${p.fiscal_year}|${p.funding_type ?? ''}`
const { items, loading, busyId, load, save, remove, move } = useUprSection<UprPhysicalProject>(
  'physical-projects',
  () => props.reportId,
  { annex: props.annex },
  { groupKey },
)
watch(items, v => emit('count', v.length), { immediate: true })
onMounted(load)

/** Annex B: one list per funding type. Annex C: a single list (funding type null). */
const lists = computed<{ funding: UprFundingType | null; title: string; icon: string }[]>(() =>
  isInfra.value
    ? (['LOCAL', 'EXTERNAL'] as UprFundingType[]).map(f => ({
        funding: f,
        title: `Annex B · ${FUNDING_TYPE_LABEL[f]}`,
        icon: f === 'LOCAL' ? 'mdi-office-building-cog-outline' : 'mdi-earth',
      }))
    : [{ funding: null, title: 'Annex C · Repair, Maintenance and Fabrication', icon: 'mdi-hammer-wrench' }],
)
const listOf = (f: UprFundingType | null) => items.value.filter(p => (p.funding_type ?? null) === f)
const color = computed(() => (isInfra.value ? 'deep-orange' : 'brown'))

// ── Form ────────────────────────────────────────────────────────────
const dialog = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const formRef = ref()
const emptyForm = () => ({
  funding_type: null as UprFundingType | null,
  fiscal_year: props.fiscalYear,
  title: '',
  original_cost: '',
  revised_cost: '',
  revised_cost_vo_no: '',
  date_started: '',
  contractor: '',
  original_completion: '',
  revised_completion: '',
  revised_completion_vo_no: '',
  status_target_pct: '',
  status_actual_pct: '',
  status_as_of: '',
  remarks: '',
  details: '',
  mov_link: '',
})
const form = reactive(emptyForm())

function openDialog(funding: UprFundingType | null, item?: UprPhysicalProject) {
  editingId.value = item?.id ?? null
  Object.assign(form, emptyForm(), { funding_type: funding })
  if (item) {
    for (const key of Object.keys(form) as (keyof typeof form)[]) {
      const value = item[key as keyof UprPhysicalProject]
      if (value !== null && value !== undefined) (form as any)[key] = value
    }
  }
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

const notBeforeStart = (v: string) =>
  !v || !form.date_started || v >= form.date_started || 'Cannot be before the date started'
const max = (n: number) => (v: string) => (v?.length ?? 0) <= n || `At most ${n} characters`

async function submit() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  const body: Record<string, unknown> = {
    // INFRASTRUCTURE needs a funding type; REPAIR must send none.
    funding_type: isInfra.value ? form.funding_type : null,
    fiscal_year: Number(form.fiscal_year),
    title: form.title.trim(),
    original_cost: toAmount(form.original_cost),
    revised_cost: toAmount(form.revised_cost),
    revised_cost_vo_no: toText(form.revised_cost_vo_no),
    date_started: form.date_started || null,
    contractor: toText(form.contractor),
    original_completion: form.original_completion || null,
    revised_completion: form.revised_completion || null,
    revised_completion_vo_no: toText(form.revised_completion_vo_no),
    status_target_pct: toAmount(form.status_target_pct),
    status_actual_pct: toAmount(form.status_actual_pct),
    status_as_of: form.status_as_of || null,
    mov_link: toText(form.mov_link),
  }
  if (isInfra.value) body.remarks = toText(form.remarks)
  else body.details = toText(form.details)
  const ok = await save(body, editingId.value)
  saving.value = false
  if (ok) dialog.value = false
}

const truncate = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n)}…` : s)
</script>

<template>
  <div>
    <UprSectionCard
      v-for="list in lists"
      :key="list.funding ?? 'repair'"
      :title="list.title"
      :subtitle="isInfra ? 'Status of infrastructure projects' : 'Status of repair, maintenance and fabrication works'"
      :icon="list.icon"
      :color="color"
      :items="listOf(list.funding)"
      :loading="loading"
      :editable="editable"
      :busy-id="busyId"
      add-label="Add Project"
      empty-text="No projects listed"
      :empty-hint="editable ? 'Add each project with its cost, contractor, schedule and accomplishment rate.' : ''"
      :group-key="groupKey"
      :group-label="(p) => `Summary for F.Y. ${p.fiscal_year}`"
      :delete-label="(p) => truncate(p.title)"
      @add="openDialog(list.funding)"
      @edit="(p) => openDialog(p.funding_type, p)"
      @delete="remove"
      @move="move"
    >
      <template #item="{ item }">
        <div class="text-subtitle-2 font-weight-bold mb-1">{{ item.title }}</div>
        <div class="d-flex flex-wrap ga-2 mb-1">
          <v-chip v-if="item.original_cost || item.revised_cost" size="x-small" variant="tonal" prepend-icon="mdi-cash">
            ₱ {{ formatAmount(item.original_cost) }}
            <template v-if="item.revised_cost">
              → ₱ {{ formatAmount(item.revised_cost) }}<template v-if="item.revised_cost_vo_no">&nbsp;(VO {{ item.revised_cost_vo_no }})</template>
            </template>
          </v-chip>
          <v-chip v-if="item.contractor" size="x-small" variant="tonal" prepend-icon="mdi-account-hard-hat-outline">
            {{ item.contractor }}
          </v-chip>
          <v-chip v-if="item.date_started || item.original_completion" size="x-small" variant="tonal" prepend-icon="mdi-calendar-range">
            {{ item.date_started ? formatDate(item.date_started) : '—' }} →
            {{ item.original_completion ? formatDate(item.original_completion) : '—' }}
            <template v-if="item.revised_completion">
              (revised {{ formatDate(item.revised_completion) }}<template v-if="item.revised_completion_vo_no">, VO {{ item.revised_completion_vo_no }}</template>)
            </template>
          </v-chip>
          <v-chip
            v-if="item.status_target_pct || item.status_actual_pct"
            size="x-small"
            variant="tonal"
            :color="color"
            prepend-icon="mdi-chart-line"
          >
            Target {{ formatPct(item.status_target_pct) }} · Actual {{ formatPct(item.status_actual_pct) }}
            <template v-if="item.status_as_of">&nbsp;(as of {{ formatDate(item.status_as_of) }})</template>
          </v-chip>
        </div>
        <div v-if="item.details" class="text-body-2 text-grey-darken-2 upr-prewrap">
          <strong>Details:</strong> {{ item.details }}
        </div>
        <div v-if="item.remarks" class="text-body-2 text-grey-darken-2 upr-prewrap">
          <strong>Remarks:</strong> {{ item.remarks }}
        </div>
        <a v-if="item.mov_link" :href="item.mov_link" target="_blank" rel="noopener noreferrer" class="text-caption">
          <v-icon size="14">mdi-link-variant</v-icon> MOVs / photo documentation
        </a>
      </template>
    </UprSectionCard>

    <v-dialog v-model="dialog" max-width="760" persistent scrollable>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon :color="color">{{ isInfra ? 'mdi-office-building-cog-outline' : 'mdi-hammer-wrench' }}</v-icon>
          {{ editingId ? 'Edit Project' : 'Add Project' }}
          <span class="text-caption text-grey ml-1">{{ isInfra ? 'Annex B' : 'Annex C' }}</span>
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="formRef" @submit.prevent="submit">
            <v-row dense>
              <v-col v-if="isInfra" cols="12" sm="8">
                <v-select
                  v-model="form.funding_type"
                  :items="(['LOCAL', 'EXTERNAL'] as UprFundingType[]).map(f => ({ title: FUNDING_TYPE_LABEL[f], value: f }))"
                  label="Funding *"
                  variant="outlined"
                  :rules="[(v: string | null) => !!v || 'Choose the funding type']"
                />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field
                  v-model.number="form.fiscal_year"
                  label="Summary for F.Y. *"
                  type="number"
                  variant="outlined"
                  :rules="[(v: number) => (v >= 2000 && v <= 2100) || 'Enter a year']"
                />
              </v-col>
              <v-col cols="12">
                <v-textarea
                  v-model="form.title"
                  label="Project Title *"
                  rows="2"
                  auto-grow
                  variant="outlined"
                  :rules="[(v: string) => !!v?.trim() || 'This field is required']"
                />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.original_cost" label="Original Cost" prefix="₱" variant="outlined" :rules="[amountRule]" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.revised_cost" label="Revised Cost" prefix="₱" variant="outlined" :rules="[amountRule]" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.revised_cost_vo_no" label="Revised Cost VO No." variant="outlined" :rules="[max(100)]" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.contractor" label="Contractor / Implementing Office" variant="outlined" :rules="[max(255)]" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.date_started" label="Date Started" type="date" variant="outlined" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.original_completion" label="Original Target Completion" type="date" variant="outlined" :rules="[notBeforeStart]" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.revised_completion" label="Revised Target Completion" type="date" variant="outlined" :rules="[notBeforeStart]" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.revised_completion_vo_no" label="Revised Duration VO No." variant="outlined" :rules="[max(100)]" />
              </v-col>
              <v-col cols="12"><div class="text-caption text-grey-darken-1">Status (accomplishment rate)</div></v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.status_target_pct" label="Target" suffix="%" variant="outlined" :rules="[percentRule]" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.status_actual_pct" label="Actual" suffix="%" variant="outlined" :rules="[percentRule]" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.status_as_of" label="As of" type="date" variant="outlined" />
              </v-col>
              <v-col cols="12">
                <v-textarea
                  v-if="isInfra"
                  v-model="form.remarks"
                  label="Remarks"
                  rows="2"
                  auto-grow
                  variant="outlined"
                />
                <v-textarea
                  v-else
                  v-model="form.details"
                  label="Details of Repair / Maintenance / Fabrication"
                  rows="2"
                  auto-grow
                  variant="outlined"
                />
              </v-col>
              <v-col cols="12">
                <v-text-field
                  v-model="form.mov_link"
                  label="Link to MOVs / Photo Documentation"
                  prepend-inner-icon="mdi-link-variant"
                  variant="outlined"
                  :rules="[max(2048)]"
                />
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn :color="color" variant="flat" :loading="saving" @click="submit">
            {{ editingId ? 'Save Changes' : 'Add Project' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.upr-prewrap {
  white-space: pre-line;
}
</style>

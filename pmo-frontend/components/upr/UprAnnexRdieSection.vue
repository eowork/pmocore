<script setup lang="ts">
/**
 * M&E Annex A — Research and Extension projects (GET/POST /upr/rdie-projects).
 * One list per category (Research / Extension) and funding type (Locally / Externally Funded),
 * each headed by its "Summary for F.Y." year. Rows reorder within category + year + funding.
 */
import type { RdieCategory, UprFundingType, UprRdieProject } from '~/composables/useUpr'
import { FUNDING_TYPE_LABEL, amountRule, formatAmount, formatPct, percentRule, toAmount, toText } from '~/composables/useUpr'

const props = defineProps<{ reportId: string; editable: boolean; fiscalYear: number }>()
const emit = defineEmits<{ count: [n: number] }>()

const groupKey = (p: UprRdieProject) => `${p.category}|${p.fiscal_year}|${p.funding_type}`
const { items, loading, busyId, load, save, remove, move } = useUprSection<UprRdieProject>(
  'rdie-projects',
  () => props.reportId,
  {},
  { groupKey },
)
watch(items, v => emit('count', v.length), { immediate: true })
onMounted(load)

const CATEGORIES: { value: RdieCategory; label: string; icon: string }[] = [
  { value: 'RESEARCH', label: 'Research Projects', icon: 'mdi-flask-outline' },
  { value: 'EXTENSION', label: 'Extension Projects', icon: 'mdi-account-group-outline' },
]
const FUNDING: UprFundingType[] = ['LOCAL', 'EXTERNAL']
const category = ref<RdieCategory>('RESEARCH')
const countOf = (c: RdieCategory) => items.value.filter(p => p.category === c).length
const listOf = (c: RdieCategory, f: UprFundingType) =>
  items.value.filter(p => p.category === c && p.funding_type === f)

// ── Form ────────────────────────────────────────────────────────────
const dialog = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const formRef = ref()
const emptyForm = () => ({
  category: 'RESEARCH' as RdieCategory,
  funding_type: 'LOCAL' as UprFundingType,
  fiscal_year: props.fiscalYear,
  title: '',
  total_cost: '',
  funding_source: '',
  proponent: '',
  date_started: '',
  target_completion: '',
  status_target_pct: '',
  status_actual_pct: '',
  status_as_of: '',
  major_accomplishments: '',
  remarks: '',
  mov_link: '',
})
const form = reactive(emptyForm())

function openDialog(c: RdieCategory, f: UprFundingType, item?: UprRdieProject) {
  editingId.value = item?.id ?? null
  Object.assign(form, emptyForm(), { category: c, funding_type: f })
  if (item) {
    for (const key of Object.keys(form) as (keyof typeof form)[]) {
      const value = item[key as keyof UprRdieProject]
      if (value !== null && value !== undefined) (form as any)[key] = value
    }
  }
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

const completionRule = (v: string) =>
  !v || !form.date_started || v >= form.date_started || 'Cannot be before the date started'

async function submit() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  const ok = await save(
    {
      category: form.category,
      funding_type: form.funding_type,
      fiscal_year: Number(form.fiscal_year),
      title: form.title.trim(),
      total_cost: toAmount(form.total_cost),
      funding_source: toText(form.funding_source),
      proponent: toText(form.proponent),
      date_started: form.date_started || null,
      target_completion: form.target_completion || null,
      status_target_pct: toAmount(form.status_target_pct),
      status_actual_pct: toAmount(form.status_actual_pct),
      status_as_of: form.status_as_of || null,
      major_accomplishments: toText(form.major_accomplishments),
      remarks: toText(form.remarks),
      mov_link: toText(form.mov_link),
    },
    editingId.value,
  )
  saving.value = false
  if (ok) dialog.value = false
}

const truncate = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n)}…` : s)
</script>

<template>
  <div>
    <v-alert type="info" variant="tonal" density="compact" icon="mdi-information-outline" class="mb-4">
      <strong>Annex A</strong> — status of the office's research and extension projects, listed
      by the fiscal year they belong to. Carried-over projects keep their original year.
    </v-alert>

    <v-btn-toggle v-model="category" mandatory color="primary" variant="outlined" density="comfortable" class="mb-4">
      <v-btn v-for="c in CATEGORIES" :key="c.value" :value="c.value" :prepend-icon="c.icon" class="text-none">
        {{ c.label }}
        <v-chip size="x-small" class="ml-2" variant="tonal">{{ countOf(c.value) }}</v-chip>
      </v-btn>
    </v-btn-toggle>

    <UprSectionCard
      v-for="f in FUNDING"
      :key="`${category}-${f}`"
      :title="FUNDING_TYPE_LABEL[f]"
      :subtitle="`${CATEGORIES.find(c => c.value === category)?.label} · Annex A`"
      :icon="f === 'LOCAL' ? 'mdi-bank-outline' : 'mdi-earth'"
      color="teal"
      :items="listOf(category, f)"
      :loading="loading"
      :editable="editable"
      :busy-id="busyId"
      add-label="Add Project"
      empty-text="No projects listed"
      :empty-hint="editable ? 'Add each project with its cost, schedule and accomplishment rate.' : ''"
      :group-key="groupKey"
      :group-label="(p) => `Summary for F.Y. ${p.fiscal_year}`"
      :delete-label="(p) => truncate(p.title)"
      @add="openDialog(category, f)"
      @edit="(p) => openDialog(p.category, p.funding_type, p)"
      @delete="remove"
      @move="move"
    >
      <template #item="{ item }">
        <div class="text-subtitle-2 font-weight-bold mb-1">{{ item.title }}</div>
        <div class="d-flex flex-wrap ga-2 mb-1">
          <v-chip v-if="item.total_cost" size="x-small" variant="tonal" prepend-icon="mdi-cash">
            ₱ {{ formatAmount(item.total_cost) }}
          </v-chip>
          <v-chip v-if="item.funding_source" size="x-small" variant="tonal" prepend-icon="mdi-hand-coin-outline">
            {{ item.funding_source }}
          </v-chip>
          <v-chip v-if="item.proponent" size="x-small" variant="tonal" prepend-icon="mdi-account-outline">
            {{ item.proponent }}
          </v-chip>
          <v-chip v-if="item.date_started || item.target_completion" size="x-small" variant="tonal" prepend-icon="mdi-calendar-range">
            {{ item.date_started ? formatDate(item.date_started) : '—' }} →
            {{ item.target_completion ? formatDate(item.target_completion) : '—' }}
          </v-chip>
          <v-chip
            v-if="item.status_target_pct || item.status_actual_pct"
            size="x-small"
            variant="tonal"
            color="teal"
            prepend-icon="mdi-chart-line"
          >
            Target {{ formatPct(item.status_target_pct) }} · Actual {{ formatPct(item.status_actual_pct) }}
            <template v-if="item.status_as_of">&nbsp;(as of {{ formatDate(item.status_as_of) }})</template>
          </v-chip>
        </div>
        <div v-if="item.major_accomplishments" class="text-body-2 text-grey-darken-2 upr-prewrap">
          <strong>Accomplishments:</strong> {{ item.major_accomplishments }}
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
          <v-icon color="teal">mdi-flask-outline</v-icon>
          {{ editingId ? 'Edit Project' : 'Add Project' }}
          <span class="text-caption text-grey ml-1">Annex A</span>
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="formRef" @submit.prevent="submit">
            <v-row dense>
              <v-col cols="12" sm="4">
                <v-select
                  v-model="form.category"
                  :items="CATEGORIES.map(c => ({ title: c.label, value: c.value }))"
                  label="Summary *"
                  variant="outlined"
                />
              </v-col>
              <v-col cols="12" sm="5">
                <v-select
                  v-model="form.funding_type"
                  :items="FUNDING.map(f => ({ title: FUNDING_TYPE_LABEL[f], value: f }))"
                  label="Funding *"
                  variant="outlined"
                />
              </v-col>
              <v-col cols="12" sm="3">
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
                <v-text-field v-model="form.total_cost" label="Total Cost" prefix="₱" variant="outlined" :rules="[amountRule]" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.funding_source" label="Funding Source" variant="outlined" counter="255" :rules="[(v: string) => (v?.length ?? 0) <= 255 || 'Too long']" />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field v-model="form.proponent" label="Proponent / Project Leader" variant="outlined" :rules="[(v: string) => (v?.length ?? 0) <= 255 || 'Too long']" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.date_started" label="Date Started" type="date" variant="outlined" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.target_completion" label="Target Date of Completion" type="date" variant="outlined" :rules="[completionRule]" />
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
                <v-textarea v-model="form.major_accomplishments" label="Major Accomplishments" rows="2" auto-grow variant="outlined" />
              </v-col>
              <v-col cols="12">
                <v-textarea v-model="form.remarks" label="Remarks" rows="2" auto-grow variant="outlined" />
              </v-col>
              <v-col cols="12">
                <v-text-field
                  v-model="form.mov_link"
                  label="Link to MOVs / Photo Documentation"
                  prepend-inner-icon="mdi-link-variant"
                  variant="outlined"
                  :rules="[(v: string) => (v?.length ?? 0) <= 2048 || 'Too long']"
                />
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn color="teal" variant="flat" :loading="saving" @click="submit">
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

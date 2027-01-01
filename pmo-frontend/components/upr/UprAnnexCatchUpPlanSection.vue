<script setup lang="ts">
/**
 * M&E Annex D.5 — catch-up plans (GET/POST /upr/catch-up-plans).
 * Current and Continuing Appropriations, each a list of fiscal-year rows with appropriation,
 * allotment and unreleased amounts (PS, MOOE, CO; totals computed by the API) and the four
 * narratives: reasons for underspending, catch-up plans, facilitating factors, ways forward.
 */
import type { UprAppropriationType, UprCatchUpAmounts, UprCatchUpPlan, UprCatchUpPlanList } from '~/composables/useUpr'
import { amountRule, formatAmount, toAmount, toText } from '~/composables/useUpr'

const props = defineProps<{ reportId: string; editable: boolean; fiscalYear: number }>()
const emit = defineEmits<{ count: [n: number] }>()

const { items, loading, busyId, load, save, remove, move } = useUprSection<UprCatchUpPlan>(
  'catch-up-plans',
  () => props.reportId,
  {},
  {
    extract: (r: UprCatchUpPlanList) => r.groups.flatMap(g => g.rows),
    groupKey: r => r.appropriation_type,
  },
)
watch(items, v => emit('count', v.length), { immediate: true })
onMounted(load)

const GROUPS: { value: UprAppropriationType; title: string; icon: string }[] = [
  { value: 'CURRENT', title: 'Current Appropriations', icon: 'mdi-calendar-today' },
  { value: 'CONTINUING', title: 'Continuing Appropriations', icon: 'mdi-calendar-arrow-right' },
]
const rowsOf = (t: UprAppropriationType) => items.value.filter(r => r.appropriation_type === t)

const AMOUNT_ROWS = [
  { key: 'appropriations', label: 'Appropriations' },
  { key: 'allotment', label: 'Allotment' },
  { key: 'unreleased', label: 'Unreleased Appropriations' },
] as const
const CLASSES = [
  { key: 'ps', label: 'PS' },
  { key: 'mooe', label: 'MOOE' },
  { key: 'co', label: 'CO' },
] as const
const NARRATIVES = [
  { key: 'reasons_underspending', label: 'Reasons for Underspending' },
  { key: 'catch_up_plans', label: 'Catch-up Plans' },
  { key: 'facilitating_factors', label: 'Facilitating Factors' },
  { key: 'ways_forward', label: 'Ways Forward' },
] as const
type AmountKey = `${'appropriation' | 'allotment' | 'unreleased'}_${'ps' | 'mooe' | 'co'}`
/** Form field prefix of each amount row (the response groups them; the request is flat). */
const FIELD_PREFIX = { appropriations: 'appropriation', allotment: 'allotment', unreleased: 'unreleased' } as const

// ── Form ────────────────────────────────────────────────────────────
const dialog = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const formRef = ref()
const emptyForm = () => ({
  appropriation_type: 'CURRENT' as UprAppropriationType,
  fiscal_year: props.fiscalYear,
  appropriation_ps: '', appropriation_mooe: '', appropriation_co: '',
  allotment_ps: '', allotment_mooe: '', allotment_co: '',
  unreleased_ps: '', unreleased_mooe: '', unreleased_co: '',
  reasons_underspending: '', catch_up_plans: '', facilitating_factors: '', ways_forward: '',
})
const form = reactive(emptyForm())

function openDialog(type: UprAppropriationType, item?: UprCatchUpPlan) {
  editingId.value = item?.id ?? null
  Object.assign(form, emptyForm(), { appropriation_type: type })
  if (item) {
    form.fiscal_year = item.fiscal_year
    for (const row of AMOUNT_ROWS) {
      for (const cls of CLASSES) {
        form[`${FIELD_PREFIX[row.key]}_${cls.key}` as AmountKey] = item[row.key][cls.key] ?? ''
      }
    }
    for (const n of NARRATIVES) form[n.key] = item[n.key] ?? ''
  }
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

async function submit() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  const body: Record<string, unknown> = {
    appropriation_type: form.appropriation_type,
    fiscal_year: Number(form.fiscal_year),
  }
  for (const row of AMOUNT_ROWS) {
    for (const cls of CLASSES) {
      const key = `${FIELD_PREFIX[row.key]}_${cls.key}` as AmountKey
      body[key] = toAmount(form[key])
    }
  }
  for (const n of NARRATIVES) body[n.key] = toText(form[n.key])
  const ok = await save(body, editingId.value)
  saving.value = false
  if (ok) dialog.value = false
}

const amounts = (item: UprCatchUpPlan, key: (typeof AMOUNT_ROWS)[number]['key']): UprCatchUpAmounts => item[key]
</script>

<template>
  <div>
    <UprSectionCard
      v-for="g in GROUPS"
      :key="g.value"
      :title="`D.5 Catch-up Plans — ${g.title}`"
      subtitle="Unused appropriations, why they were underspent, and the plan to catch up"
      :icon="g.icon"
      color="purple"
      :items="rowsOf(g.value)"
      :loading="loading"
      :editable="editable"
      :busy-id="busyId"
      add-label="Add Fiscal Year"
      empty-text="Nothing recorded"
      :delete-label="(r) => `FY ${r.fiscal_year} (${g.title})`"
      @add="openDialog(g.value)"
      @edit="(r) => openDialog(r.appropriation_type, r)"
      @delete="remove"
      @move="move"
    >
      <template #item="{ item }">
        <div class="text-subtitle-2 font-weight-bold mb-2">FY {{ item.fiscal_year }}</div>
        <v-table density="compact" class="upr-cu-table mb-2">
          <thead>
            <tr>
              <th />
              <th v-for="c in CLASSES" :key="c.key" class="text-right">{{ c.label }}</th>
              <th class="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in AMOUNT_ROWS" :key="row.key">
              <td class="text-grey-darken-1">{{ row.label }}</td>
              <td v-for="c in CLASSES" :key="c.key" class="text-right">{{ formatAmount(amounts(item, row.key)[c.key]) }}</td>
              <td class="text-right font-weight-bold">{{ formatAmount(amounts(item, row.key).total) }}</td>
            </tr>
          </tbody>
        </v-table>
        <template v-for="n in NARRATIVES" :key="n.key">
          <div v-if="item[n.key]" class="text-body-2 text-grey-darken-2 upr-prewrap">
            <strong>{{ n.label }}:</strong> {{ item[n.key] }}
          </div>
        </template>
      </template>
    </UprSectionCard>

    <v-dialog v-model="dialog" max-width="760" persistent scrollable>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="purple">mdi-run-fast</v-icon>
          {{ editingId ? 'Edit Catch-up Plan' : 'Add Catch-up Plan' }}
          <span class="text-caption text-grey ml-1">Annex D.5</span>
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="formRef" @submit.prevent="submit">
            <v-row dense>
              <v-col cols="12" sm="8">
                <v-select
                  v-model="form.appropriation_type"
                  :items="GROUPS.map(g => ({ title: g.title, value: g.value }))"
                  label="Appropriation *"
                  variant="outlined"
                />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field
                  v-model.number="form.fiscal_year"
                  label="Fiscal Year *"
                  type="number"
                  variant="outlined"
                  :rules="[(v: number) => (v >= 2000 && v <= 2100) || 'Enter a year']"
                />
              </v-col>
              <template v-for="row in AMOUNT_ROWS" :key="row.key">
                <v-col cols="12"><div class="text-caption text-grey-darken-1">{{ row.label }}</div></v-col>
                <v-col v-for="c in CLASSES" :key="c.key" cols="12" sm="4">
                  <v-text-field
                    v-model="form[`${FIELD_PREFIX[row.key]}_${c.key}` as AmountKey]"
                    :label="c.label"
                    prefix="₱"
                    variant="outlined"
                    :rules="[amountRule]"
                  />
                </v-col>
              </template>
              <v-col v-for="n in NARRATIVES" :key="n.key" cols="12">
                <v-textarea v-model="form[n.key]" :label="n.label" rows="2" auto-grow variant="outlined" />
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn color="purple" variant="flat" :loading="saving" @click="submit">
            {{ editingId ? 'Save Changes' : 'Add Plan' }}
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
.upr-cu-table {
  background: transparent;
  max-width: 720px;
}
</style>

<script setup lang="ts">
/**
 * M&E Annex D.2, D.3, D.4 and D.6 — fund utilization (GET/POST /upr/fund-utilizations).
 * One list per table: RAF programs and LFPs (D.2), IGF programs (D.3), the single BRF row
 * (D.4) and externally funded projects (D.6). Percentages and section totals come from the API.
 * D.5 (catch-up plans) has its own section.
 */
import type { UprFundUtilization, UprFundUtilizationFigures, UprFundUtilizationList, UprFundUtilizationSection } from '~/composables/useUpr'
import { amountRule, formatAmount, formatPct, toAmount, toText } from '~/composables/useUpr'

const props = defineProps<{ reportId: string; editable: boolean }>()
const emit = defineEmits<{ count: [n: number] }>()

const { items, raw, loading, busyId, load, save, remove, move } = useUprSection<UprFundUtilization>(
  'fund-utilizations',
  () => props.reportId,
  {},
  {
    extract: (r: UprFundUtilizationList) => r.sections.flatMap(s => s.rows),
    groupKey: r => r.section,
  },
)
watch(items, v => emit('count', v.length), { immediate: true })
onMounted(load)

const SECTIONS: {
  value: UprFundUtilizationSection
  code: string
  title: string
  subtitle: string
  icon: string
  nameLabel: string
}[] = [
  { value: 'RAF_PROGRAM', code: 'D.2', title: 'Regular Agency Funds — Programs', subtitle: 'Utilization of RAF per program', icon: 'mdi-bank-outline', nameLabel: 'Program' },
  { value: 'LFP', code: 'D.2', title: 'Regular Agency Funds — Locally Funded Projects', subtitle: 'Utilization of RAF per locally funded project (LFP)', icon: 'mdi-office-building-outline', nameLabel: 'Locally Funded Project' },
  { value: 'IGF_PROGRAM', code: 'D.3', title: 'Internally Generated Funds — Programs', subtitle: 'Utilization of IGF per program', icon: 'mdi-piggy-bank-outline', nameLabel: 'Program' },
  { value: 'BRF', code: 'D.4', title: 'Business Related Funds', subtitle: 'One row per report: approved budget, obligation and disbursement', icon: 'mdi-store-outline', nameLabel: '' },
  { value: 'EFP', code: 'D.6', title: 'Externally Funded Projects', subtitle: 'Utilization of funds per externally funded project', icon: 'mdi-earth', nameLabel: 'Project' },
]
const meta = (s: UprFundUtilizationSection) => SECTIONS.find(x => x.value === s)!
const rowsOf = (s: UprFundUtilizationSection) => items.value.filter(r => r.section === s)
const totalOf = (s: UprFundUtilizationSection): UprFundUtilizationFigures | null =>
  (raw.value as UprFundUtilizationList | null)?.sections.find(x => x.section === s)?.total ?? null
const isBrf = (s: UprFundUtilizationSection) => s === 'BRF'
const allotmentLabel = (s: UprFundUtilizationSection) => (isBrf(s) ? 'Approved Budget' : 'Allotment')

// ── Form ────────────────────────────────────────────────────────────
const dialog = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const section = ref<UprFundUtilizationSection>('RAF_PROGRAM')
const formRef = ref()
const form = reactive({ name: '', allotment: '', target: '', obligation: '', disbursement: '' })

function openDialog(s: UprFundUtilizationSection, item?: UprFundUtilization) {
  section.value = s
  editingId.value = item?.id ?? null
  form.name = item?.name ?? ''
  form.allotment = item?.allotment ?? ''
  form.target = item?.target ?? ''
  form.obligation = item?.obligation ?? ''
  form.disbursement = item?.disbursement ?? ''
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

async function submit() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  const body: Record<string, unknown> = {
    allotment: toAmount(form.allotment),
    target: toAmount(form.target),
    obligation: toAmount(form.obligation),
    disbursement: toAmount(form.disbursement),
  }
  // BRF has no name; every other table is a named list.
  if (!isBrf(section.value)) body.name = toText(form.name)
  // section is fixed once created: the update DTO does not accept it.
  const ok = await save(body, editingId.value, { section: section.value })
  saving.value = false
  if (ok) dialog.value = false
}

const truncate = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n)}…` : s)
</script>

<template>
  <div>
    <UprSectionCard
      v-for="s in SECTIONS"
      :key="s.value"
      :title="`${s.code} ${s.title}`"
      :subtitle="s.subtitle"
      :icon="s.icon"
      color="green-darken-1"
      :items="rowsOf(s.value)"
      :loading="loading"
      :editable="editable"
      :busy-id="busyId"
      :hide-add="isBrf(s.value) && rowsOf(s.value).length > 0"
      :numbered="!isBrf(s.value)"
      :add-label="isBrf(s.value) ? 'Add BRF Figures' : `Add ${s.nameLabel}`"
      empty-text="Nothing recorded"
      :delete-label="(r) => (r.name ? truncate(r.name) : `the ${s.code} row`)"
      @add="openDialog(s.value)"
      @edit="(r) => openDialog(r.section, r)"
      @delete="remove"
      @move="move"
    >
      <template #item="{ item }">
        <div v-if="item.name" class="text-subtitle-2 font-weight-bold mb-1">{{ item.name }}</div>
        <div class="upr-fu-grid text-body-2">
          <div><span class="text-grey">{{ allotmentLabel(item.section) }}</span><br>₱ {{ formatAmount(item.allotment) }}</div>
          <div><span class="text-grey">Target</span><br>₱ {{ formatAmount(item.target) }}</div>
          <div><span class="text-grey">Obligation</span><br>₱ {{ formatAmount(item.obligation) }}</div>
          <div><span class="text-grey">% per Target</span><br>{{ formatPct(item.utilization_per_target) }}</div>
          <div><span class="text-grey">% per Approved Budget</span><br>{{ formatPct(item.utilization_per_approved_budget) }}</div>
          <div><span class="text-grey">Disbursement</span><br>₱ {{ formatAmount(item.disbursement) }}</div>
          <div><span class="text-grey">Disbursement Rate</span><br>{{ formatPct(item.disbursement_rate) }}</div>
        </div>
      </template>

      <template v-if="!isBrf(s.value) && totalOf(s.value)" #footer>
        <div class="pa-4 upr-fu-total">
          <div class="text-caption font-weight-bold mb-1">Total</div>
          <div class="upr-fu-grid text-body-2 font-weight-medium">
            <div><span class="text-grey">Allotment</span><br>₱ {{ formatAmount(totalOf(s.value)!.allotment) }}</div>
            <div><span class="text-grey">Target</span><br>₱ {{ formatAmount(totalOf(s.value)!.target) }}</div>
            <div><span class="text-grey">Obligation</span><br>₱ {{ formatAmount(totalOf(s.value)!.obligation) }}</div>
            <div><span class="text-grey">% per Target</span><br>{{ formatPct(totalOf(s.value)!.utilization_per_target) }}</div>
            <div><span class="text-grey">% per Approved Budget</span><br>{{ formatPct(totalOf(s.value)!.utilization_per_approved_budget) }}</div>
            <div><span class="text-grey">Disbursement</span><br>₱ {{ formatAmount(totalOf(s.value)!.disbursement) }}</div>
            <div><span class="text-grey">Disbursement Rate</span><br>{{ formatPct(totalOf(s.value)!.disbursement_rate) }}</div>
          </div>
        </div>
      </template>
    </UprSectionCard>

    <v-dialog v-model="dialog" max-width="620" persistent scrollable>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="green-darken-1">{{ meta(section).icon }}</v-icon>
          {{ editingId ? 'Edit' : 'Add' }} — {{ meta(section).code }} {{ meta(section).title }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="formRef" @submit.prevent="submit">
            <v-row dense>
              <v-col v-if="!isBrf(section)" cols="12">
                <v-text-field
                  v-model="form.name"
                  :label="`${meta(section).nameLabel} *`"
                  variant="outlined"
                  :rules="[(v: string) => !!v?.trim() || 'This field is required']"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.allotment" :label="allotmentLabel(section)" prefix="₱" variant="outlined" :rules="[amountRule]" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.target" label="Target" prefix="₱" variant="outlined" :rules="[amountRule]" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.obligation" label="Obligation" prefix="₱" variant="outlined" :rules="[amountRule]" />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field v-model="form.disbursement" label="Disbursement" prefix="₱" variant="outlined" :rules="[amountRule]" />
              </v-col>
              <v-col cols="12">
                <p class="text-caption text-grey mb-0">
                  Utilization and disbursement rates are computed from these amounts when saved.
                </p>
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn color="green-darken-1" variant="flat" :loading="saving" @click="submit">
            {{ editingId ? 'Save Changes' : 'Add' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.upr-fu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 4px 16px;
}
.upr-fu-total {
  background: rgba(0, 0, 0, 0.03);
}
</style>

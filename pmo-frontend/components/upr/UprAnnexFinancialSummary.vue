<script setup lang="ts">
/**
 * M&E Annex D.1 — Summary of Obligations and Disbursements (GET/PUT /upr/financial-summaries).
 * A fixed grid: RAF, IGF, BRF × PS, MOOE, CO, each with allocation, obligation and
 * disbursement. The preparer edits the amounts in place and saves the changed cells at once;
 * the rates and grand totals are computed by the API.
 */
import type { UprExpenseClass, UprFinancialSummary, UprFinancialSummaryCell, UprFund } from '~/composables/useUpr'
import { EXPENSE_CLASS_LABEL, FUND_LABEL, amountRule, formatAmount, formatPct, toAmount } from '~/composables/useUpr'

const props = defineProps<{ reportId: string; editable: boolean }>()
const emit = defineEmits<{ count: [n: number] }>()

const upr = useUpr()
const toast = useToast()

type Field = 'allocation' | 'obligation' | 'disbursement'
const FIELDS: Field[] = ['allocation', 'obligation', 'disbursement']
const FUNDS: UprFund[] = ['RAF', 'IGF', 'BRF']
const CLASSES: UprExpenseClass[] = ['PS', 'MOOE', 'CO']

const summary = ref<UprFinancialSummary | null>(null)
const loading = ref(false)
const saving = ref(false)
/** Editable copy: draft[fund][class][field] as typed. */
const draft = reactive<Record<string, Record<string, Record<Field, string>>>>({})

const cellKey = (fund: UprFund, cls: UprExpenseClass) => `${fund}|${cls}`
function saved(fund: UprFund, cls: UprExpenseClass, field: Field): string {
  const row = summary.value?.funds.find(f => f.fund === fund)?.rows.find(r => r.expense_class === cls)
  return row?.[field] ?? ''
}

function resetDraft() {
  for (const fund of FUNDS) {
    draft[fund] = {}
    for (const cls of CLASSES) {
      draft[fund][cls] = {
        allocation: saved(fund, cls, 'allocation'),
        obligation: saved(fund, cls, 'obligation'),
        disbursement: saved(fund, cls, 'disbursement'),
      }
    }
  }
}

/** Cells whose amounts differ from what is saved (compared as API values). */
const changedCells = computed<UprFinancialSummaryCell[]>(() => {
  const cells: UprFinancialSummaryCell[] = []
  for (const fund of FUNDS) {
    for (const cls of CLASSES) {
      const d = draft[fund]?.[cls]
      if (!d) continue
      // Compared as formatted amounts so "1500" and the saved "1500.00" count as equal.
      const same = (a: string, b: string) => formatAmount(toAmount(a)) === formatAmount(toAmount(b))
      const changed = FIELDS.some(f => !same(d[f], saved(fund, cls, f)))
      if (changed) {
        cells.push({
          fund,
          expense_class: cls,
          allocation: toAmount(d.allocation),
          obligation: toAmount(d.obligation),
          disbursement: toAmount(d.disbursement),
        })
      }
    }
  }
  return cells
})
const dirty = computed(() => changedCells.value.length > 0)
const allValid = computed(() =>
  FUNDS.every(fund => CLASSES.every(cls => FIELDS.every(f => amountRule(draft[fund]?.[cls]?.[f] ?? '') === true))),
)

const filledCells = computed(() =>
  (summary.value?.funds ?? []).reduce(
    (n, f) => n + f.rows.filter(r => r.allocation || r.obligation || r.disbursement).length,
    0,
  ),
)
watch(filledCells, n => emit('count', n), { immediate: true })

async function load() {
  loading.value = true
  try {
    summary.value = await upr.getFinancialSummary(props.reportId)
    resetDraft()
  } catch (err: any) {
    toast.error(err?.message || 'Failed to load the financial summary')
  } finally {
    loading.value = false
  }
}

async function saveCells() {
  if (!dirty.value || !allValid.value) return
  saving.value = true
  try {
    summary.value = await upr.saveFinancialSummary(props.reportId, changedCells.value)
    resetDraft()
    toast.success('Financial summary saved')
  } catch (err: any) {
    toast.error(err?.message || 'Failed to save the financial summary')
  } finally {
    saving.value = false
  }
}

const fundData = (fund: UprFund) => summary.value?.funds.find(f => f.fund === fund)
const rowData = (fund: UprFund, cls: UprExpenseClass) => fundData(fund)?.rows.find(r => r.expense_class === cls)

onMounted(load)
</script>

<template>
  <v-card class="mb-4">
    <v-card-title class="d-flex align-center flex-wrap ga-2 pa-4">
      <v-avatar color="green-darken-1" variant="tonal" size="36" class="mr-1">
        <v-icon icon="mdi-cash-multiple" size="20" />
      </v-avatar>
      <div class="flex-grow-1" style="min-width: 0">
        <div class="text-subtitle-1 font-weight-bold">D.1 Summary of Obligations and Disbursements</div>
        <div class="text-caption text-grey-darken-1 text-wrap">
          Allocation, obligation and disbursement per fund and expense class. Rates and grand totals are computed.
        </div>
      </div>
      <template v-if="editable">
        <v-btn v-if="dirty" variant="text" size="small" :disabled="saving" @click="resetDraft">Discard</v-btn>
        <v-btn
          color="green-darken-1"
          variant="flat"
          size="small"
          prepend-icon="mdi-content-save"
          :disabled="!dirty || !allValid"
          :loading="saving"
          @click="saveCells"
        >
          Save
        </v-btn>
      </template>
    </v-card-title>
    <v-divider />

    <v-card-text v-if="loading" class="pa-4">
      <v-skeleton-loader type="table-row@6" />
    </v-card-text>

    <v-table v-else density="compact" class="upr-fs-table">
      <thead>
        <tr>
          <th class="text-left">Fund / Expense Class</th>
          <th class="text-right">Allocation</th>
          <th class="text-right">Obligation</th>
          <th class="text-right">Budget Utilization Rate</th>
          <th class="text-right">Disbursement</th>
          <th class="text-right">Disbursement Rate</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="fund in FUNDS" :key="fund">
          <tr class="upr-fs-fund">
            <td colspan="6" class="font-weight-bold">{{ FUND_LABEL[fund] }}</td>
          </tr>
          <tr v-for="cls in CLASSES" :key="cellKey(fund, cls)">
            <td class="pl-6">{{ EXPENSE_CLASS_LABEL[cls] }}</td>
            <td v-for="field in (['allocation', 'obligation'] as Field[])" :key="field" class="text-right">
              <v-text-field
                v-if="editable && draft[fund]?.[cls]"
                v-model="draft[fund][cls][field]"
                density="compact"
                variant="outlined"
                hide-details="auto"
                prefix="₱"
                class="upr-fs-input"
                :rules="[amountRule]"
              />
              <span v-else>{{ formatAmount(rowData(fund, cls)?.[field]) }}</span>
            </td>
            <td class="text-right text-grey-darken-1">{{ formatPct(rowData(fund, cls)?.budget_utilization_rate) }}</td>
            <td class="text-right">
              <v-text-field
                v-if="editable && draft[fund]?.[cls]"
                v-model="draft[fund][cls].disbursement"
                density="compact"
                variant="outlined"
                hide-details="auto"
                prefix="₱"
                class="upr-fs-input"
                :rules="[amountRule]"
              />
              <span v-else>{{ formatAmount(rowData(fund, cls)?.disbursement) }}</span>
            </td>
            <td class="text-right text-grey-darken-1">{{ formatPct(rowData(fund, cls)?.disbursement_rate) }}</td>
          </tr>
          <tr class="upr-fs-total">
            <td class="pl-6 font-weight-bold">Grand Total</td>
            <td class="text-right font-weight-bold">{{ formatAmount(fundData(fund)?.grand_total.allocation) }}</td>
            <td class="text-right font-weight-bold">{{ formatAmount(fundData(fund)?.grand_total.obligation) }}</td>
            <td class="text-right font-weight-bold">{{ formatPct(fundData(fund)?.grand_total.budget_utilization_rate) }}</td>
            <td class="text-right font-weight-bold">{{ formatAmount(fundData(fund)?.grand_total.disbursement) }}</td>
            <td class="text-right font-weight-bold">{{ formatPct(fundData(fund)?.grand_total.disbursement_rate) }}</td>
          </tr>
        </template>
      </tbody>
    </v-table>

    <v-card-text v-if="editable && dirty" class="pt-2 pb-3 text-caption text-warning">
      <v-icon size="14" color="warning">mdi-alert-circle-outline</v-icon>
      Unsaved changes. Rates and totals update after you save.
    </v-card-text>
  </v-card>
</template>

<style scoped>
.upr-fs-table {
  overflow-x: auto;
}
.upr-fs-fund td {
  background: rgba(0, 0, 0, 0.04);
}
.upr-fs-total td {
  border-top: 2px solid rgba(0, 0, 0, 0.12);
}
.upr-fs-input {
  min-width: 170px;
  padding: 4px 0;
}
.upr-fs-input :deep(input) {
  text-align: right;
}
</style>

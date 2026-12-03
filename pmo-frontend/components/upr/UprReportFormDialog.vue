<script setup lang="ts">
/**
 * UPR report header form — used for both "New Report" (list page) and
 * "Edit Report Details" (detail page). Emits `saved` with the API response.
 */
import type { UprReport, UprReportInput } from '~/composables/useUpr'
import { QUARTER_OPTIONS } from '~/composables/useUpr'
import { useFiscalYearStore } from '~/stores/fiscalYear'

const props = defineProps<{
  report?: UprReport | null
  fiscalYearOptions: number[]
  defaultFiscalYear?: number | null
}>()
const emit = defineEmits<{ saved: [report: UprReport] }>()
const open = defineModel<boolean>({ default: false })

const upr = useUpr()
const toast = useToast()

const formRef = ref()
const saving = ref(false)
const form = reactive<UprReportInput>({
  office_name: '',
  fiscal_year: new Date().getFullYear(),
  quarter: Math.floor(new Date().getMonth() / 3) + 1,
  unit_office_profile: '',
  quality_objective: '',
})

const isEdit = computed(() => !!props.report)

const rules = {
  required: (v: unknown) => (v !== null && v !== undefined && String(v).trim() !== '') || 'This field is required',
  max150: (v: string) => !v || v.length <= 150 || 'Maximum 150 characters',
}

// ── Inline fiscal year creation ─────────────────────────────────────
// POST /university-operations/config/fiscal-years is Admin/SuperAdmin only, so the same rule
// as the University Operations page decides who sees "Add fiscal year".
const fiscalYearStore = useFiscalYearStore()
const { isAdmin, isSuperAdmin, canAdd } = usePermissions()
const canCreateFiscalYear = computed(() => isSuperAdmin.value || (isAdmin.value && canAdd('operations')))

const fyMenu = ref(false)
const addingFy = ref(false)
const creatingFy = ref(false)
const newFy = ref<number | null>(null)
const newFyRef = ref()

const fyRules = [
  (v: number | null) => (v !== null && Number.isInteger(Number(v))) || 'Enter a year',
  (v: number | null) => (Number(v) >= 2020 && Number(v) <= 2099) || 'Must be between 2020 and 2099',
  (v: number | null) => !props.fiscalYearOptions.includes(Number(v)) || 'This fiscal year already exists',
]

function startAddFy() {
  fyMenu.value = false
  // Suggest the year after the latest one, or the current year when none exist.
  const latest = props.fiscalYearOptions.length ? Math.max(...props.fiscalYearOptions) : new Date().getFullYear() - 1
  newFy.value = latest + 1
  addingFy.value = true
  nextTick(() => newFyRef.value?.focus())
}

async function createFy() {
  // VTextField.validate() resolves to the list of error messages.
  const errors: string[] = await newFyRef.value.validate()
  if (errors.length || newFy.value === null) return
  const year = Number(newFy.value)
  creatingFy.value = true
  try {
    // Refreshes the shared options (the parent passes them in from this store) and selects it.
    await fiscalYearStore.createFiscalYear(year)
    form.fiscal_year = year
    addingFy.value = false
    toast.success(`Fiscal year ${year} created`)
  } catch (err: any) {
    toast.error(err?.statusCode === 409 ? `Fiscal year ${year} already exists` : err?.message || 'Failed to create fiscal year')
  } finally {
    creatingFy.value = false
  }
}

watch(open, (val) => {
  if (!val) return
  addingFy.value = false
  const r = props.report
  form.office_name = r?.office_name ?? ''
  form.fiscal_year = r?.fiscal_year ?? props.defaultFiscalYear ?? new Date().getFullYear()
  form.quarter = r?.quarter ?? Math.floor(new Date().getMonth() / 3) + 1
  form.unit_office_profile = r?.unit_office_profile ?? ''
  form.quality_objective = r?.quality_objective ?? ''
  nextTick(() => formRef.value?.resetValidation())
})

async function submit() {
  // The new-year field sits inside the form; settle it first so its rules don't block saving.
  if (addingFy.value) {
    toast.info('Create or cancel the new fiscal year first')
    return
  }
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  try {
    const payload = { ...form, fiscal_year: Number(form.fiscal_year), quarter: Number(form.quarter) }
    const saved = isEdit.value
      ? await upr.updateReport(props.report!.id, payload)
      : await upr.createReport(payload)
    toast.success(isEdit.value ? 'Report details updated' : 'UPR report created')
    emit('saved', saved)
    open.value = false
  } catch (err: any) {
    toast.error(
      err?.statusCode === 409
        ? err.message || 'A report for this office, fiscal year and quarter already exists'
        : err?.message || 'Failed to save report',
    )
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <v-dialog v-model="open" max-width="640" persistent scrollable>
    <v-card>
      <v-card-title class="d-flex align-center ga-2">
        <v-icon color="primary">{{ isEdit ? 'mdi-pencil' : 'mdi-file-document-plus-outline' }}</v-icon>
        {{ isEdit ? 'Edit Report Details' : 'New Unified Performance Report' }}
      </v-card-title>
      <v-divider />
      <v-card-text class="pa-4">
        <v-alert v-if="!isEdit" type="info" variant="tonal" density="compact" class="mb-4">
          One report per office per fiscal year and quarter. Sections are filled in after the
          report is created.
        </v-alert>
        <v-form ref="formRef" @submit.prevent="submit">
          <v-row>
            <v-col cols="12">
              <v-text-field
                v-model="form.office_name"
                label="Office / Unit Name *"
                placeholder="e.g., ICT Office"
                prepend-inner-icon="mdi-office-building-outline"
                :rules="[rules.required, rules.max150]"
                counter="150"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <v-select
                v-model="form.fiscal_year"
                v-model:menu="fyMenu"
                label="Fiscal Year *"
                :items="fiscalYearOptions"
                prepend-inner-icon="mdi-calendar"
                variant="outlined"
                density="comfortable"
                :disabled="addingFy"
                :rules="[rules.required]"
                :hint="canCreateFiscalYear ? '' : 'Year not listed? Ask an Admin to add it.'"
                :persistent-hint="!canCreateFiscalYear"
              >
                <template v-if="canCreateFiscalYear" #append-item>
                  <v-divider class="my-1" />
                  <v-list-item
                    prepend-icon="mdi-calendar-plus"
                    title="Add fiscal year…"
                    base-color="success"
                    @click="startAddFy"
                  />
                </template>
              </v-select>
            </v-col>
            <v-col cols="12" sm="6">
              <v-select
                v-model="form.quarter"
                label="Quarter *"
                :items="QUARTER_OPTIONS"
                prepend-inner-icon="mdi-calendar-range"
                variant="outlined"
                density="comfortable"
                :rules="[rules.required]"
              />
            </v-col>
            <!-- Inline "Add fiscal year" (Admin/SuperAdmin) -->
            <v-expand-transition>
              <v-col v-if="addingFy" cols="12" class="pt-0">
                <v-sheet rounded="lg" color="green-lighten-5" class="pa-3">
                  <div class="text-caption font-weight-medium text-success mb-2">
                    <v-icon size="small" start>mdi-calendar-plus</v-icon>
                    New fiscal year — available to every University Operations module
                  </div>
                  <div class="d-flex align-start ga-2">
                    <v-text-field
                      ref="newFyRef"
                      v-model.number="newFy"
                      type="number"
                      label="Fiscal Year"
                      min="2020"
                      max="2099"
                      density="compact"
                      variant="outlined"
                      bg-color="white"
                      :rules="fyRules"
                      style="max-width: 200px"
                      @keydown.enter.prevent="createFy"
                    />
                    <v-btn color="success" variant="flat" :loading="creatingFy" class="mt-1" @click="createFy">
                      Create
                    </v-btn>
                    <v-btn variant="text" :disabled="creatingFy" class="mt-1" @click="addingFy = false">
                      Cancel
                    </v-btn>
                  </div>
                </v-sheet>
              </v-col>
            </v-expand-transition>
            <v-col cols="12">
              <v-textarea
                v-model="form.unit_office_profile"
                label="Unit / Office Profile *"
                placeholder="Describe the office's mandate, functions and personnel complement..."
                rows="3"
                auto-grow
                variant="outlined"
                density="comfortable"
                :rules="[rules.required]"
              />
            </v-col>
            <v-col cols="12">
              <v-textarea
                v-model="form.quality_objective"
                label="Quality Objective *"
                placeholder="e.g., Achieve 95% client satisfaction rating on ICT support services"
                rows="3"
                auto-grow
                variant="outlined"
                density="comfortable"
                :rules="[rules.required]"
              />
            </v-col>
          </v-row>
        </v-form>
      </v-card-text>
      <v-divider />
      <v-card-actions class="pa-4">
        <v-spacer />
        <v-btn variant="text" :disabled="saving" @click="open = false">Cancel</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" @click="submit">
          {{ isEdit ? 'Save Changes' : 'Create Report' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

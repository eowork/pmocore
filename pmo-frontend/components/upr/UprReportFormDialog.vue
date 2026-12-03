<script setup lang="ts">
/**
 * UPR report header form — used for both "New Report" (list page) and
 * "Edit Report Details" (detail page). Emits `saved` with the API response.
 */
import type { UprReport, UprReportInput } from '~/composables/useUpr'
import { QUARTER_OPTIONS } from '~/composables/useUpr'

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

watch(open, (val) => {
  if (!val) return
  const r = props.report
  form.office_name = r?.office_name ?? ''
  form.fiscal_year = r?.fiscal_year ?? props.defaultFiscalYear ?? new Date().getFullYear()
  form.quarter = r?.quarter ?? Math.floor(new Date().getMonth() / 3) + 1
  form.unit_office_profile = r?.unit_office_profile ?? ''
  form.quality_objective = r?.quality_objective ?? ''
  nextTick(() => formRef.value?.resetValidation())
})

async function submit() {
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
                label="Fiscal Year *"
                :items="fiscalYearOptions"
                prepend-inner-icon="mdi-calendar"
                variant="outlined"
                density="comfortable"
                :rules="[rules.required]"
              />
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

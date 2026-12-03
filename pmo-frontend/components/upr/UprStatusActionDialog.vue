<script setup lang="ts">
/**
 * Confirm dialog for a UPR workflow action (submit / approve / return).
 * Remarks are optional except for return, where the preparer needs to know what to fix
 * (the API rejects an empty remark with 400).
 */
import type { UprReport, UprStatusAction } from '~/composables/useUpr'

const props = defineProps<{
  report: UprReport | null
  action: UprStatusAction | null
  /** Report parts with at least one entry, shown as a warning before submitting. */
  filledParts?: number
}>()
const emit = defineEmits<{
  done: [report: UprReport]
  /** 409: the status changed since the page loaded (e.g. another reviewer acted first). */
  conflict: []
}>()
const open = defineModel<boolean>({ default: false })

const upr = useUpr()
const toast = useToast()

const remarks = ref('')
const saving = ref(false)
const formRef = ref()

const META: Record<UprStatusAction, {
  title: string
  icon: string
  color: string
  confirm: string
  body: string
  remarksLabel: string
  placeholder: string
  success: string
}> = {
  'submit': {
    title: 'Submit for Review',
    icon: 'mdi-send',
    color: 'primary',
    confirm: 'Submit Report',
    body: 'Once submitted, the report is locked for editing until a reviewer returns it.',
    remarksLabel: 'Note to Reviewer (optional)',
    placeholder: 'e.g., Q2 report with updated initiative list',
    success: 'Report submitted for review',
  },
  'start-review': {
    title: 'Start Review',
    icon: 'mdi-clipboard-search-outline',
    color: 'orange',
    confirm: 'Start Review',
    body: 'Marks the report as under review by you.',
    remarksLabel: 'Remarks (optional)',
    placeholder: '',
    success: 'Review started',
  },
  'approve': {
    title: 'Approve Report',
    icon: 'mdi-check-decagram',
    color: 'success',
    confirm: 'Approve',
    body: 'Approval is final. The report can no longer be changed or returned.',
    remarksLabel: 'Remarks (optional)',
    placeholder: 'e.g., Complete and well documented',
    success: 'Report approved',
  },
  'return': {
    title: 'Return for Revision',
    icon: 'mdi-undo-variant',
    color: 'error',
    confirm: 'Return Report',
    body: 'The preparer will be able to edit the report again and resubmit it.',
    remarksLabel: 'What needs to be changed? *',
    placeholder: 'e.g., Initiative #2 lacks a supporting documents link; Future Goals need target dates',
    success: 'Report returned to preparer',
  },
}

const meta = computed(() => (props.action ? META[props.action] : null))
const remarksRequired = computed(() => props.action === 'return')

watch(open, (val) => {
  if (!val) return
  remarks.value = ''
  nextTick(() => formRef.value?.resetValidation())
})

async function confirm() {
  if (!props.report || !props.action) return
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  try {
    const updated = await upr.changeStatus(props.report.id, props.action, {
      remarks: remarks.value.trim() || undefined,
    })
    toast.success(meta.value!.success)
    emit('done', updated)
    open.value = false
  } catch (err: any) {
    if (err?.statusCode === 409) {
      // The action no longer applies; close and let the page show the report as it now is.
      toast.warning('This report was changed by someone else. Showing its latest status.')
      emit('conflict')
      open.value = false
      return
    }
    toast.error(err?.message || 'Failed to update report status')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <v-dialog v-model="open" max-width="500" persistent>
    <v-card v-if="meta">
      <v-card-title class="d-flex align-center ga-2">
        <v-icon :color="meta.color">{{ meta.icon }}</v-icon>
        {{ meta.title }}
      </v-card-title>
      <v-divider />
      <v-card-text class="pa-4">
        <p class="text-body-2 mb-4">
          <strong>{{ report?.office_name }}</strong> · FY {{ report?.fiscal_year }} Q{{ report?.quarter }}
          <br>
          {{ meta.body }}
        </p>
        <v-alert
          v-if="action === 'submit' && filledParts !== undefined && filledParts < 4"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-4"
        >
          Only {{ filledParts }} of 4 report parts have entries. You can still submit, but the
          reviewer may return it.
        </v-alert>
        <v-form ref="formRef" @submit.prevent="confirm">
          <v-textarea
            v-model="remarks"
            :label="meta.remarksLabel"
            :placeholder="meta.placeholder"
            rows="3"
            auto-grow
            counter="2000"
            variant="outlined"
            density="comfortable"
            :rules="[
              (v: string) => !remarksRequired || !!v?.trim() || 'Tell the preparer what to fix',
              (v: string) => !v || v.length <= 2000 || 'Maximum 2000 characters',
            ]"
          />
        </v-form>
      </v-card-text>
      <v-card-actions class="pa-4">
        <v-spacer />
        <v-btn variant="text" :disabled="saving" @click="open = false">Cancel</v-btn>
        <v-btn :color="meta.color" variant="flat" :loading="saving" @click="confirm">
          {{ meta.confirm }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

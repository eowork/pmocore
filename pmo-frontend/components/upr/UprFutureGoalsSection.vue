<script setup lang="ts">
/** UPR Part — Future Goals / Plans (initiative, target completion date, expected outcomes). */
import type { UprFutureGoal } from '~/composables/useUpr'

const props = defineProps<{ reportId: string; editable: boolean; initial?: UprFutureGoal[] | null }>()
const emit = defineEmits<{ count: [n: number] }>()

const { items, loading, busyId, init, save, remove, move } =
  useUprSection<UprFutureGoal>('future-goals', () => props.reportId)

watch(items, v => emit('count', v.length), { immediate: true })
onMounted(() => init(props.initial))

const dialog = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const formRef = ref()
const form = reactive<{ initiative: string; target_date_of_completion: string; outcomes: string[] }>({
  initiative: '',
  target_date_of_completion: '',
  outcomes: [],
})

function openDialog(item?: UprFutureGoal) {
  editingId.value = item?.id ?? null
  form.initiative = item?.initiative ?? ''
  form.target_date_of_completion = item?.target_date_of_completion?.slice(0, 10) ?? ''
  form.outcomes = [...(item?.outcomes ?? [])]
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

async function submit() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  const ok = await save(
    {
      initiative: form.initiative.trim(),
      target_date_of_completion: form.target_date_of_completion || null,
      outcomes: form.outcomes.map(o => o.trim()).filter(Boolean),
    },
    editingId.value,
  )
  saving.value = false
  if (ok) dialog.value = false
}

function isOverdue(date: string | null) {
  if (!date) return false
  return new Date(`${date.slice(0, 10)}T23:59:59`) < new Date()
}

function truncate(s: string, n = 60) {
  return s.length > n ? `${s.slice(0, n)}…` : s
}
</script>

<template>
  <div>
    <UprSectionCard
      title="Future Goals & Plans"
      subtitle="Initiatives planned for the coming quarters and their expected outcomes"
      icon="mdi-flag-checkered"
      color="indigo"
      :items="items"
      :loading="loading"
      :editable="editable"
      :busy-id="busyId"
      add-label="Add Goal"
      empty-text="No future goals recorded"
      empty-hint="Add the initiatives the office plans next, with a target date and measurable outcomes."
      :delete-label="(i) => truncate(i.initiative)"
      @add="openDialog()"
      @edit="openDialog"
      @delete="remove"
      @move="move"
    >
      <template #item="{ item }">
        <div class="d-flex flex-wrap align-center ga-2 mb-1">
          <span class="text-subtitle-2 font-weight-bold upr-prewrap">{{ item.initiative }}</span>
          <v-chip
            v-if="item.target_date_of_completion"
            size="x-small"
            variant="tonal"
            :color="isOverdue(item.target_date_of_completion) ? 'warning' : 'indigo'"
            prepend-icon="mdi-calendar-check"
          >
            Target: {{ formatDate(item.target_date_of_completion) }}
          </v-chip>
        </div>
        <ul v-if="item.outcomes.length" class="text-body-2 text-grey-darken-2 pl-5 mb-0">
          <li v-for="(o, i) in item.outcomes" :key="i">{{ o }}</li>
        </ul>
        <p v-else class="text-caption text-grey mb-0">No expected outcomes listed</p>
      </template>
    </UprSectionCard>

    <v-dialog v-model="dialog" max-width="620" persistent scrollable>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="indigo">mdi-flag-checkered</v-icon>
          {{ editingId ? 'Edit Future Goal' : 'Add Future Goal' }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="formRef" @submit.prevent="submit">
            <v-row>
              <v-col cols="12">
                <v-textarea
                  v-model="form.initiative"
                  label="Planned Initiative *"
                  placeholder="e.g., Digitize student records of the Registrar's Office"
                  rows="2"
                  auto-grow
                  variant="outlined"
                  density="comfortable"
                  :rules="[(v: string) => !!v?.trim() || 'This field is required']"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="form.target_date_of_completion"
                  label="Target Date of Completion"
                  type="date"
                />
              </v-col>
              <v-col cols="12">
                <CiBulletListInput
                  v-model="form.outcomes"
                  label="Expected Outcomes"
                  icon="mdi-target"
                  color="indigo"
                  add-label="Add Outcome"
                  :placeholder="(i: number) => `Outcome ${i + 1}`"
                />
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn color="indigo" variant="flat" :loading="saving" @click="submit">
            {{ editingId ? 'Save Changes' : 'Add Goal' }}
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

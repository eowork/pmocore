<script setup lang="ts">
/**
 * Description-only UPR section. Backs Best Practices, Challenges and Opportunities
 * (the last two share one endpoint, split by item_type).
 */
import type { ChallengeOpportunityType, UprSection } from '~/composables/useUpr'

interface TextItem { id: string; description: string; sort_order: number }

const props = withDefaults(defineProps<{
  reportId: string
  editable: boolean
  section: Extract<UprSection, 'best-practices' | 'challenges-opportunities'>
  itemType?: ChallengeOpportunityType
  title: string
  subtitle?: string
  icon: string
  color?: string
  noun: string
  placeholder?: string
  emptyHint?: string
  initial?: TextItem[] | null
}>(), {
  itemType: undefined,
  subtitle: '',
  color: 'primary',
  placeholder: '',
  emptyHint: '',
  initial: null,
})
const emit = defineEmits<{ count: [n: number] }>()

const { items, loading, busyId, init, save, remove, move } = useUprSection<TextItem>(
  props.section,
  () => props.reportId,
  props.itemType ? { item_type: props.itemType } : {},
)

watch(items, v => emit('count', v.length), { immediate: true })
onMounted(() => init(props.initial))

const dialog = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const description = ref('')
const formRef = ref()

function openDialog(item?: TextItem) {
  editingId.value = item?.id ?? null
  description.value = item?.description ?? ''
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

async function submit() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  const ok = await save({ description: description.value.trim() }, editingId.value)
  saving.value = false
  if (ok) dialog.value = false
}

function truncate(s: string, n = 60) {
  return s.length > n ? `${s.slice(0, n)}…` : s
}
</script>

<template>
  <div>
    <UprSectionCard
      :title="title"
      :subtitle="subtitle"
      :icon="icon"
      :color="color"
      :items="items"
      :loading="loading"
      :editable="editable"
      :busy-id="busyId"
      :add-label="`Add ${noun}`"
      :empty-text="`No ${noun.toLowerCase()} entries yet`"
      :empty-hint="emptyHint"
      :delete-label="(i) => truncate(i.description)"
      @add="openDialog()"
      @edit="openDialog"
      @delete="remove"
      @move="move"
    >
      <template #item="{ item }">
        <p class="text-body-2 mb-0 upr-prewrap">{{ item.description }}</p>
      </template>
    </UprSectionCard>

    <v-dialog v-model="dialog" max-width="560" persistent>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon :color="color">{{ icon }}</v-icon>
          {{ editingId ? `Edit ${noun}` : `Add ${noun}` }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="formRef" @submit.prevent="submit">
            <v-textarea
              v-model="description"
              label="Description *"
              :placeholder="placeholder"
              rows="4"
              auto-grow
              autofocus
              variant="outlined"
              density="comfortable"
              :rules="[(v: string) => !!v?.trim() || 'This field is required']"
            />
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn :color="color" variant="flat" :loading="saving" @click="submit">
            {{ editingId ? 'Save Changes' : `Add ${noun}` }}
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

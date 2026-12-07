<script setup lang="ts">
/** UPR Part — Initiatives / Activities Conducted (title, date, description, Drive link). */
import type { UprInitiative } from '~/composables/useUpr'

const props = defineProps<{ reportId: string; editable: boolean; initial?: UprInitiative[] | null }>()
const emit = defineEmits<{ count: [n: number] }>()

const { items, loading, busyId, init, save, remove, move } =
  useUprSection<UprInitiative>('initiatives', () => props.reportId)

watch(items, v => emit('count', v.length), { immediate: true })
onMounted(() => init(props.initial))

const dialog = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const formRef = ref()
const form = reactive({ title: '', date_conducted: '', description: '', drive_link: '' })

const rules = {
  required: (v: string) => !!v?.trim() || 'This field is required',
  max150: (v: string) => !v || v.length <= 150 || 'Maximum 150 characters',
  url: (v: string) => !v || /^https?:\/\/\S+$/i.test(v.trim()) || 'Enter a full link starting with https://',
}

function openDialog(item?: UprInitiative) {
  editingId.value = item?.id ?? null
  form.title = item?.title ?? ''
  form.date_conducted = item?.date_conducted ? item.date_conducted.slice(0, 10) : ''
  form.description = item?.description ?? ''
  form.drive_link = item?.drive_link ?? ''
  dialog.value = true
  nextTick(() => formRef.value?.resetValidation())
}

async function submit() {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  saving.value = true
  const ok = await save(
    {
      title: form.title.trim(),
      description: form.description.trim(),
      date_conducted: form.date_conducted ? new Date(`${form.date_conducted}T00:00:00`).toISOString() : undefined,
      drive_link: form.drive_link.trim() || null,
    },
    editingId.value,
  )
  saving.value = false
  if (ok) dialog.value = false
}
</script>

<template>
  <div>
    <UprSectionCard
      title="Initiatives & Activities Conducted"
      subtitle="Programs, projects and activities the office carried out this quarter"
      icon="mdi-lightbulb-on-outline"
      color="primary"
      :items="items"
      :loading="loading"
      :editable="editable"
      :busy-id="busyId"
      add-label="Add Initiative"
      empty-text="No initiatives recorded"
      empty-hint="List the activities conducted during the quarter, with a link to supporting documents."
      :delete-label="(i) => i.title"
      @add="openDialog()"
      @edit="openDialog"
      @delete="remove"
      @move="move"
    >
      <template #item="{ item }">
        <div class="d-flex flex-wrap align-center ga-2 mb-1">
          <span class="text-subtitle-2 font-weight-bold">{{ item.title }}</span>
          <v-chip v-if="item.date_conducted" size="x-small" variant="tonal" prepend-icon="mdi-calendar">
            {{ formatDate(item.date_conducted) }}
          </v-chip>
        </div>
        <p class="text-body-2 text-grey-darken-2 mb-1 upr-prewrap">{{ item.description }}</p>
        <div class="d-flex flex-wrap ga-2">
          <v-chip
            v-if="item.drive_link"
            :href="item.drive_link"
            target="_blank"
            rel="noopener"
            size="small"
            variant="outlined"
            color="primary"
            prepend-icon="mdi-google-drive"
            append-icon="mdi-open-in-new"
          >
            Supporting Documents
          </v-chip>
          <v-chip v-if="item.attachment" size="small" variant="outlined" prepend-icon="mdi-paperclip">
            {{ item.attachment.original_filename }}
          </v-chip>
        </div>
      </template>
    </UprSectionCard>

    <v-dialog v-model="dialog" max-width="600" persistent>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="primary">mdi-lightbulb-on-outline</v-icon>
          {{ editingId ? 'Edit Initiative' : 'Add Initiative' }}
        </v-card-title>
        <v-divider />
        <v-card-text class="pa-4">
          <v-form ref="formRef" @submit.prevent="submit">
            <v-row>
              <v-col cols="12" sm="8">
                <v-text-field
                  v-model="form.title"
                  label="Title *"
                  placeholder="e.g., Faculty Training on Outcomes-Based Education"
                  :rules="[rules.required, rules.max150]"
                  counter="150"
                />
              </v-col>
              <v-col cols="12" sm="4">
                <v-text-field
                  v-model="form.date_conducted"
                  label="Date Conducted"
                  type="date"
                />
              </v-col>
              <v-col cols="12">
                <v-textarea
                  v-model="form.description"
                  label="Description *"
                  placeholder="What was done, who participated, and the result..."
                  rows="4"
                  auto-grow
                  variant="outlined"
                  density="comfortable"
                  :rules="[rules.required]"
                />
              </v-col>
              <v-col cols="12">
                <v-text-field
                  v-model="form.drive_link"
                  label="Supporting Documents Link"
                  placeholder="https://drive.google.com/..."
                  prepend-inner-icon="mdi-google-drive"
                  hint="Google Drive folder with photos, attendance and other proof"
                  persistent-hint
                  :rules="[rules.url]"
                />
              </v-col>
            </v-row>
          </v-form>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="dialog = false">Cancel</v-btn>
          <v-btn color="primary" variant="flat" :loading="saving" @click="submit">
            {{ editingId ? 'Save Changes' : 'Add Initiative' }}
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

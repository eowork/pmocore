<script setup lang="ts" generic="T extends { id: string }">
/**
 * Shared shell for every UPR report section: titled card, count chip, "Add" button,
 * ordered item list with move-up/move-down, edit and delete (with confirmation),
 * loading skeleton and empty state. Item content comes from the #item slot.
 */
const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  icon: string
  color?: string
  items: T[]
  loading?: boolean
  editable?: boolean
  busyId?: string | null
  addLabel?: string
  emptyText?: string
  emptyHint?: string
  numbered?: boolean
  deleteLabel?: (item: T) => string
  /**
   * Rows that reorder together (e.g. one fiscal year of an annex table). Move buttons stay
   * inside a group, numbering restarts per group, and groupLabel heads each group.
   */
  groupKey?: (item: T) => string
  groupLabel?: (item: T) => string
  /** Hides the Add button (e.g. a section that allows a single row, already added). */
  hideAdd?: boolean
}>(), {
  color: 'primary',
  loading: false,
  editable: false,
  busyId: null,
  addLabel: 'Add Entry',
  emptyText: 'No entries yet',
  emptyHint: '',
  numbered: true,
  deleteLabel: undefined,
  groupKey: undefined,
  groupLabel: undefined,
  hideAdd: false,
})

const sameGroup = (a: T | undefined, b: T | undefined) =>
  !!a && !!b && (!props.groupKey || props.groupKey(a) === props.groupKey(b))

/** Per row: number within its group, whether it starts a group, and where it may move. */
const rows = computed(() => {
  let n = 0
  return props.items.map((item, i) => {
    const startsGroup = i === 0 || !sameGroup(props.items[i - 1], item)
    n = startsGroup ? 1 : n + 1
    return {
      item,
      number: n,
      header: startsGroup && props.groupLabel ? props.groupLabel(item) : '',
      canUp: sameGroup(props.items[i - 1], item),
      canDown: sameGroup(props.items[i + 1], item),
    }
  })
})

const emit = defineEmits<{
  add: []
  edit: [item: T]
  delete: [item: T]
  move: [item: T, delta: -1 | 1]
}>()

const deleteDialog = ref(false)
const pendingDelete = shallowRef<T | null>(null)

const pendingLabel = computed(() =>
  pendingDelete.value && props.deleteLabel ? props.deleteLabel(pendingDelete.value) : 'this entry',
)

function askDelete(item: T) {
  pendingDelete.value = item
  deleteDialog.value = true
}
function confirmDelete() {
  if (pendingDelete.value) emit('delete', pendingDelete.value)
  deleteDialog.value = false
}
</script>

<template>
  <v-card class="mb-4">
    <v-card-title class="d-flex align-center flex-wrap ga-2 pa-4">
      <v-avatar :color="color" variant="tonal" size="36" class="mr-1">
        <v-icon :icon="icon" size="20" />
      </v-avatar>
      <div class="flex-grow-1" style="min-width: 0">
        <div class="text-subtitle-1 font-weight-bold">{{ title }}</div>
        <div v-if="subtitle" class="text-caption text-grey-darken-1 text-wrap">{{ subtitle }}</div>
      </div>
      <v-chip size="small" variant="tonal" :color="color">
        {{ items.length }} {{ items.length === 1 ? 'entry' : 'entries' }}
      </v-chip>
      <v-btn
        v-if="editable && !hideAdd"
        :color="color"
        variant="tonal"
        size="small"
        prepend-icon="mdi-plus"
        @click="emit('add')"
      >
        {{ addLabel }}
      </v-btn>
    </v-card-title>

    <v-divider />

    <!-- Loading -->
    <v-card-text v-if="loading" class="pa-4">
      <v-skeleton-loader type="list-item-two-line@3" />
    </v-card-text>

    <!-- Empty -->
    <v-card-text v-else-if="!items.length" class="text-center pa-6">
      <v-icon :icon="icon" size="48" color="grey-lighten-1" class="mb-2" />
      <p class="text-subtitle-1 text-grey-darken-1 mb-1">{{ emptyText }}</p>
      <p v-if="emptyHint" class="text-body-2 text-grey mb-3">{{ emptyHint }}</p>
      <v-btn
        v-if="editable && !hideAdd"
        :color="color"
        variant="outlined"
        size="small"
        prepend-icon="mdi-plus"
        @click="emit('add')"
      >
        {{ addLabel }}
      </v-btn>
    </v-card-text>

    <!-- Items -->
    <v-list v-else class="py-0" lines="three">
      <template v-for="({ item, number, header, canUp, canDown }, index) in rows" :key="item.id">
        <v-divider v-if="index > 0" />
        <v-list-subheader v-if="header" class="upr-group-header font-weight-bold">{{ header }}</v-list-subheader>
        <v-list-item class="py-3 px-4 upr-item">
          <template #prepend>
            <v-avatar
              v-if="numbered"
              :color="color"
              variant="tonal"
              size="28"
              class="mr-3 align-self-start text-caption font-weight-bold"
            >
              {{ number }}
            </v-avatar>
          </template>

          <slot name="item" :item="item" :index="index" />

          <template v-if="editable" #append>
            <div class="d-flex align-center ga-1 align-self-start">
              <v-progress-circular v-if="busyId === item.id" indeterminate size="18" width="2" class="mr-2" />
              <v-btn
                icon="mdi-chevron-up"
                variant="text"
                size="small"
                density="comfortable"
                :disabled="!canUp || !!busyId"
                aria-label="Move up"
                @click="emit('move', item, -1)"
              />
              <v-btn
                icon="mdi-chevron-down"
                variant="text"
                size="small"
                density="comfortable"
                :disabled="!canDown || !!busyId"
                aria-label="Move down"
                @click="emit('move', item, 1)"
              />
              <v-menu location="start">
                <template #activator="{ props: menuProps }">
                  <v-btn
                    icon="mdi-dots-vertical"
                    variant="text"
                    size="small"
                    density="comfortable"
                    v-bind="menuProps"
                    :disabled="!!busyId"
                  />
                </template>
                <v-list density="compact" min-width="160">
                  <v-list-item prepend-icon="mdi-pencil" @click="emit('edit', item)">
                    <v-list-item-title>Edit</v-list-item-title>
                  </v-list-item>
                  <v-divider class="my-1" />
                  <v-list-item prepend-icon="mdi-delete" class="text-error" @click="askDelete(item)">
                    <v-list-item-title>Delete</v-list-item-title>
                  </v-list-item>
                </v-list>
              </v-menu>
            </div>
          </template>
        </v-list-item>
      </template>
    </v-list>

    <!-- Totals or notes under the list -->
    <template v-if="$slots.footer && !loading && items.length">
      <v-divider />
      <slot name="footer" />
    </template>

    <!-- Delete confirmation -->
    <v-dialog v-model="deleteDialog" max-width="400" persistent>
      <v-card>
        <v-card-title class="text-h6">Confirm Delete</v-card-title>
        <v-card-text>
          Remove
          <strong>{{ pendingLabel }}</strong>
          from the report? This action cannot be undone.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteDialog = false">Cancel</v-btn>
          <v-btn color="error" variant="flat" @click="confirmDelete">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<style scoped>
.upr-item :deep(.v-list-item__content) {
  overflow: visible;
}
.upr-group-header {
  background: rgba(0, 0, 0, 0.03);
}
.upr-item:hover {
  background-color: rgba(0, 0, 0, 0.02);
}
</style>

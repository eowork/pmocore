<script setup lang="ts">
/** Status history timeline for one UPR report (GET /upr-report/:id/history). Newest first. */
import type { UprStatusHistoryEntry } from '~/composables/useUpr'
import { UPR_STATUS_META } from '~/composables/useUpr'

const props = defineProps<{ entries: UprStatusHistoryEntry[]; loading?: boolean }>()

const ordered = computed(() => [...props.entries].reverse())
const latest = computed(() => ordered.value[0] ?? null)

// Collapsed by default so the timeline doesn't push the page down; the header shows the latest change.
const expanded = ref(false)

function actorName(e: UprStatusHistoryEntry) {
  return [e.changed_by?.first_name, e.changed_by?.last_name].filter(Boolean).join(' ') || 'Unknown user'
}

function verb(e: UprStatusHistoryEntry) {
  if (!e.from_status) return 'created the report'
  switch (e.to_status) {
    case 'SUBMITTED': return e.from_status === 'RETURNED' ? 'resubmitted the report' : 'submitted the report'
    case 'UNDER_REVIEW': return 'started the review'
    case 'APPROVED': return 'approved the report'
    case 'RETURNED': return 'returned the report for revision'
    default: return `changed the status to ${UPR_STATUS_META[e.to_status]?.label ?? e.to_status}`
  }
}
</script>

<template>
  <v-card>
    <v-card-title
      class="d-flex align-center upr-history-toggle"
      role="button"
      tabindex="0"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
      @keydown.enter.prevent="expanded = !expanded"
      @keydown.space.prevent="expanded = !expanded"
    >
      <v-icon start color="primary">mdi-history</v-icon>
      Status History
      <v-chip v-if="!loading && entries.length" size="x-small" variant="tonal" class="ml-2">
        {{ entries.length }}
      </v-chip>
      <!-- Collapsed: show the latest change so the card still says something useful -->
      <span
        v-if="!expanded && latest"
        class="text-body-2 text-grey-darken-1 ml-3 text-truncate d-none d-sm-inline"
      >
        {{ actorName(latest) }} {{ verb(latest) }} · {{ formatDateTime(latest.created_at) }}
      </span>
      <v-spacer />
      <v-icon :icon="expanded ? 'mdi-chevron-up' : 'mdi-chevron-down'" />
    </v-card-title>
    <v-expand-transition>
    <div v-show="expanded">
    <v-divider />
    <v-card-text v-if="loading" class="pa-4">
      <v-skeleton-loader type="list-item-avatar-two-line@3" />
    </v-card-text>
    <v-card-text v-else-if="!entries.length" class="text-center text-grey py-6">
      <v-icon size="40" color="grey-lighten-1">mdi-history</v-icon>
      <div class="mt-2 text-body-2">No status changes recorded</div>
    </v-card-text>
    <v-card-text v-else class="pa-4">
      <v-timeline side="end" density="compact" align="start" truncate-line="both">
        <v-timeline-item
          v-for="e in ordered"
          :key="e.id"
          :dot-color="UPR_STATUS_META[e.to_status]?.color"
          :icon="UPR_STATUS_META[e.to_status]?.icon"
          size="small"
          fill-dot
        >
          <div class="mb-1">
            <span class="text-body-2 font-weight-bold">{{ actorName(e) }}</span>
            <span class="text-body-2"> - {{ verb(e) }}</span>
          </div>
          <div class="text-caption text-grey mb-1">{{ formatDateTime(e.created_at) }}</div>
          <v-sheet
            v-if="e.remarks"
            rounded="lg"
            :color="e.to_status === 'RETURNED' ? 'red-lighten-5' : 'grey-lighten-4'"
            class="pa-2 text-body-2 upr-prewrap"
          >
            {{ e.remarks }}
          </v-sheet>
        </v-timeline-item>
      </v-timeline>
    </v-card-text>
    </div>
    </v-expand-transition>
  </v-card>
</template>

<style scoped>
.upr-prewrap {
  white-space: pre-line;
}
.upr-history-toggle {
  cursor: pointer;
  user-select: none;
}
</style>

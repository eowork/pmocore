<script setup lang="ts">
/**
 * Preview of a UPR report's generated PDF before downloading: the narrative report
 * (GET /upr-report/:id/pdf) or the M&E annexes (GET /upr-report/:id/annex-pdf).
 * The PDF is fetched once per opening; Download saves that same copy, so no second request.
 */
import { useDisplay } from 'vuetify'
import type { UprPdfKind, UprReport } from '~/composables/useUpr'
import { QUARTER_OPTIONS } from '~/composables/useUpr'

const props = withDefaults(defineProps<{ report: UprReport | null; kind?: UprPdfKind }>(), { kind: 'report' })
const open = defineModel<boolean>({ default: false })

const upr = useUpr()
const toast = useToast()
const { smAndDown } = useDisplay()

const loading = ref(false)
const error = ref('')
const blob = shallowRef<Blob | null>(null)
const url = ref('')

const quarterLabel = computed(() => QUARTER_OPTIONS.find(q => q.value === props.report?.quarter)?.title ?? '')

function clear() {
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = ''
  blob.value = null
  error.value = ''
}

// Guards against a slow response from an earlier opening landing after a newer one.
let requestId = 0
async function load() {
  const report = props.report
  if (!report) return
  clear()
  const id = ++requestId
  loading.value = true
  try {
    const pdf = await upr.fetchPdf(report, props.kind)
    if (id !== requestId || !open.value) return
    blob.value = pdf
    url.value = URL.createObjectURL(pdf)
  } catch (err: any) {
    if (id === requestId) error.value = err?.message || 'Failed to generate the PDF'
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch(open, (isOpen) => {
  if (isOpen) load()
  else {
    requestId++
    loading.value = false
    clear()
  }
})
onBeforeUnmount(clear)

function download() {
  if (!props.report || !blob.value) return
  upr.savePdf(props.report, blob.value, props.kind)
  toast.success('PDF downloaded')
}

function openInNewTab() {
  if (url.value) window.open(url.value, '_blank', 'noopener')
}
</script>

<template>
  <v-dialog v-model="open" :fullscreen="smAndDown" max-width="1100">
    <v-card>
      <v-card-title class="d-flex align-center ga-2 py-3">
        <v-icon color="error">mdi-file-pdf-box</v-icon>
        <div class="text-truncate">
          <div class="text-subtitle-1 font-weight-bold text-truncate">
            {{ report?.office_name || 'Unified Performance Report' }}
          </div>
          <div v-if="report" class="text-caption text-grey">
            {{ kind === 'annex' ? 'M&E Annexes A–D' : 'Unified Performance Report' }} · FY {{ report.fiscal_year }} · {{ quarterLabel }}
          </div>
        </div>
        <v-spacer />
        <!-- Some mobile browsers can't show a PDF in a frame; a new tab uses their own viewer. -->
        <v-btn
          v-if="smAndDown"
          icon="mdi-open-in-new"
          variant="text"
          aria-label="Open in new tab"
          :disabled="!url"
          @click="openInNewTab"
        />
        <v-btn
          v-else
          variant="text"
          prepend-icon="mdi-open-in-new"
          :disabled="!url"
          @click="openInNewTab"
        >
          Open in New Tab
        </v-btn>
        <v-btn color="primary" prepend-icon="mdi-download" :disabled="!blob" @click="download">
          Download
        </v-btn>
        <v-btn icon="mdi-close" variant="text" aria-label="Close preview" @click="open = false" />
      </v-card-title>
      <v-divider />

      <div class="upr-pdf-body" :class="{ 'upr-pdf-body--fullscreen': smAndDown }">
        <div v-if="loading" class="d-flex flex-column align-center justify-center ga-3 upr-pdf-fill">
          <v-progress-circular indeterminate color="primary" size="48" />
          <span class="text-body-2 text-grey">Generating PDF…</span>
        </div>
        <div v-else-if="error" class="d-flex flex-column align-center justify-center ga-3 pa-6 text-center upr-pdf-fill">
          <v-icon size="56" color="error">mdi-file-alert-outline</v-icon>
          <span class="text-body-1">{{ error }}</span>
          <v-btn variant="tonal" color="primary" prepend-icon="mdi-refresh" @click="load">Try Again</v-btn>
        </div>
        <iframe
          v-else-if="url"
          :src="url"
          title="UPR report PDF preview"
          class="upr-pdf-frame"
        />
      </div>
    </v-card>
  </v-dialog>
</template>

<style scoped>
/* The preview area gets an explicit height (viewport minus the dialog margins and toolbar)
   instead of relying on the card's height, which Vuetify's dialog styles may override. The
   frame is pinned to the area's edges so it fills it. */
.upr-pdf-body {
  position: relative;
  height: calc(100vh - 160px);
  min-height: 420px;
  background: rgb(var(--v-theme-surface-variant), 0.08);
}
.upr-pdf-body--fullscreen {
  height: calc(100dvh - 73px);
  min-height: 0;
}
.upr-pdf-fill {
  position: absolute;
  inset: 0;
}
.upr-pdf-frame {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}
</style>

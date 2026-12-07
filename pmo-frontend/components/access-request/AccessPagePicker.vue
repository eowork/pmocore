<script setup lang="ts">
/**
 * Pick one or more pages across one or more modules. v-model: { moduleCode: pageCode[] }.
 * The module checkbox selects or clears all of its pages.
 */
import type { PageSelection, RequestableModule } from '~/composables/useAccessRequest'

const props = defineProps<{
  modules: RequestableModule[]
  /** Module codes to open on load (e.g. the module the user was turned away from). */
  expand?: string[]
}>()
const selection = defineModel<PageSelection>({ required: true })

const open = ref<string[]>([...(props.expand ?? [])])
watch(() => props.expand, (v) => { if (v?.length) open.value = [...new Set([...open.value, ...v])] })

function selectedIn(code: string): string[] {
  return selection.value[code] ?? []
}
function isPicked(mod: string, page: string): boolean {
  return selectedIn(mod).includes(page)
}
function setPage(mod: string, page: string, on: boolean | null) {
  const current = new Set(selectedIn(mod))
  if (on) current.add(page)
  else current.delete(page)
  selection.value = { ...selection.value, [mod]: [...current] }
}
function allPicked(m: RequestableModule): boolean {
  return m.pages.length > 0 && m.pages.every(p => isPicked(m.code, p.code))
}
function somePicked(m: RequestableModule): boolean {
  return selectedIn(m.code).length > 0 && !allPicked(m)
}
function setModule(m: RequestableModule, on: boolean | null) {
  selection.value = { ...selection.value, [m.code]: on ? m.pages.map(p => p.code) : [] }
}
</script>

<template>
  <v-expansion-panels v-model="open" multiple variant="accordion">
    <v-expansion-panel v-for="m in modules" :key="m.code" :value="m.code">
      <v-expansion-panel-title>
        <div class="d-flex align-center ga-2 flex-grow-1">
          <div class="flex-grow-0" @click.stop>
            <v-checkbox
              :model-value="allPicked(m)"
              :indeterminate="somePicked(m)"
              color="primary"
              density="compact"
              hide-details
              @update:model-value="setModule(m, $event)"
            />
          </div>
          <span class="font-weight-medium">{{ m.name }}</span>
          <v-chip v-if="selectedIn(m.code).length" size="x-small" color="primary" variant="tonal">
            {{ selectedIn(m.code).length }} of {{ m.pages.length }}
          </v-chip>
          <span v-else class="text-caption text-medium-emphasis">
            {{ m.pages.length }} page{{ m.pages.length === 1 ? '' : 's' }}
          </span>
        </div>
      </v-expansion-panel-title>
      <v-expansion-panel-text>
        <v-checkbox
          v-for="p in m.pages"
          :key="p.code"
          :model-value="isPicked(m.code, p.code)"
          color="primary"
          density="compact"
          hide-details
          @update:model-value="setPage(m.code, p.code, $event)"
        >
          <template #label>
            <div>
              <div class="text-body-2">{{ p.name }}</div>
              <div v-if="p.description" class="text-caption text-medium-emphasis">{{ p.description }}</div>
            </div>
          </template>
        </v-checkbox>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>

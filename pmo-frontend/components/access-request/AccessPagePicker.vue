<script setup lang="ts">
/**
 * Pick one or more pages across one or more modules. v-model: { moduleCode: pageCode[] }.
 * Each module shows what it is for; each page what it lets the user do. The module checkbox
 * selects or clears all of its pages.
 */
import type { PageSelection, RequestableModule } from '~/composables/useAccessRequest'

const props = defineProps<{
  modules: RequestableModule[]
  /** Module codes to highlight (e.g. the module the user was turned away from). */
  highlight?: string[]
}>()
const selection = defineModel<PageSelection>({ required: true })

function selectedIn(code: string): string[] {
  return selection.value[code] ?? []
}
function isPicked(mod: string, page: string): boolean {
  return selectedIn(mod).includes(page)
}
function togglePage(mod: string, page: string) {
  const current = new Set(selectedIn(mod))
  if (current.has(page)) current.delete(page)
  else current.add(page)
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
const isHighlighted = (code: string) => props.highlight?.includes(code) ?? false
</script>

<template>
  <div class="d-flex flex-column ga-4">
    <v-card
      v-for="m in modules"
      :key="m.code"
      variant="outlined"
      rounded="lg"
      :color="isHighlighted(m.code) || selectedIn(m.code).length ? 'primary' : undefined"
    >
      <!-- Module: what it is for, plus select-all -->
      <div class="d-flex align-start ga-3 pa-4">
        <v-avatar color="primary" variant="tonal" rounded="lg" size="40">
          <v-icon>{{ m.icon }}</v-icon>
        </v-avatar>
        <div class="flex-grow-1">
          <div class="d-flex align-center flex-wrap ga-2">
            <span class="text-subtitle-1 font-weight-bold text-high-emphasis">{{ m.name }}</span>
            <v-chip v-if="selectedIn(m.code).length" size="x-small" color="primary" variant="flat">
              {{ selectedIn(m.code).length }} of {{ m.pages.length }} selected
            </v-chip>
          </div>
          <p v-if="m.note" class="text-body-2 text-medium-emphasis mb-0 mt-1">{{ m.note }}</p>
        </div>
        <v-checkbox
          v-if="m.pages.length > 1"
          :model-value="allPicked(m)"
          :indeterminate="somePicked(m)"
          label="All pages"
          color="primary"
          density="compact"
          hide-details
          class="flex-grow-0"
          @update:model-value="setModule(m, $event)"
        />
      </div>

      <v-divider />

      <!-- Pages: what each lets the user do -->
      <v-list density="compact" class="py-0 bg-transparent">
        <v-list-item
          v-for="p in m.pages"
          :key="p.code"
          :active="isPicked(m.code, p.code)"
          color="primary"
          class="py-2"
          @click="togglePage(m.code, p.code)"
        >
          <template #prepend>
            <v-checkbox-btn
              :model-value="isPicked(m.code, p.code)"
              color="primary"
              density="compact"
              class="mr-2"
              @click.stop="togglePage(m.code, p.code)"
            />
          </template>
          <v-list-item-title class="text-body-2 font-weight-medium text-high-emphasis">{{ p.name }}</v-list-item-title>
          <div v-if="p.note" class="text-caption text-medium-emphasis mt-1" style="white-space: normal">
            {{ p.note }}
          </div>
        </v-list-item>
      </v-list>
    </v-card>
  </div>
</template>

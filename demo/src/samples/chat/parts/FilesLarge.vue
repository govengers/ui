<script setup lang="ts">
// Files large over the page, one after the other: a photograph, a document with its pages, the first
// rows of a table. Beside it who sent it, whether it is still the valid one, and what can be done.
import { computed } from 'vue'
import Lightbox, { type LightboxItem } from '../../../../../ui/blocks/Lightbox/Lightbox.vue'
import PagePaper from '../../../../../ui/blocks/PageViewer/PagePaper.vue'
import PageViewer from '../../../../../ui/blocks/PageViewer/PageViewer.vue'
import { bytesOf } from '../derive/files'
import { drawnOf, hrefOf, pictureOf, rowsOf } from '../pictures'
import { state } from '../state'
import type { Id } from '../types'
import FileDetails from './FileDetails.vue'
import FileDialogs from './FileDialogs.vue'
import FileRows from './FileRows.vue'
import { useFileWork } from './fileWork'

const props = defineProps<{ files: readonly Id[]; /** What they are together: "Files in #drawings". */ label: string }>()
const shown = defineModel<Id | undefined>()
const work = useFileWork()

const items = computed<LightboxItem[]>(() => [...new Set([...props.files, ...(shown.value === undefined ? [] : [shown.value])])].flatMap((id) => {
  const file = state.files[id]
  if (file === undefined) return []
  const src = pictureOf(id)
  const href = hrefOf(file)
  return [{ id, name: file.name, size: bytesOf(file), ...(href === undefined ? {} : { href }), ...(src === undefined ? {} : { src, alt: file.shows ?? file.name, width: 1200, height: 900 }) }]
}))
const pagesOf = (id: Id) => Array.from({ length: drawnOf(id)?.pages ?? 0 }, () => drawnOf(id)!.paper)
</script>

<template>
  <Lightbox v-model="shown" :items="items" :label="label">
    <template #item="{ item }">
      <PageViewer v-if="drawnOf(item.id)" :title="item.name" :doc="item.id" :pages="pagesOf(item.id)" zoom="whole" main>
        <template #page="{ number }"><component :is="drawnOf(item.id)!.component" v-bind="{ ...drawnOf(item.id)!.props, page: number }" /></template>
      </PageViewer>
      <div v-else-if="rowsOf(item.id)" class="rows"><FileRows :rows="rowsOf(item.id)!" /></div>
    </template>
    <template #thumb="{ item }"><PagePaper v-if="drawnOf(item.id)" thumb :page="drawnOf(item.id)!.paper"><component :is="drawnOf(item.id)!.component" v-bind="drawnOf(item.id)!.props" /></PagePaper></template>
    <template #aside="{ item }"><FileDetails v-if="state.files[item.id]" bare :file="state.files[item.id]!" :work="work" @show="shown = $event" /></template>
  </Lightbox>
  <FileDialogs :work="work" @added="shown = $event" />
</template>

<style scoped>
.rows { width: min(100%, 40rem); margin: auto; }
</style>

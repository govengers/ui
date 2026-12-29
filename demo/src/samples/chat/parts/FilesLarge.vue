<script setup lang="ts">
// Files large over the page, one after the other: a photograph, a document with its pages, the first
// rows of a table. Beside it who sent it, whether it is still the valid one, and what can be done.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Lightbox, { type LightboxItem } from '../../../../../ui/blocks/Lightbox/Lightbox.vue'
import PagePaper from '../../../../../ui/blocks/PageViewer/PagePaper.vue'
import PageViewer from '../../../../../ui/blocks/PageViewer/PageViewer.vue'
import { bytesOf, revisionOf, validOf } from '../derive/files'
import { drawnOf, hrefOf, pictureOf, pixelsOf, rowsOf } from '../pictures'
import { state } from '../state'
import type { FileItem, Id } from '../types'
import FileDetails from './FileDetails.vue'
import FileDialogs from './FileDialogs.vue'
import FileRows from './FileRows.vue'
import { useFileWork } from './fileWork'

const props = defineProps<{ files: readonly Id[]; /** What they are together: "Files in #drawings". */ label: string }>()
const shown = defineModel<Id | undefined>()
const { t } = useI18n()
const work = useFileWork()

const items = computed<LightboxItem[]>(() => [...new Set([...props.files, ...(shown.value === undefined ? [] : [shown.value])])].flatMap((id) => {
  const file = state.files[id]
  if (file === undefined) return []
  const src = pictureOf(id)
  const href = hrefOf(file)
  return [{ id, name: file.name, size: bytesOf(file), ...(href === undefined ? {} : { href }), ...(src === undefined ? {} : { src, alt: file.shows ?? file.name, ...pixelsOf(id) }) }]
}))
/** The version that counts, when this one does not any more. */
const newerOf = (id: Id): FileItem | undefined => { const file = state.files[id]; const valid = file && validOf(state, file); return valid?.id === id ? undefined : valid }
const pagesOf = (id: Id) => Array.from({ length: drawnOf(id)?.pages ?? 0 }, () => drawnOf(id)!.paper)
</script>

<template>
  <Lightbox v-model="shown" :items="items" :label="label">
    <template #item="{ item }">
      <PageViewer v-if="drawnOf(item.id)" :title="item.name" :doc="item.id" :pages="pagesOf(item.id)" zoom="whole" main>
        <template v-if="newerOf(item.id)" #lead>
          <Banner class="old" variant="warning" live="off">{{ t('chat.file.replaced', { revision: revisionOf(newerOf(item.id)!) ?? '' }) }}<template #action><Button size="sm" @click="shown = newerOf(item.id)!.id">{{ t('chat.file.showValid', { revision: revisionOf(newerOf(item.id)!) ?? '' }) }}</Button></template></Banner>
        </template>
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
/* From this width on the details stand beside it and say it. */
@media (min-width: 64rem) { .old { display: none; } }
</style>

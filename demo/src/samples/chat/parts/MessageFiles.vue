<script setup lang="ts">
// The files of a message: photographs side by side, everything else as a row with its type and size.
// What can be shown opens large (FilesLarge.vue).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FileTile from '../../../../../ui/FileTile/FileTile.vue'
import PagePaper from '../../../../../ui/blocks/PageViewer/PagePaper.vue'
import { replacedBy, revisionOf } from '../derive/files'
import { drawings, landscape, pictureOf } from '../pictures'
import { state } from '../state'
import type { FileItem, Id } from '../types'
import { useWords } from '../words'

const props = defineProps<{ files: readonly Id[] }>()
const emit = defineEmits<{ open: [file: Id] }>()
const { t } = useI18n()
const words = useWords()
const items = computed(() => props.files.flatMap((id) => state.files[id] ?? []))
const pictures = computed(() => items.value.filter(({ id }) => pictureOf(id) !== undefined))
const others = computed(() => items.value.filter(({ id }) => pictureOf(id) === undefined))
function facts(file: FileItem): string {
  const newer = replacedBy(state, file.id)
  return [words.size(file), newer && t('chat.search.replaced', { revision: revisionOf(newer) ?? '' })].filter(Boolean).join(', ')
}
</script>

<template>
  <ul v-if="pictures.length > 0" class="pictures">
    <li v-for="file in pictures" :key="file.id"><button type="button" :data-lightbox="file.id" @click="emit('open', file.id)"><img :src="pictureOf(file.id)" :alt="file.shows ?? file.name" width="1200" height="900"></button></li>
  </ul>
  <ul v-if="others.length > 0" class="others">
    <li v-for="file in others" :key="file.id">
      <FileTile v-if="drawings[file.id]" :name="file.name" :detail="facts(file)" :data-lightbox="file.id" @open="emit('open', file.id)"><template #picture><PagePaper thumb :page="landscape"><component :is="drawings[file.id]!.component" v-bind="drawings[file.id]!.props" /></PagePaper></template></FileTile>
      <FileTile v-else :name="file.name" :detail="facts(file)" />
    </li>
  </ul>
</template>

<style scoped>
ul { display: grid; gap: var(--ui-space-2); margin: var(--ui-space-2) 0 0; padding: 0; list-style: none; }
.pictures { grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 15rem)); }
button { display: block; width: 100%; padding: 0; overflow: hidden; border: 0; border-radius: var(--ui-radius-control); background: none; cursor: zoom-in; }
img { display: block; width: 100%; height: auto; }
.others { grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 20rem)); }
</style>

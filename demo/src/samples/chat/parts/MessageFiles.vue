<script setup lang="ts">
// The files of a message: pictures side by side, everything else as a row with its type and size.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FileTile from '../../../../../ui/FileTile/FileTile.vue'
import { replacedBy, revisionOf } from '../derive/files'
import { pictureOf } from '../pictures'
import { state } from '../state'
import type { FileItem, Id } from '../types'
import { useWords } from '../words'

const props = defineProps<{ files: readonly Id[] }>()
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
  <ul v-if="pictures.length > 0" class="pictures"><li v-for="file in pictures" :key="file.id"><img :src="pictureOf(file.id)" :alt="file.shows ?? file.name" width="1200" height="900"></li></ul>
  <ul v-if="others.length > 0" class="others"><li v-for="file in others" :key="file.id"><FileTile :name="file.name" :detail="facts(file)" /></li></ul>
</template>

<style scoped>
ul { display: grid; gap: var(--ui-space-2); margin: var(--ui-space-2) 0 0; padding: 0; list-style: none; }
.pictures { grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 15rem)); }
img { display: block; width: 100%; height: auto; border-radius: var(--ui-radius-control); }
.others { grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 20rem)); }
</style>

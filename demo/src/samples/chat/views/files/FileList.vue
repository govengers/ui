<script setup lang="ts">
// The files where a table has no room, on a phone: picture, name, and from whom and when, a press shows one large. Every version
// has its own row, and one that was replaced says so.
import { useI18n } from 'vue-i18n'
import FileTile from '../../../../../../ui/FileTile/FileTile.vue'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import { replacedBy, revisionOf } from '../../derive/files'
import FilePicture from '../../parts/FilePicture.vue'
import { state } from '../../state'
import type { FileItem, Id } from '../../types'
import { useWords } from '../../words'

defineProps<{ files: readonly FileItem[]; label: string; loading: boolean }>()
const emit = defineEmits<{ large: [file: Id] }>()
const { t } = useI18n()
const words = useWords()
function detail(file: FileItem): string {
  const newer = replacedBy(state, file.id)
  return [words.who(file.from), words.after(file.at), newer && t('chat.search.replaced', { revision: revisionOf(newer) ?? '' })].filter(Boolean).join(', ')
}
</script>

<template>
  <Skeleton v-if="loading" shape="row" lead="square" :count="8" />
  <ul v-else :aria-label="label">
    <li v-for="file in files" :key="file.id">
      <FileTile bare :name="file.name" :detail="detail(file)" :data-lightbox="file.id" @open="emit('large', file.id)"><template #picture><FilePicture :file="file" fills /></template></FileTile>
    </li>
  </ul>
</template>

<style scoped>
ul { margin: 0; padding: 0; list-style: none; }
li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
</style>

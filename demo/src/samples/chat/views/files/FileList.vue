<script setup lang="ts">
// The files where a table has no room, on a phone: picture, name, and from whom and when, a press shows one large. A replaced
// version stands in the details of the one that counts.
import FileTile from '../../../../../../ui/FileTile/FileTile.vue'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import FilePicture from '../../parts/FilePicture.vue'
import type { FileItem, Id } from '../../types'
import { useWords } from '../../words'

defineProps<{ files: readonly FileItem[]; label: string; loading: boolean }>()
const emit = defineEmits<{ large: [file: Id] }>()
const words = useWords()
const detail = (file: FileItem): string => [words.who(file.from), words.after(file.at), words.standing(file)].filter(Boolean).join(', ')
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

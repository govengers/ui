<script setup lang="ts">
// The photographs, large enough to find one by looking.
import FileTile from '../../../../../../ui/FileTile/FileTile.vue'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import FilePicture from '../../parts/FilePicture.vue'
import type { FileItem, Id } from '../../types'
import { useWords } from '../../words'

defineProps<{ files: readonly FileItem[]; label: string; loading: boolean }>()
const emit = defineEmits<{ large: [file: Id] }>()
const words = useWords()
</script>

<template>
  <div v-if="loading" class="tiles" aria-busy="true"><Skeleton v-for="n in 4" :key="n" shape="rect" height="11rem" /></div>
  <ul v-else class="tiles" :aria-label="label">
    <li v-for="file in files" :key="file.id">
      <FileTile shape="tile" :name="file.name" :detail="`${words.short(file.from)}, ${words.after(file.at)}`" :data-lightbox="file.id" @open="emit('large', file.id)"><template #picture><FilePicture :file="file" fills /></template></FileTile>
    </li>
  </ul>
</template>

<style scoped>
.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); gap: var(--ui-space-5) var(--ui-space-4); margin: 0; padding: 0; list-style: none; }
.tiles :deep(.ui-file__picture > .photo) { position: absolute; inset: 0; }
</style>

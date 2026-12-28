<script setup lang="ts">
// The files of a channel, each once: what can be shown opens large, for the others the message that brought
// them.
import FileTile from '../../../../../../ui/FileTile/FileTile.vue'
import type { filesIn } from '../../derive/about'
import { replacedBy, revisionOf } from '../../derive/files'
import { placeOf } from '../../derive/places'
import { drawings, pictureOf } from '../../pictures'
import { addressOf } from '../../places'
import { state } from '../../state'
import type { FileItem, Id, Message } from '../../types'
import { useWords } from '../../words'
import { useI18n } from 'vue-i18n'

defineProps<{ files: ReturnType<typeof filesIn> }>()
const emit = defineEmits<{ open: [file: Id] }>()
const { t } = useI18n()
const words = useWords()

const canShow = (id: Id): boolean => pictureOf(id) !== undefined || drawings[id] !== undefined
function facts(file: FileItem, message: Message): string {
  const newer = replacedBy(state, file.id)
  return newer === undefined ? t('chat.outcome.by', { name: words.who(message.from), time: words.when(message.at) }) : t('chat.file.replaced', { revision: revisionOf(newer) ?? '' })
}
</script>

<template>
  <ul>
    <li v-for="{ file, message } in files" :key="file.id">
      <FileTile v-if="canShow(file.id)" bare :name="file.name" :src="pictureOf(file.id)" :detail="facts(file, message)" :data-lightbox="file.id" @open="emit('open', file.id)" />
      <FileTile v-else bare :name="file.name" :detail="facts(file, message)" :to="addressOf(placeOf(message), message.id)" />
    </li>
  </ul>
</template>

<style scoped>
ul { display: grid; margin: 0; padding: 0; list-style: none; }
</style>

<script setup lang="ts">
// The files of a channel that count now, the newest first: a press shows one large, and what cannot be
// shown is saved.
import { useI18n } from 'vue-i18n'
import FileTile from '../../../../../../ui/FileTile/FileTile.vue'
import type { Posted } from '../../derive/about'
import FilePicture from '../../parts/FilePicture.vue'
import { canShow, hrefOf } from '../../pictures'
import type { Id } from '../../types'
import { useWords } from '../../words'

defineProps<{ files: readonly Posted[] }>()
const emit = defineEmits<{ open: [file: Id] }>()
const { t } = useI18n()
const words = useWords()
const facts = ({ message }: Posted): string => t('chat.outcome.by', { name: words.who(message.from), time: words.after(message.at) })
</script>

<template>
  <ul>
    <li v-for="each in files" :key="each.file.id">
      <FileTile v-if="canShow(each.file.id)" bare :name="each.file.name" :detail="facts(each)" :data-lightbox="each.file.id" @open="emit('open', each.file.id)"><template #picture><FilePicture :file="each.file" fills /></template></FileTile>
      <FileTile v-else bare :name="each.file.name" :detail="facts(each)" :href="hrefOf(each.file)" download />
    </li>
  </ul>
</template>

<style scoped>
ul { display: grid; margin: 0; padding: 0; list-style: none; }
</style>

<script setup lang="ts">
// The dialogs of what useFileWork() begins, once per view.
import type { FileWork } from './fileWork'
import type { Id } from '../types'
import NewVersion from './NewVersion.vue'
import ShareFile from './ShareFile.vue'

defineProps<{ work: FileWork }>()
const emit = defineEmits<{ added: [file: Id] }>()
</script>

<template>
  <ShareFile v-model="work.sharing.value" />
  <NewVersion v-model="work.renewing.value" @added="emit('added', $event)" />
</template>

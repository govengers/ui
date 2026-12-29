<script setup lang="ts">
// The paper of a bill or a slip, drawn from its row. It fills a page of PageViewer or a PagePaper:
// `<PageViewer :pages="[pageOf(document)]"><template #page><DocumentPaper :document="document" /></template></PageViewer>`.
import type { Document } from '../../state/documents'
import FormPaper from './FormPaper.vue'
import { letterheads } from './letterheads'
import LetterPaper from './LetterPaper.vue'
import { writerOf } from './print'
import SlipPaper from './SlipPaper.vue'

defineProps<{ document: Document }>()
</script>

<template>
  <SlipPaper v-if="document.kind === 'receipt'" :receipt="document.row" />
  <component :is="letterheads[writerOf(document.row)]?.layout === 'form' ? FormPaper : LetterPaper" v-else :bill="document.row" />
</template>

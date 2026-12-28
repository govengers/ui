<script setup lang="ts">
// A document in a row: its first page in small, its name, and under it whom it is from. The look of
// the paper is known before the name is read, as on the desk.
import type { ShownDocument } from '../world'
import PageThumb from './PageThumb.vue'
import TitleWords from './TitleWords.vue'

defineProps<{ page: Pick<ShownDocument, 'paper' | 'file' | 'state'> | undefined; title: string; /** Whom it is from, or how many there are. */ note?: string | undefined }>()
</script>

<template>
  <span class="cell">
    <PageThumb v-if="page" :document="page" />
    <span class="words"><span class="title" :title="title"><TitleWords :title="title" /></span><span v-if="note" class="note">{{ note }}</span><slot /></span>
  </span>
</template>

<style scoped>
/* Two lines and a picture in a row that stays nearly as low as one of one line. */
.cell { display: grid; grid-template-columns: 1.875rem minmax(0, 1fr); align-items: center; gap: var(--ui-space-3); min-inline-size: 0; margin-block: calc(-1 * var(--ui-space-1)); }
/* What stands beside it in the two lines of a phone, a date, stands on the line of the name, not at the foot of the page. */
.words { display: grid; align-self: baseline; min-inline-size: 0; }
/* The name is what one looks for: it has two lines before it is cut. */
.title { display: -webkit-box; overflow: hidden; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; font-weight: var(--ui-weight-semibold); }
.note { color: var(--ui-ink-2); font-weight: 400; font-size: var(--ui-text-sm); white-space: normal; }
</style>

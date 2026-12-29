<script setup lang="ts">
// A tile of the mosaic: its sentence, and at its foot what the sentence speaks of. A read that failed
// says so in place of it; the page has the one Retry.
import { useI18n } from 'vue-i18n'
import Card from '../../ui/Card/Card.vue'
import Says, { type Sentence } from './Says.vue'

defineProps<{ sentence: Sentence; /** What it speaks of stands beside the sentence where the tile is flat and wide. */ small?: boolean | undefined; loading?: boolean | undefined; /** Nothing could be read, and nothing is there from before. */ failed?: boolean | undefined }>()
defineSlots<{ default?: () => unknown }>()
const { t } = useI18n()
</script>

<template>
  <Card as="section">
    <div class="tile" :data-small="small || undefined">
      <Says :sentence="sentence" :loading="loading" />
      <p v-if="failed" class="tile__unread">{{ t('ui.emptyFailed') }}</p>
      <div v-else-if="$slots.default" class="tile__about"><slot /></div>
    </div>
  </Card>
</template>

<style scoped>
.tile { display: flex; flex-direction: column; gap: var(--ui-space-4); height: 100%; }
.tile__about { flex: 1 0 auto; display: grid; }
/* "11 more" stands under its rows, however tall the tile beside it is. */
.tile__about:has(> :nth-child(2)) { grid-template-rows: auto 1fr; }
.tile__about:empty { display: none; }
/* One thing takes the height there is; two stand together, or a link to the rest hangs in the middle of a tall tile. */
.tile__about:has(> :nth-child(2)) { align-content: start; }
/* At the foot, or as high as the room is where it can use it: a course does. */
.tile[data-small] > .tile__about { align-items: end; }
/* Flat and wide on a tablet, whose page has one or two columns; in four the tile is as tall as half the lead, and on a phone
   the sentence would stand in as many short lines as it has words. */
@container mosaic (min-width: 26rem) and (max-width: 55.99rem) {
  .tile[data-small]:not(:has(> .tile__unread)) { flex-direction: row; justify-content: space-between; }
  .tile[data-small] > * { flex: 1 1 0; min-width: 0; }
  .tile[data-small] > .tile__about:not(:empty) { display: flex; align-items: center; justify-content: flex-end; margin-block-start: 0; }
}
.tile__unread { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>

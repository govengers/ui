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
  <Card as="section" class="tile-card">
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
.tile[data-small] > .tile__about { flex: none; display: block; margin-block-start: auto; }
.tile-card { container-type: inline-size; }
@container (min-width: 18rem) {
  .tile[data-small] { flex-direction: row; justify-content: space-between; }
  .tile[data-small] > * { flex: 1 1 0; min-width: 0; }
  .tile[data-small] > .tile__about { display: flex; align-items: center; justify-content: flex-end; margin-block-start: 0; }
}
.tile__unread { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>

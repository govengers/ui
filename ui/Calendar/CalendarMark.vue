<script setup lang="ts">
// The dot of a day that is special, in the month and before the words that say what it means.
import type { DayMark } from './calendar'

defineProps<{ tone?: DayMark['tone'] }>()
</script>

<template>
  <span class="ui-calendar__mark" :data-tone="tone" />
</template>

<style scoped>
.ui-calendar__mark { display: inline-block; flex: none; width: 0.3125rem; height: 0.3125rem; background: var(--ui-accent); border-radius: var(--ui-radius-pill); }
.ui-calendar__mark[data-tone="success"] { background: var(--ui-success); }
.ui-calendar__mark[data-tone="warning"] { background: var(--ui-warning); }
.ui-calendar__mark[data-tone="danger"] { background: var(--ui-danger); }
.ui-calendar__mark[data-tone="info"] { background: var(--ui-info); }
@media (forced-colors: active) {
  .ui-calendar__mark, .ui-calendar__mark[data-tone] { background: CanvasText; }
}
</style>

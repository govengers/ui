<script setup lang="ts">
// What is said about a typed text: why it cannot be taken, as Field writes its error, and for those who do not
// see the reading behind the text what it means.
import Icon from '../Icon/Icon.vue'

defineProps<{ id: string; text: string | undefined; heard: string | undefined }>()
</script>

<template>
  <p v-if="text" :id="`${id}-problem`" class="ui-typed-problem" role="alert"><Icon name="circle-exclamation-point" size="sm" class="ui-typed-problem__sign" />{{ text }}</p>
  <span class="ui-visually-hidden" role="status">{{ heard }}</span>
</template>

<style scoped>
/* In the cell of a table, too, where nothing else wraps, the sentence can be read to its end. */
.ui-typed-problem { display: flex; gap: var(--ui-space-1); align-items: flex-start; margin-block-start: var(--ui-space-1); color: var(--ui-danger); font-size: var(--ui-text-xs); white-space: normal; text-wrap: pretty; }
.ui-typed-problem__sign { margin-top: calc((1lh - 1em) / 2); }
</style>

<script setup lang="ts">
// Why what was typed cannot be taken, as Field writes its error.
import Icon from '../Icon/Icon.vue'

defineProps<{ id: string; text: string | undefined }>()
</script>

<template>
  <p v-if="text" :id="`${id}-problem`" class="ui-typed-problem" role="alert"><Icon name="circle-exclamation-point" size="sm" class="ui-typed-problem__sign" />{{ text }}</p>
</template>

<style scoped>
.ui-typed-problem { display: flex; gap: var(--ui-space-1); align-items: flex-start; margin-block-start: var(--ui-space-1); color: var(--ui-danger); font-size: var(--ui-text-xs); }
.ui-typed-problem__sign { margin-top: calc((1lh - 1em) / 2); }
</style>

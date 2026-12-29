<script setup lang="ts">
// The words of a page did not come: what happened, and another try.
import Button from '../../../../ui/Button/Button.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'

defineEmits<{ again: [] }>()
</script>

<template>
  <EmptyState kind="failed" title="This page did not load" description="The connection may be slow or gone."><template #action><Button @click="$emit('again')">Try again</Button></template></EmptyState>
</template>

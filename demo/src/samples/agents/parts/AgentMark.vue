<script setup lang="ts">
// The sign of an agent: the icon of its job, in a square; people are round (Avatar). `framed` where it
// stands alone beside a name, plain where many stand under each other in a list.
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Agent } from '../model'

defineProps<{ agent: Agent; framed?: boolean }>()
</script>

<template>
  <span class="mark" :class="{ framed }"><Icon :name="agent.icon" :label="framed ? undefined : agent.name" /></span>
</template>

<style scoped>
.mark { display: inline-grid; place-items: center; flex: none; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); color: var(--ui-muted); }
.framed { inline-size: var(--ui-control-h); block-size: var(--ui-control-h); color: var(--ui-ink-2); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-control); }
</style>

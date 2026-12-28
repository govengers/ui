<script setup lang="ts">
// The sign of an agent: the icon of its job. `framed` where it stands alone beside a name (Avatar, square
// for an agent, round for a person), plain where many stand under each other in a list.
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Agent } from '../model'

defineProps<{ agent: Agent; framed?: boolean }>()
</script>

<template>
  <Avatar v-if="framed" class="mark framed" kind="agent" :name="agent.name" :icon="agent.icon" aria-hidden="true" />
  <span v-else class="mark plain"><Icon :name="agent.icon" :label="agent.name" /></span>
</template>

<style scoped>
.mark { flex: none; }
.plain { display: inline-grid; place-items: center; inline-size: var(--ui-icon-md); block-size: var(--ui-icon-md); color: var(--ui-muted); }
/* On the narrowest phones the name beside it needs the room more. */
@media (max-width: 22rem) { .framed { display: none; } }
</style>

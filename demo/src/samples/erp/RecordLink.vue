<script setup lang="ts">
// A record's number: a link to it, in the ink of the line it stands in. The line under it says that
// it leads on. The name of a part that is missing leads to what helps.
import { RouterLink } from 'vue-router'
import { recordRoute, shortageRoute } from './records'

defineProps<{ id: string; missing?: boolean | undefined }>()
</script>

<template>
  <RouterLink class="record" :to="missing ? shortageRoute(id) : recordRoute(id)"><slot>{{ id }}</slot></RouterLink>
</template>

<style scoped>
.record { color: inherit; text-decoration-color: var(--ui-border-strong); white-space: nowrap; }
</style>

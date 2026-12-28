<script setup lang="ts">
// A record's number: a link to it, in the ink of the line it stands in. The line under it says that
// it leads on.
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { recordRoute } from './records'

const props = defineProps<{ id: string }>()
const router = useRouter()
const to = computed(() => recordRoute(props.id, (route) => router.hasRoute(route)))
</script>

<template>
  <RouterLink v-if="to" class="record" :to="to"><slot>{{ id }}</slot></RouterLink>
  <span v-else class="record"><slot>{{ id }}</slot></span>
</template>

<style scoped>
.record { color: inherit; text-decoration-color: var(--ui-border-strong); white-space: nowrap; }
</style>

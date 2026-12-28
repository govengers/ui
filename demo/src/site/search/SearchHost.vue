<script setup lang="ts">
// Keeps the keys of the search and loads its dialog with the first wish for it.
import { computed, defineAsyncComponent } from 'vue'
import { useShortcuts } from '../../../../ui/shortcuts'
import { needLive } from '../live'
import { openSearch, searching, warmed } from './open'

const SiteSearch = defineAsyncComponent(() => Promise.all([import('./SiteSearch.vue'), needLive()]).then(([dialog]) => dialog))
const here = computed(() => searching.value || warmed.value)
useShortcuts('Search', [
  { keys: '/', label: 'Search', run: () => openSearch() },
  { keys: 'mod+k', label: 'Search', run: () => openSearch(), inFields: true },
])
</script>

<template><SiteSearch v-if="here" /></template>

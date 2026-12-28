<script setup lang="ts">
// Keeps the keys of the search and loads its dialog with the first wish for it.
import { computed, defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { useShortcuts } from '../../../../ui/shortcuts'
import { needLive } from '../live'
import { openSearch, searching, warmed } from './open'

const SiteSearch = defineAsyncComponent(() => Promise.all([import('./SiteSearch.vue'), needLive()]).then(([dialog]) => dialog))
const here = computed(() => searching.value || warmed.value)
const { t } = useI18n()
useShortcuts(() => t('ui.shortcutsEverywhere'), [
  { keys: '/', label: 'Search', run: () => openSearch() },
  { keys: 'mod+k', label: 'Search, also while you type', run: () => openSearch(), inFields: true },
])
</script>

<template><SiteSearch v-if="here" /></template>

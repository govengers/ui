<script setup lang="ts">
// TabPanel: what the active tab shows. It carries the name of its tab, and Tab goes from the tabs
// into it. One for all of them: the content changes, the box stays.
import { tabId } from './tabs'

defineProps<{
  /** The `id` of the Tabs. */
  tabs: string
  /** The active tab. */
  value: string
}>()
</script>

<template>
  <div :id="`${tabs}-panel`" role="tabpanel" tabindex="0" :aria-labelledby="tabId(tabs, value)"><slot /></div>
</template>

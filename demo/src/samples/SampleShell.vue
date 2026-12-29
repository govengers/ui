<script setup lang="ts">
// The shell of a sample: AppShell in the layout of the look on screen. A sample with more to say
// (an account menu, a dock, live counts) wraps it and fills its slots.
import { computed } from 'vue'
import AppShell, { type NavItem } from '../../../ui/AppShell/AppShell.vue'
import { useSample, type SampleNavItem } from './sample'

const props = defineProps<{
  title: string
  nav: SampleNavItem[]
  /** Live counts by the name of the route; 0 shows none. */
  counts?: Record<string, number | undefined> | undefined
  /** What each of them counts, with the number: "16 waiting for payment". */
  countLabels?: Record<string, string | undefined> | undefined
}>()
const { look } = useSample()
const items = computed<NavItem[]>(() => props.nav.map(({ name, label, icon, to, match }) => {
  const count = props.counts?.[name]
  return { label, icon, to: to ?? { name }, match, ...(count === undefined ? {} : { count, countLabel: props.countLabels?.[name] }) }
}))
</script>

<template>
  <AppShell :title="title" :nav="items" :layout="look.shell">
    <template v-for="(_, name) in $slots" :key="name" #[name]><slot :name="name" /></template>
  </AppShell>
</template>

<script setup lang="ts">
// The frame of the application: its areas, the person, and the toasts, which exist once.
import { computed } from 'vue'
import { RouterView } from 'vue-router'
import { useLive } from './api/vue'
import { live } from './api/api'
import AppShell, { type Account, type NavEntry } from './ui/AppShell/AppShell.vue'
import Toast from './ui/Toast/Toast.vue'
import { useTheme } from './ui/theme'
import { provideUndo } from './ui/undo'

/** The areas, the most used first: on a phone the first four are its tabs. */
const nav: NavEntry[] = [
  { label: 'Home', icon: 'house', to: { name: 'home' } },
]

/** What is done on a page can be taken back from its toast and by Ctrl or Cmd and Z. */
provideUndo()

const { theme, set } = useTheme()
const system = matchMedia('(prefers-color-scheme: dark)')
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && system.matches))
const me = useLive(live.me)
const account = computed<Account>(() => ({
  name: me.data.value?.name ?? '',
  menu: [{ label: dark.value ? 'Light theme' : 'Dark theme', icon: dark.value ? 'sun' : 'moon', run: () => set(dark.value ? 'light' : 'dark') }],
}))
</script>

<template>
  <AppShell title="%NAME%" layout="%LAYOUT%" :nav="nav" :account="account">
    <RouterView />
  </AppShell>
  <Toast />
</template>

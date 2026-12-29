<script setup lang="ts">
// The frame of the application: its areas, the person, and what exists once: the toasts and the list of keys.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView } from 'vue-router'
import { useLive } from './api/vue'
import { live } from './api/api'
import AppShell, { type Account, type NavEntry } from './ui/AppShell/AppShell.vue'
import ShortcutSheet from './ui/ShortcutSheet/ShortcutSheet.vue'
import Toast from './ui/Toast/Toast.vue'
import { useTheme } from './ui/theme'
import { provideUndo } from './ui/undo'

/** The areas, the most used first: on a phone the first four are its tabs. */
const nav: NavEntry[] = [
  { label: 'Home', icon: 'house', to: { name: 'home' } },
]

/** What is done on a page can be taken back from its toast and by Ctrl or Cmd and Z. */
provideUndo()

/** Every key the pages registered, and the switch that turns single letters off (WCAG 2.2 SC 2.1.4). Also behind `?`. */
const keysOpen = ref(false)

const { t } = useI18n()
const { dark, set } = useTheme()
const me = useLive(live.me)
const account = computed<Account>(() => ({
  name: me.data.value?.name ?? '',
  menu: [
    { label: dark.value ? 'Light theme' : 'Dark theme', icon: dark.value ? 'sun' : 'moon', run: () => set(dark.value ? 'light' : 'dark') },
    { label: t('ui.shortcuts'), icon: 'command', run: () => { keysOpen.value = true } },
  ],
}))
</script>

<template>
  <AppShell title="%NAME%" layout="%LAYOUT%" :nav="nav" :account="account">
    <RouterView />
  </AppShell>
  <ShortcutSheet v-model="keysOpen" />
  <Toast />
</template>

<script setup lang="ts">
// The frame of the application: its areas, the person, and what exists once: the toasts and the list of keys.
import { computed, defineAsyncComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView } from 'vue-router'
import { useLive } from './api/vue'
import { calls, live } from './api/api'
import { feedback } from './feedback'
import { useNewReports } from './pages/Feedback/useNewReports'
import AppShell, { type Account, type NavEntry } from './ui/AppShell/AppShell.vue'
import ShortcutSheet from './ui/ShortcutSheet/ShortcutSheet.vue'
import Toast from './ui/Toast/Toast.vue'
import { feedbackBuffer } from './ui/blocks/FeedbackCapture/feedback'
import FeedbackCapture from './ui/blocks/FeedbackCapture/FeedbackCapture.vue'
import { isOpen } from './ui/stage'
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

/** Feedback: everybody sends it, and it is read in the application itself. src/feedback.ts switches all of it. */
const feedbackOpen = ref(false)
const newReports = useNewReports(() => feedback.users)
/** The build, for a report: VITE_APP_VERSION when it is built, else `development`. */
const version: string = import.meta.env.VITE_APP_VERSION ?? 'development'

/**
 * Whoever builds this speaks what they think of it while they use it; `bun run dev` puts it into `.feedback/`, and an agent works it off
 * (docs/ui/workbooks/work-through-feedback/). Behind `isOpen`: who does not see it does not even load it.
 */
const Commentary = defineAsyncComponent(() => import('./ui/blocks/Commentary/Commentary.vue'))
const speaks = isOpen(feedback.commentary)

const { t } = useI18n()
const { dark, set } = useTheme()
const me = useLive(live.me)
const account = computed<Account>(() => ({
  name: me.data.value?.name ?? '',
  menu: [
    { label: dark.value ? 'Light theme' : 'Dark theme', icon: dark.value ? 'sun' : 'moon', run: () => set(dark.value ? 'light' : 'dark') },
    ...(feedback.users ? [
      { label: t('ui.feedback'), icon: 'message-square' as const, action: 'openFeedback', run: () => { feedbackOpen.value = true } },
      { label: t('ui.feedbackReceived'), icon: 'inbox' as const, to: { name: 'feedback.list' }, detail: newReports.value ? String(newReports.value) : undefined },
    ] : []),
    { label: t('ui.shortcuts'), icon: 'command', run: () => { keysOpen.value = true } },
  ],
}))
</script>

<template>
  <AppShell title="%NAME%" layout="%LAYOUT%" wide :nav="nav" :account="account">
    <RouterView />
  </AppShell>
  <FeedbackCapture v-if="feedback.users" v-model="feedbackOpen" :send="calls.createFeedback" :version="version" />
  <ShortcutSheet v-model="keysOpen" />
  <Toast />
  <Commentary v-if="speaks" app="%NAME%" :version="version" :problems="() => feedbackBuffer()?.entries() ?? []" />
</template>

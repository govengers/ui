<script setup lang="ts">
// The shell of a target project. Public routes (login, signed out) bring their
// own bare shell; every other route gets the app shell with banners, the top-bar actions, the list
// of keys and Toast once. Each product piece below is one marked block (import, state, tag): delete the block
// to drop it, or keep it and declare its server side.
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView, useRoute } from 'vue-router'
import { calls, live } from './api/api'
import { releases } from './changelog'
import AppShell, { type Account, type NavEntry } from './ui/AppShell/AppShell.vue'
import Button from './ui/Button/Button.vue'
import Icon from './ui/Icon/Icon.vue'
import ShortcutSheet from './ui/ShortcutSheet/ShortcutSheet.vue'
import Toast from './ui/Toast/Toast.vue'
import CommandPalette from './ui/blocks/CommandPalette/CommandPalette.vue'
import type { PaletteGroup } from './ui/blocks/CommandPalette/palette'
import ConnectionBanner from './ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import { feedbackBuffer } from './ui/blocks/FeedbackCapture/feedback'
import FeedbackCapture from './ui/blocks/FeedbackCapture/FeedbackCapture.vue'
import ImpersonationBanner from './ui/blocks/ImpersonationBanner/ImpersonationBanner.vue'
import NotificationInbox from './ui/blocks/NotificationInbox/NotificationInbox.vue'
import UpdateHint from './ui/blocks/UpdateHint/UpdateHint.vue'
import WhatsNew from './ui/blocks/WhatsNew/WhatsNew.vue'
import { usePhone } from './ui/media'
import { hasRole, identityKey } from './ui/session'
import { isOpen } from './ui/stage'
import { useTheme } from './ui/theme'
import { provideUndo } from './ui/undo'
import { forgetWays } from './ui/way'
import { feedback } from './feedback'
import { useNewReports } from './pages/Feedback/useNewReports'
import { logout, signOutState } from './router'
import { session } from './session'

const { t } = useI18n()
const route = useRoute()
// One history for the application: what is done on a page can be taken back from its toast and by Ctrl or Cmd and Z.
const { clear } = provideUndo()
// Somebody else at the same tab takes nothing back that was not theirs, and finds no list as it was left.
watch(() => identityKey(session.identity.value), () => {
  clear()
  forgetWays()
})
// Phones (AppShell's bottom-bar width): the Search button shows its icon alone, named by `label`.
// Its word leaves the slot rather than being hidden by CSS, so Button treats them as icon-only.
const phone = usePhone()
// The logout request is out (router.ts): the screen says so, never "signed out" before it is true,
// and offers a reload once it has had no answer for 10 s (the reload drops it and asks the server).
const signingOut = computed(() => signOutState.value === 'ending' || signOutState.value === 'slow')
const reload = (): void => location.reload()
// Areas, the most used first: the first four are the phone's tabs. A group is { label, items }.
const nav: NavEntry[] = [
  { label: 'Home', icon: 'house', to: { name: 'home' } },
]
const { dark, set } = useTheme()
/** Who is signed in, and what belongs to the person: language and profile go here too. */
const account = computed<Account | undefined>(() => {
  const who = session.identity.value
  return who === null ? undefined : {
    name: who.name ?? who.username ?? who.email ?? who.subject,
    detail: who.name ? who.email : undefined,
    src: who.picture,
    menu: [
      { label: dark.value ? 'Light theme' : 'Dark theme', icon: dark.value ? 'sun' : 'moon', run: () => set(dark.value ? 'light' : 'dark') },
      // Everybody sends feedback, administrators read it, with the number of what is new.
      ...(feedback.users ? [{ label: t('ui.feedback'), icon: 'message-square' as const, action: 'openFeedback', run: () => { feedbackOpen.value = true } }] : []),
      ...(readsFeedback() ? [{ label: t('ui.feedbackReceived'), icon: 'inbox' as const, to: { name: 'feedback.list' }, detail: newReports.value ? String(newReports.value) : undefined }] : []),
      // WhatsNew: the way back to the release notes.
      { label: t('ui.whatsNew'), icon: 'info', run: () => { allChanges.value = true } },
      // Where there is no keyboard nobody misses it.
      ...(phone.value ? [] : [{ label: t('ui.shortcuts'), icon: 'command' as const, run: () => { keysOpen.value = true } }]),
      { label: '-' },
      { label: t('ui.signOut'), icon: 'log-out', action: 'logout', run: () => void logout(t) },
    ],
  }
})
/** The build's version (VITE_APP_VERSION at build time); `development` in `vite dev`. */
const version: string = import.meta.env.VITE_APP_VERSION ?? 'development'

const allChanges = ref(false)
/** ShortcutSheet: every key the pages registered, and the switch that turns single letters off (WCAG 2.2 SC 2.1.4). Also behind `?`. */
const keysOpen = ref(false)

// UpdateHint: the server's version from an endpoint answering { version } (or `:latest` from a live read).
const checkVersion = async (): Promise<string | undefined> => ((await (await fetch('/version', { cache: 'no-store' })).json()) as { version?: string }).version

// Feedback (src/feedback.ts switches all of it): FeedbackCapture needs `calls.createFeedback`, the page and its number
// the reads of patterns/feedback-from-users.md.
const feedbackOpen = ref(false)
const readsFeedback = (): boolean => feedback.users && hasRole(session.identity.value, 'admin')
const newReports = useNewReports(readsFeedback)

/**
 * Whoever builds this speaks what they think of it while they use it; `bun run dev` puts it into `.feedback/`, and an agent works it off
 * (docs/ui/workbooks/work-through-feedback/). Behind `isOpen`: who does not see it does not even load it.
 */
const Commentary = defineAsyncComponent(() => import('./ui/blocks/Commentary/Commentary.vue'))
const speaks = computed(() => isOpen(feedback.commentary, hasRole(session.identity.value, 'admin')))

// CommandPalette (Cmd/Ctrl+K, or the Search button): it has the areas of `nav`, and the page's bound actions come by themselves; more goes into `commands`. A search group per searchable list read:
// searchGroup({ key: 'tasks', label: 'Tasks', target: live.tasks, result: (task) => ({ id: task.id, label: task.title }) })
const paletteGroups: PaletteGroup[] = []
const paletteOpen = ref(false)
</script>

<template>
  <div v-if="signingOut" class="app-signing-out">
    <p role="status"><Icon name="loader-circle" busy />{{ signOutState === 'slow' ? t('ui.signOutSlow') : t('ui.signingOut') }}</p>
    <Button v-if="signOutState === 'slow'" @click="reload">{{ t('ui.reload') }}</Button>
  </div>
  <RouterView v-else-if="route.meta.public" />
  <AppShell v-else title="%NAME%" layout="%LAYOUT%" wide :nav="nav" :account="account">
    <template #banners>
      <!-- A session that changes hands ends its connection for a moment: only one without a person is signed out. -->
      <ConnectionBanner :signed-in="session.identity.value !== null" />
      <ImpersonationBanner :identity="session.identity.value" :stop="session.stopImpersonating" :sign-out="() => logout(t)" @expired="session.check().catch(() => undefined)" />
    </template>
    <template #actions>
      <!-- UpdateHint stands first: it takes free room when it comes, and moves nothing. -->
      <UpdateHint :version="version" :check="checkVersion" />
      <!-- JobTray, once something long runs in the background (patterns/file-uploads-and-jobs.md): it shows what runs, and says so on
           every page when it ends. `jobs` are the last ones of this person, a live read here in the frame:
           <JobTray :jobs="jobs" :title="nameOfJob" :target="live['jobs.item']" :cancel="calls.cancelJob" :retry="calls.retryJob" /> -->
      <!-- CommandPalette's opener: the shortcut is named for assistive technology and shown where there is a keyboard. -->
      <Button variant="ghost" :label="t('ui.paletteOpen')" keys="mod+k" @click="paletteOpen = true">
        <template #icon><Icon name="search" /></template>
        <template v-if="!phone" #default>{{ t('ui.paletteOpen') }}</template>
      </Button>
      <!-- NotificationInbox: needs live.notifications, live.notificationCount and the two mark calls. `needs-you` says which
           of them wait for an answer, `signs` who or what they are about, `mark-unread` takes a mark back. -->
      <NotificationInbox :target="live.notifications" :count="live.notificationCount"
        :mark-read="calls.markNotificationRead" :mark-all-read="calls.markAllNotificationsRead" />
    </template>
    <RouterView />
    <!-- <template #dock><AgentDock ... /></template> once the in-app agent exists (patterns/adding-the-in-app-agent.md) -->
  </AppShell>
  <template v-if="!route.meta.public">
    <!-- WhatsNew: the release notes of changelog/<major>.<minor>.md, once per minor line. -->
    <WhatsNew v-model:open="allChanges" :version="version" :releases="releases" />
    <FeedbackCapture v-if="feedback.users" v-model="feedbackOpen" :send="calls.createFeedback" :version="version" />
    <CommandPalette v-model:open="paletteOpen" :groups="paletteGroups" :nav="nav" />
    <ShortcutSheet v-model="keysOpen" />
  </template>
  <Toast />
  <!-- On every page, the sign-in among them. -->
  <Commentary v-if="speaks" app="%NAME%" :version="version" :problems="() => feedbackBuffer()?.entries() ?? []" />
</template>

<style scoped>
/* Shows after --ui-loading-delay like every placeholder, so a quick sign-out shows nothing. */
.app-signing-out {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-4);
  min-height: 100dvh;
  padding: var(--ui-space-4);
  color: var(--ui-muted);
  text-align: center;
  animation: app-appear 0s var(--ui-loading-delay) backwards;
}
.app-signing-out p { display: flex; align-items: center; gap: var(--ui-space-2); }
@keyframes app-appear { from { opacity: 0; } }
</style>

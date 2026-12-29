<script setup lang="ts">
// The frame of Stillage: what waits in each area, one search over everything, the last step to take
// back, the news, and whoever is signed in.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive, useLiveConnection, useLiveStatus } from '@/api/vue'
import type { Account } from '../../../../../ui/AppShell/AppShell.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { useConfirm } from '../../../../../ui/Dialog/confirm'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Kbd from '../../../../../ui/Kbd/Kbd.vue'
import CommandPalette from '../../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import ConnectionBanner from '../../../../../ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import type { NotificationSigns } from '../../../../../ui/blocks/NotificationInbox/inbox'
import NotificationInbox from '../../../../../ui/blocks/NotificationInbox/NotificationInbox.vue'
import { ariaKeys, useShortcuts, type Keys, type Shortcut } from '../../../../../ui/shortcuts'
import { useUndo } from '../../../../../ui/undo'
import { commandsIn, placesIn } from '../../palette'
import { useSample, type SampleNavItem } from '../../sample'
import SampleShell from '../../SampleShell.vue'
import { provideOutbox } from '../outbox'
import type { NoticeRow } from '../world/notices'
import { calls, live } from '../world'
import { resultRoute, useSearchGroups } from './search'

const props = defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale } = useI18n({ useScope: 'global' })
const router = useRouter()
const { look, looks, wear, theme, dark, shortcutsOpen, showAround, startOver } = useSample()
const { undo, undoable } = useUndo()

provideOutbox()
const me = useLive(live.me)
const overview = useLive(live.overview)
// Counting goes on without a line, so what is counted is at hand before anybody goes to the dock.
useLive(live.deliveries)
useLive(live.bins, () => ({ limit: 200 }))
const counts = computed(() => ({ shortages: overview.data.value?.holdUps, 'receiving.list': overview.data.value?.atGate, purchasing: overview.data.value?.toApprove }))

const searching = ref(false)
const groups = useSearchGroups()
const signs = { delivery: 'truck', approval: 'receipt-text', inspection: 'list-checks', production: 'factory' } as const
const signsOf = ({ byName, kind, due }: NoticeRow): NotificationSigns => ({ by: byName === null ? undefined : { name: byName }, icon: signs[kind], due })

// The news are written in the language of whoever reads them.
const connection = useLiveConnection()
const status = useLiveStatus()
let saved: string | undefined
let telling = false
/** One after the other, until the server has the one that is chosen now: an answer that comes late must not be the last word. */
async function tellLanguage(): Promise<void> {
  if (telling) return
  telling = true
  try {
    while (status.value === 'open' && saved !== locale.value) {
      const chosen = locale.value
      await connection.value.call(calls.saveLanguage, {}, { language: chosen === 'de' ? 'de' : 'en' })
      saved = chosen
    }
  } catch { /* The next line, or the next choice, tells it. */ }
  telling = false
}
// Without a line it is told as soon as there is one again.
watch([locale, () => status.value === 'open'], () => void tellLanguage(), { immediate: true })

/** The tour begins with the sample as it opens: what was entered or changed since goes with it. */
let touched = false
const touch = (): void => { touched = true }
onMounted(() => window.addEventListener('input', touch, { capture: true, once: true }))
onBeforeUnmount(() => window.removeEventListener('input', touch, { capture: true }))
const confirm = useConfirm()
async function around(): Promise<void> {
  if (!touched && undoable.value === undefined || await confirm({ title: t('erp.account.aroundTitle'), text: t('erp.account.aroundText'), action: t('erp.account.aroundGo'), cancel: t('erp.account.aroundStay') })) showAround()
}

/** g and a letter: the areas, for whoever keeps both hands on the keys. */
const letters: Readonly<Record<string, Keys>> = { shortages: 'g h', 'sales.list': 'g s', 'production.board': 'g p', 'receiving.list': 'g r', purchasing: 'g u', stock: 'g k' }
useShortcuts(() => t('ui.shortcutsEverywhere'), () => [
  ...props.nav.flatMap((area): Shortcut[] => {
    const keys = letters[area.name]
    return keys === undefined ? [] : [{ keys, label: area.label, run: () => void router.push({ name: area.name }) } as Shortcut]
  }),
])

const named = (preset: string): string => preset.charAt(0).toUpperCase() + preset.slice(1)
const other = computed(() => (locale.value === 'de' ? 'en-GB' : 'de'))
const account = computed<Account>(() => ({
  name: me.data.value?.name ?? 'Marit Oldenkamp', detail: t(`erp.role.${me.data.value?.role ?? 'operations'}`), menu: [
    { label: t(dark.value ? 'erp.account.light' : 'erp.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
    { label: { 'en-GB': 'English', de: 'Deutsch' }[other.value], icon: 'globe', run: () => { locale.value = other.value } },
    { label: t('erp.account.look'), icon: 'layout-grid', detail: named(look.value.preset), items: [{ single: true, items: looks.map(({ preset }) => ({ label: named(preset), checked: preset === look.value.preset, action: `wear-${preset}`, run: () => wear(preset) })) }] },
    { label: t('erp.account.keys'), icon: 'command', run: () => { shortcutsOpen.value = true } },
    { label: '-' },
    { label: t('erp.account.around'), icon: 'route', run: () => void around() },
    { label: t('erp.account.reset'), icon: 'rotate-ccw-clock', run: startOver },
    { label: t('erp.account.sample'), icon: 'info', disabled: true },
  ],
}))
</script>

<template>
  <SampleShell :title="title" wide :nav="nav" :counts="counts" :account="account">
    <template #brand><span class="brand"><strong class="ui-display">Stillage</strong><span>Tarnholt</span></span></template>
    <template #actions>
      <Button class="search" variant="ghost" :label="t('erp.search.open')" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template><span class="wide">{{ t('erp.search.open') }}</span> <Kbd v-if="look.shell !== 'sidebar'" class="wide" keys="mod+k" hint /></Button>
      <Button class="undo" variant="ghost" :disabled="undoable === undefined" :label="undoable === undefined ? t('ui.undo') : t('ui.undoOf', { change: undoable })" @click="undo"><template #icon><Icon name="undo-2" /></template></Button>
      <NotificationInbox
        :target="live.notices" :count="live.noticeCount" :needs-you="({ open }) => open" :signs="signsOf"
        :mark-read="calls.markNoticeRead" :mark-unread="calls.markNoticeUnread" :mark-all-read="calls.markAllNoticesRead"
      />
    </template>
    <template #banners><ConnectionBanner :still="t('erp.still')" /></template>
    <slot />
  </SampleShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commandsIn(account.menu)" :nav="placesIn(nav, letters)" :placeholder="t('erp.search.placeholder')" @select="(result) => router.push(resultRoute(result))" />
</template>

<style scoped>
.brand { display: inline-flex; align-items: baseline; gap: var(--ui-space-2); min-width: 0; }
.brand strong { overflow: hidden; font-size: var(--ui-text-lg); text-overflow: ellipsis; }
.brand span { font-size: var(--ui-text-sm); opacity: 0.72; }
.search .wide + .wide { margin-inline-start: var(--ui-space-1); }
/* A phone has the loupe and the bell, and the way back as soon as there is something to take back: beside the name, so
   that nothing else moves. */
@media (max-width: 48rem) {
  .wide, .undo:disabled, .brand span { display: none; }
  .undo { order: -1; }
}
</style>

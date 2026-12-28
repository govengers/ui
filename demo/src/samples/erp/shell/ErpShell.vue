<script setup lang="ts">
// The frame of Stillage: what waits in each area, one search over everything, the last step to take
// back, the news, and whoever is signed in.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import type { Account } from '../../../../../ui/AppShell/AppShell.vue'
import Button from '../../../../../ui/Button/Button.vue'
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
import { useOutbox } from '../receiving/counts'
import { provideOutbox } from '../outbox'
import { recordRoute } from '../records'
import type { NoticeRow } from '../world/rows'
import { calls, live } from '../world'
import { useSearchGroups } from './search'

const props = defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale, getLocaleMessage, setLocaleMessage } = useI18n({ useScope: 'global' })
// The works are in Germany: in English, too, the day comes before the month and the clock has 24 hours,
// in every piece on the page.
setLocaleMessage('en-GB', getLocaleMessage('en'))
if (locale.value === 'en') locale.value = 'en-GB'
const router = useRouter()
const { look, theme, shortcutsOpen, startOver } = useSample()
const { undo, undoable } = useUndo()
useOutbox()

provideOutbox()
const me = useLive(live.me)
const overview = useLive(live.overview)
const counts = computed(() => ({ shortages: overview.data.value?.holdUps, 'receiving.list': overview.data.value?.atGate, purchasing: overview.data.value?.toApprove }))

const searching = ref(false)
const groups = useSearchGroups()
const go = ({ id }: { id: string }): void => {
  const to = recordRoute(id, (route) => router.hasRoute(route))
  if (to !== undefined) void router.push(to)
}

const signs = { delivery: 'truck', approval: 'receipt-text', inspection: 'list-checks', production: 'factory' } as const
const signsOf = ({ byName, kind, due }: NoticeRow): NotificationSigns => ({ by: byName === null ? undefined : { name: byName }, icon: signs[kind], due })

/** g and a letter: the areas, for whoever keeps both hands on the keys. */
const letters: Readonly<Record<string, Keys>> = { shortages: 'g h', 'sales.list': 'g s', 'production.board': 'g p', 'receiving.list': 'g r', purchasing: 'g u', stock: 'g k' }
useShortcuts(() => t('ui.shortcutsEverywhere'), () => [
  ...props.nav.flatMap((area): Shortcut[] => {
    const keys = letters[area.name]
    return keys === undefined ? [] : [{ keys, label: area.label, run: () => void router.push({ name: area.name }) } as Shortcut]
  }),
])

const system = matchMedia('(prefers-color-scheme: dark)')
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && system.matches))
const other = computed(() => (locale.value === 'de' ? 'en-GB' : 'de'))
const account = computed<Account>(() => ({
  name: me.data.value?.name ?? 'Marit Oldenkamp', detail: t(`erp.role.${me.data.value?.role ?? 'operations'}`), menu: [
    { label: t(dark.value ? 'erp.account.light' : 'erp.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
    { label: { 'en-GB': 'English', de: 'Deutsch' }[other.value], icon: 'globe', run: () => { locale.value = other.value } },
    { label: t('erp.account.keys'), icon: 'command', run: () => { shortcutsOpen.value = true } },
    { label: '-' },
    { label: t('erp.account.reset'), icon: 'rotate-ccw-clock', run: startOver },
    { label: t('erp.account.sample'), icon: 'info', disabled: true },
  ],
}))
</script>

<template>
  <SampleShell :title="title" :nav="nav" :counts="counts" :account="account">
    <template #brand><span class="brand"><strong class="ui-display">Stillage</strong><span>Tarnholt</span></span></template>
    <template #actions>
      <Button class="search" variant="ghost" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template><span class="wide">{{ t('erp.search.open') }}</span> <Kbd v-if="look.shell !== 'sidebar'" class="wide" keys="mod+k" hint /></Button>
      <Button class="undo" variant="ghost" :disabled="undoable === undefined" :label="undoable === undefined ? t('ui.undo') : t('ui.undoOf', { change: undoable })" @click="undo"><template #icon><Icon name="undo-2" /></template></Button>
      <NotificationInbox
        :target="live.notices" :count="live.noticeCount" :needs-you="({ open }) => open" :signs="signsOf"
        :mark-read="calls.markNoticeRead" :mark-unread="calls.markNoticeUnread" :mark-all-read="calls.markAllNoticesRead"
      />
    </template>
    <template #banners><ConnectionBanner :still="t('erp.still')" /></template>
    <slot />
  </SampleShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commandsIn(account.menu)" :nav="placesIn(nav, letters)" :placeholder="t('erp.search.placeholder')" @select="go" />
</template>

<style scoped>
.brand { display: inline-flex; align-items: baseline; gap: var(--ui-space-2); }
.brand strong { font-size: var(--ui-text-lg); }
.brand span { font-size: var(--ui-text-sm); opacity: 0.72; }
/* A phone has the loupe and the bell; the way back is in the message after a change. */
@media (max-width: 48rem) {
  .wide, .undo, .brand span { display: none; }
}
</style>

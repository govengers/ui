<script setup lang="ts">
// The frame of Strazze: the counts of what waits, search over everything, whoever is signed in, and
// the keys that lead from area to area. It opens the books before any view asks for them.
import { computed, effectScope, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { Account } from '../../../../ui/AppShell/AppShell.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import type { PaletteCommand } from '../../../../ui/blocks/CommandPalette/palette'
import ConnectionBanner from '../../../../ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import NotificationInbox from '../../../../ui/blocks/NotificationInbox/NotificationInbox.vue'
import { useShortcuts, type Keys } from '../../../../ui/shortcuts'
import { useAgentAction } from '../../../../ui/agent/registry'
import { useUndo } from '../../../../ui/undo'
import { undo } from './actions'
import { commandsIn, placesIn } from '../palette'
import { useSample, type SampleNavItem } from '../sample'
import SampleShell from '../SampleShell.vue'
import { useAnswers } from './parts/answers'
import { useCommands } from './parts/commands'
import { useEntries } from './parts/entries'
import { signsOf, useNotices } from './parts/notices'
import { useWords } from './parts/words'
import { resultLink, searchGroups } from './search'
import { documentsToCheck, overdue, toPlace } from './state/derived'
import { speak } from './state/language'
import { openBooks, reading } from './state/start'
import { bring, calls, live } from './world'

const props = defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale } = useI18n({ useScope: 'global' })
const router = useRouter()
const sample = useSample()
const words = useWords()

openBooks(sample)
watch(locale, speak, { immediate: true })
useAnswers()
const { rows: notices } = useNotices()
watch(notices, (now) => bring(sample.engine, now), { immediate: true })

const history = useUndo()
// Offered while there is something to take back, to the search and to an assistant.
watch(() => history.undoable.value !== undefined, (can, _, stop) => {
  if (!can) return
  const offer = effectScope(true)
  offer.run(() => useAgentAction(undo, () => history.undo()))
  stop(() => offer.stop())
}, { immediate: true })

const counts = computed(() => (reading.value === 'loading' ? {} : { bank: toPlace.value.length, invoices: overdue.value.length, bills: documentsToCheck.value }))

const searching = ref(false)
const entries = useEntries()
/** While the books are read there is nothing in them to find, only places to go to. */
const groups = computed(() => (reading.value === 'loading' ? [] : searchGroups({ ...words, title: entries.title, t })))
const commands = useCommands()
const doings = computed((): PaletteCommand[] => {
  const last = history.undoable.value
  return [...(last === undefined ? [] : [{ id: 'undo', label: t('ui.undo'), hint: last, icon: 'undo-2' as const, keys: 'mod+z' as const, action: 'undo', mutating: true, run: () => void history.undo() }]), ...commands.value]
})
function go({ group, id }: { group: string; id: string }): void {
  void router.push(resultLink(group, id))
}

const letters: Record<string, Keys> = { bank: 'g b', invoices: 'g i', bills: 'g d', vat: 'g v', reports: 'g r' }
useShortcuts(() => t('ui.shortcutsEverywhere'), () => doings.value.flatMap(({ keys, label, to }) => (keys && to ? [{ keys, label, run: () => void router.push(to) }] : [])))
useShortcuts(() => t('accounting.keys.go'), () => props.nav.map(({ name, label }) => ({ keys: letters[name]!, label: t('accounting.keys.goTo', { area: label }), run: () => void router.push({ name }) })))

const { theme, dark, shortcutsOpen } = sample
const other = computed(() => (locale.value === 'de' ? 'en-GB' : 'de'))
const account = computed<Account>(() => ({ name: words.person('nele'), detail: t('accounting.roles.nele'), menu: [
  { label: t(dark.value ? 'accounting.account.light' : 'accounting.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: { 'en-GB': 'English', de: 'Deutsch' }[other.value], icon: 'globe', run: () => { locale.value = other.value } },
  { label: t('accounting.account.shortcuts'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
  { label: '-' },
  { label: t('accounting.account.around'), icon: 'route', run: () => sample.showAround() },
  { label: t('accounting.account.startOver'), icon: 'undo-2', run: () => sample.startOver() },
] }))
</script>

<template>
  <SampleShell :title="title" wide :nav="nav" :counts="counts" :account="account">
    <template #banners><ConnectionBanner /></template>
    <template #actions>
      <Button variant="ghost" :label="t('accounting.search.open')" keys="mod+k" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
      <NotificationInbox :target="live.notices" :count="live.noticeCount" :needs-you="({ waits }) => waits" :signs="signsOf" :mark-read="calls.markNoticeRead" :mark-unread="calls.markNoticeUnread" :mark-all-read="calls.markAllNoticesRead" />
    </template>
    <slot />
  </SampleShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="[...doings, ...commandsIn(account.menu)]" :nav="placesIn(nav, letters)" :placeholder="t('accounting.search.placeholder')" storage-key="strazze.recent" @select="go" />
</template>

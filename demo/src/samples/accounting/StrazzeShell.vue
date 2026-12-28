<script setup lang="ts">
// The frame of Strazze: the counts of what waits, search over everything, whoever is signed in, and
// the keys that lead from area to area. It opens the books before any view asks for them.
import { computed, onScopeDispose, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { Account } from '../../../../ui/AppShell/AppShell.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { ariaKeys, useShortcuts, type Keys } from '../../../../ui/shortcuts'
import { toast } from '../../../../ui/Toast/toast'
import { useAgentAction } from '../../../../ui/agent/registry'
import { useUndo } from '../../../../ui/undo'
import { undo } from './actions'
import { commandsIn, placesIn } from '../palette'
import { useSample, type SampleNavItem } from '../sample'
import SampleShell from '../SampleShell.vue'
import { useWords } from './parts/words'
import { resultLink, searchGroups } from './search'
import { documentsToCheck, overdue, toPlace } from './state/derived'
import { listen, openBooks, reading } from './state/start'

const props = defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const sample = useSample()
const words = useWords()

openBooks(sample)
onScopeDispose(listen((line, from) => toast({
  message: t('accounting.answered', { person: words.person(from), party: line.party }), duration: 10_000,
  action: { label: t('accounting.show'), run: () => void router.push({ name: 'bank', query: { line: line.id } }) },
})))

const history = useUndo()
useAgentAction(undo, () => history.undo())

const counts = computed(() => (reading.value === 'loading' ? {} : { bank: toPlace.value.length, invoices: overdue.value.length, bills: documentsToCheck.value }))

const searching = ref(false)
const groups = computed(() => searchGroups((key) => t(`accounting.search.${key}`), words))
function go({ group, id }: { group: string; id: string }): void {
  const to = resultLink(group, id)
  if (to) void router.push(to)
}

const letters: Record<string, Keys> = { bank: 'g b', invoices: 'g i', bills: 'g d', vat: 'g v', reports: 'g r' }
useShortcuts(() => t('accounting.keys.go'), () => props.nav.map(({ name, label }) => ({ keys: letters[name]!, label: t('accounting.keys.goTo', { area: label }), run: () => void router.push({ name }) })))

const { theme, shortcutsOpen } = sample
const system = matchMedia('(prefers-color-scheme: dark)')
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && system.matches))
const other = computed(() => (locale.value === 'de' ? 'en' : 'de'))
const account = computed<Account>(() => ({ name: words.person('nele'), detail: t('accounting.roles.nele'), menu: [
  { label: t(dark.value ? 'accounting.account.light' : 'accounting.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: { en: 'English', de: 'Deutsch' }[other.value], icon: 'globe', run: () => { locale.value = other.value } },
  { label: t('accounting.account.shortcuts'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
  { label: '-' },
  { label: t('accounting.account.startOver'), icon: 'undo-2', run: () => sample.startOver() },
] }))
</script>

<template>
  <SampleShell :title="title" :nav="nav" :counts="counts" :account="account">
    <template #actions>
      <Button variant="ghost" :label="t('accounting.search.open')" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
    </template>
    <slot />
  </SampleShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commandsIn(account.menu)" :nav="placesIn(nav, letters)" :placeholder="t('accounting.search.placeholder')" storage-key="strazze.recent" @select="go" />
</template>

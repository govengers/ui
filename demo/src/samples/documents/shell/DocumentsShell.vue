<script setup lang="ts">
// The shell of the archive: search over everything, news, whoever is signed in and what belongs to
// them.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import type { Account } from '../../../../../ui/AppShell/AppShell.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import CommandPalette from '../../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import ConnectionBanner from '../../../../../ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import NotificationInbox from '../../../../../ui/blocks/NotificationInbox/NotificationInbox.vue'
import { ariaKeys, useShortcuts } from '../../../../../ui/shortcuts'
import { commandsIn, placesIn } from '../../palette'
import { useSample, type SampleNavItem } from '../../sample'
import SampleShell from '../../SampleShell.vue'
import { me, personOf } from '../model/people'
import type { Id } from '../model/types'
import OtherDocument from '../parts/OtherDocument.vue'
import { useWords } from '../words'
import { calls, live } from '../world'
import BrandMark from './BrandMark.vue'
import { covered } from './covered'
import { reading, useReader } from './reading'
import FoundPage from './FoundPage.vue'
import { documentGroup, firstFound, hitOf, onDesk } from './search'

const props = defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const { theme, shortcutsOpen } = useSample()

const waiting = useLive(live.counts)
const counts = computed(() => ({ desk: waiting.data.value?.desk }))

const searching = ref(false)
const groups = computed(() => [documentGroup(t('documents.shell.documents'), words.value)])
const read = useReader()
const open = ref(false)
watch(reading, () => { open.value = true })
function go({ id, label }: { id: Id; label: string }): void {
  const hit = hitOf(id)
  if (hit !== undefined && onDesk(hit)) return void router.push({ name: 'desk', query: { doc: id } })
  read({ id, title: label }, { find: hit && firstFound(hit), marked: hit?.passages.map(({ block }) => block) })
}

/** From anywhere; the search itself puts the focus into its field. */
useShortcuts(() => t('documents.search.keys.group'), () => [{ keys: '/', label: t('documents.search.keys.field'), when: route.name !== 'search', run: () => void router.push({ name: 'search' }) }])

const system = matchMedia('(prefers-color-scheme: dark)')
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && system.matches))
const { name } = personOf(me)
const account = computed<Account>(() => ({ name, detail: props.title, menu: [
  { label: t(dark.value ? 'documents.shell.light' : 'documents.shell.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: t('documents.shell.language'), icon: 'globe', run: () => { locale.value = locale.value === 'de' ? 'en' : 'de' } },
  { label: t('documents.shell.shortcuts'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
] }))
</script>

<template>
  <SampleShell title="Aktenried" :nav="nav" :counts="counts" :account="account" :tabs="!covered">
    <template #brand><span class="brand"><BrandMark />Aktenried</span></template>
    <template #actions>
      <Button variant="ghost" :label="t('documents.shell.search')" :aria-keyshortcuts="ariaKeys('mod+k')" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
      <!-- News only: what waits for a decision lies on the desk. -->
      <NotificationInbox :target="live.notifications" :count="live.unread" :signs="({ by }) => (by ? { by } : { icon: 'clock' })" :mark-read="calls.markNotificationRead" :mark-unread="calls.markNotificationUnread" :mark-all-read="calls.markAllNotificationsRead" />
    </template>
    <template #banners><ConnectionBanner /></template>
    <slot />
  </SampleShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commandsIn(account.menu)" :nav="placesIn(nav)" :placeholder="t('documents.shell.search')" @select="go">
    <template #preview="{ pick }"><FoundPage v-if="hitOf(pick?.id)" class="preview" :hit="hitOf(pick!.id)!" /></template>
  </CommandPalette>
  <OtherDocument v-if="reading" :key="reading.id" v-model="open" :id="reading.id" :title="reading.title" :marked="reading.marked ?? []" />
</template>

<style scoped>
.brand { display: inline-flex; align-items: center; gap: var(--ui-space-2); font-family: var(--ui-font-display); font-size: var(--ui-text-lg); font-weight: 700; }
.preview { inline-size: 100%; }
</style>

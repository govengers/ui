<script setup lang="ts">
// The shell of the starter application: search over customers and orders, notifications, whoever is
// signed in with what belongs to the person, and a new version with what it brings.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import { calls, live, type Notification } from '@/fake/api'
import { speak } from '@/fake/german'
import type { Account } from '../../../../ui/AppShell/AppShell.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import type { IconName } from '../../../../ui/Icon/icons'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { searchGroup } from '../../../../ui/blocks/CommandPalette/palette'
import ConnectionBanner from '../../../../ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import type { NotificationSigns } from '../../../../ui/blocks/NotificationInbox/inbox'
import NotificationInbox from '../../../../ui/blocks/NotificationInbox/NotificationInbox.vue'
import UpdateHint from '../../../../ui/blocks/UpdateHint/UpdateHint.vue'
import WhatsNew from '../../../../ui/blocks/WhatsNew/WhatsNew.vue'
import { formatCurrency } from '../../../../ui/format'
import { useUndo } from '../../../../ui/undo'
import { commandsIn, placesIn } from '../palette'
import { useSample, type SampleNavItem } from '../sample'
import SampleShell from '../SampleShell.vue'
import { useRelease } from './release'
import { companyName, signOut } from './session'

defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const { theme, dark, shortcutsOpen, engine } = useSample()
watch(locale, (now) => speak(engine.store, now), { immediate: true })
const { clear: forgetChanges } = useUndo()

const settings = useLive(live.settings)
watch(() => settings.data.value?.companyName, (name) => { if (name) companyName.value = name })
const me = useLive(live.me)
const waiting = useLive(live.ordersWaiting)
// What is late waits for one of us; what is not due yet waits for the customer, and what is to be shipped leads the start page of whoever packs.
const counts = computed(() => ({ 'orders.list': waiting.data.value?.late }))
const countLabels = computed(() => ({ 'orders.list': t('starter.nav.late', { n: waiting.data.value?.late ?? 0 }) }))

const searching = ref(false)
const groups = computed(() => [
  searchGroup({ key: 'customers', label: t('starter.nav.customers'), target: live.customers, result: (customer) => ({ id: customer.id, label: customer.name, hint: customer.city, also: [customer.contact, customer.email] }), all: (q) => ({ name: 'customers.list', query: { search: q } }) }),
  searchGroup({ key: 'orders', label: t('starter.nav.orders'), target: live.orders, result: (order) => ({ id: order.id, label: order.number, hint: order.customerName, detail: `${formatCurrency(order.total, locale.value, order.currency)} ${t('starter.orders.net')}` }), all: (q) => ({ name: 'orders.list', query: { search: q } }) }),
])
const go = ({ group, id }: { group: string; id: string }): void => void router.push({ name: `${group}.detail`, params: { id } })

const signs: Partial<Record<Notification['kind'], IconName>> = { request: 'circle-question-mark', customer: 'building-complex', payment: 'credit-card', export: 'download' }
const signsOf = ({ by, kind, due }: Notification): NotificationSigns => ({ by: by === null ? undefined : { name: by }, icon: signs[kind], failed: kind === 'import', due })

/** Whoever has something unsaved is asked first, and stays signed in when they stay. */
async function leave(): Promise<void> {
  if (await router.push({ name: 'auth.login' })) return
  signOut()
  forgetChanges()
}

const { version, latest, releases, reload } = useRelease()

const other = computed(() => (locale.value === 'de' ? 'en-GB' : 'de'))
const account = computed<Account>(() => ({ name: me.data.value?.name ?? '', src: me.data.value?.avatar ?? undefined, detail: companyName.value, menu: [
  { label: t('starter.account.profile'), icon: 'user', to: { name: 'settings', query: { tab: 'profile' } } },
  { label: t(dark.value ? 'starter.account.light' : 'starter.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: { 'en-GB': 'English', de: 'Deutsch' }[other.value], icon: 'globe', run: () => { locale.value = other.value } },
  { label: t('starter.account.shortcuts'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
  { label: t('ui.whatsNew'), icon: 'star', to: { name: 'help.changelog' } },
  { label: '-' },
  { label: t('starter.account.signOut'), icon: 'log-out', run: () => void leave() },
] }))
</script>

<template>
  <SampleShell :title="title" :nav="nav" :counts="counts" :count-labels="countLabels" :account="account">
    <template #actions>
      <UpdateHint :version="version" :latest="latest" :reload="reload" />
      <Button variant="ghost" :label="t('starter.search')" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
      <NotificationInbox
        :target="live.notifications" :count="live.notificationCount" :needs-you="({ open }) => open" :signs="signsOf"
        :mark-read="calls.markNotificationRead" :mark-unread="calls.markNotificationUnread" :mark-all-read="calls.markAllNotificationsRead"
      />
    </template>
    <template #banners><ConnectionBanner /></template>
    <slot />
  </SampleShell>
  <CommandPalette v-model:open="searching" :groups="groups" :commands="commandsIn(account.menu)" :nav="placesIn(nav)" :placeholder="t('starter.search')" @select="go" />
  <!-- A new number is a new visit. -->
  <WhatsNew :key="version" :version="version" :releases="releases" :to="{ name: 'help.changelog' }" storage-key="starter.whatsNew" />
</template>

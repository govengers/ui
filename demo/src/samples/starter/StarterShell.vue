<script setup lang="ts">
// The shell of the starter application: search over customers and orders, notifications, and the
// account of whoever is signed in.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import { calls, live } from '@/fake/api'
import Avatar from '../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../ui/Menu/Menu.vue'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { searchGroup } from '../../../../ui/blocks/CommandPalette/palette'
import ConnectionBanner from '../../../../ui/blocks/ConnectionBanner/ConnectionBanner.vue'
import NotificationInbox from '../../../../ui/blocks/NotificationInbox/NotificationInbox.vue'
import { formatCurrency } from '../../../../ui/format'
import { useSample, type SampleNavItem } from '../sample'
import SampleShell from '../SampleShell.vue'
import { companyName, signOut } from './session'

defineProps<{ nav: SampleNavItem[]; title: string }>()
const { t, locale } = useI18n()
const router = useRouter()
const { theme } = useSample()

const settings = useLive(live.settings)
watch(() => settings.data.value?.companyName, (name) => { if (name) companyName.value = name })
const me = useLive(live.me)
const waiting = useLive(live.ordersWaiting)
const counts = computed(() => ({ 'orders.list': waiting.data.value?.orders }))

const searching = ref(false)
const groups = computed(() => [
  searchGroup({ key: 'customers', label: t('starter.nav.customers'), target: live.customers, result: (customer) => ({ id: customer.id, label: customer.name, hint: customer.city }) }),
  searchGroup({ key: 'orders', label: t('starter.nav.orders'), target: live.orders, result: (order) => ({ id: order.id, label: order.number, hint: `${order.customerName}, ${formatCurrency(order.total, locale.value, order.currency)}` }) }),
])
const go = ({ group, id }: { group: string; id: string }): void => void router.push({ name: `${group}.detail`, params: { id } })

const system = matchMedia('(prefers-color-scheme: dark)')
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && system.matches))
const other = computed(() => (locale.value === 'de' ? 'en' : 'de'))
const account = computed<MenuItem[]>(() => [
  { label: t('starter.account.profile'), icon: 'user', to: { name: 'settings', query: { tab: 'profile' } } },
  { label: t(dark.value ? 'starter.account.light' : 'starter.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
  { label: { en: 'English', de: 'Deutsch' }[other.value], icon: 'globe', run: () => { locale.value = other.value } },
  { label: '-' },
  { label: t('starter.account.signOut'), icon: 'log-out', run: () => { signOut(); void router.push({ name: 'auth.login' }) } },
])
</script>

<template>
  <SampleShell :title="title" :nav="nav" :counts="counts">
    <template #actions>
      <Button variant="ghost" :label="t('starter.search')" @click="searching = true"><template #icon><Icon name="search" /></template></Button>
      <NotificationInbox :target="live.notifications" :count="live.notificationCount" :mark-read="calls.markNotificationRead" :mark-all-read="calls.markAllNotificationsRead" />
      <Menu :items="account" :label="t('starter.account.label', { name: me.data.value?.name ?? '' })">
        <template #trigger="{ toggle, expanded }">
          <Button variant="ghost" :label="t('starter.account.label', { name: me.data.value?.name ?? '' })" v-bind="expanded" @click="toggle">
            <template #icon><Avatar :name="me.data.value?.name ?? ''" size="sm" /></template>
          </Button>
        </template>
      </Menu>
    </template>
    <template #banners><ConnectionBanner /></template>
    <slot />
  </SampleShell>
  <CommandPalette v-model:open="searching" :groups="groups" :placeholder="t('starter.search')" @select="go" />
</template>

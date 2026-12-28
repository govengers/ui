<script setup lang="ts">
// One look as a whole application: the real AppShell in the look's layout around the real page
// recipes, on the demo's live data. Opened at /app/<preset>/; the Looks page shows it as thumbnails.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView, useRoute } from 'vue-router'
import AppShell, { type NavItem } from '../../../ui/AppShell/AppShell.vue'
import Button from '../../../ui/Button/Button.vue'
import Icon from '../../../ui/Icon/Icon.vue'
import Toast from '../../../ui/Toast/Toast.vue'
import type { Look } from '../looks'
import { theme } from '../presets'

defineProps<{ look: Look }>()
const route = useRoute()
const { locale } = useI18n()
const german = computed(() => locale.value === 'de')
const nav = computed<NavItem[]>(() => [
  { label: german.value ? 'Übersicht' : 'Overview', icon: 'house', to: { name: 'home' } },
  { label: german.value ? 'Kunden' : 'Customers', icon: 'users', to: { name: 'customers.list' } },
  { label: german.value ? 'Bestellungen' : 'Orders', icon: 'list', to: { name: 'orders.list' }, count: 3 },
  { label: german.value ? 'Einstellungen' : 'Settings', icon: 'settings', to: { name: 'settings' } },
])
const dark = computed(() => theme.value === 'dark' || (theme.value === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches))
function language(): void {
  locale.value = german.value ? 'en' : 'de'
  document.documentElement.lang = locale.value
  localStorage.setItem('demo.locale', locale.value)
}
const looksPage = `${import.meta.env.BASE_URL}looks`
</script>

<template>
  <RouterView v-if="route.meta['public']" />
  <AppShell v-else title="Acme" :nav="nav" :layout="look.shell">
    <template #actions>
      <Button variant="ghost" :label="dark ? 'Light theme' : 'Dark theme'" @click="theme = dark ? 'light' : 'dark'"><template #icon><Icon :name="dark ? 'sun' : 'moon'" /></template></Button>
      <Button variant="ghost" :aria-label="german ? 'Switch to English' : 'Auf Deutsch umschalten'" @click="language">{{ german ? 'EN' : 'DE' }}</Button>
      <Button variant="ghost" label="Sign out" :to="{ name: 'auth.login' }"><template #icon><Icon name="log-out" /></template></Button>
      <Button variant="ghost" :label="`Back to all looks (this is ${look.preset})`" :href="looksPage"><template #icon><Icon name="layout-grid" /></template></Button>
    </template>
    <RouterView />
  </AppShell>
  <Toast />
</template>

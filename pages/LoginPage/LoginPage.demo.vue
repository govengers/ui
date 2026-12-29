<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api/runtime'
import roastery from '@/pictures/roastery.webp'
import BrandPanel from '../../ui/BrandPanel/BrandPanel.vue'
import LoginPage from './LoginPage.vue'
import type { LoginAnswer, LoginCredentials, LoginProvider } from '../../ui/blocks/LoginForm/LoginForm.vue'

/** What the roastery itself says, in the language chosen at the foot. `help` stands on the panel beside the form, and under the form where the brand is a strip. */
const said = {
  en: { orders: 'Orders', line: 'Orders, stock and invoices of the roastery.', help: 'Trouble signing in? The office is there from 7:30, extension\u00a012.', wrong: 'This is not your current password.' },
  de: { orders: 'Bestellungen', line: 'Bestellungen, Bestand und Rechnungen der Rösterei.', help: 'Probleme beim Anmelden? Das Büro ist ab 7:30 Uhr da, Durchwahl\u00a012.', wrong: 'Das ist nicht dein aktuelles Passwort.' },
}
const { locale } = useI18n({ useScope: 'global' })
const german = computed(() => new Intl.Locale(locale.value).language === 'de')
const words = computed(() => said[german.value ? 'de' : 'en'])
const signedIn = ref<string>()
const wait = () => new Promise((resolve) => setTimeout(resolve, 400))

const refused = (code: string): Error => Object.assign(new Error(code), { code })
const providers: LoginProvider[] = [{ name: 'oidc', label: 'Kranich Rösterei', href: '/auth/oidc/kranich', icon: 'building-complex' }]

/** The demo's login: ada / secret signs in, bo / secret is asked for 123456, the rest fails. */
async function login(credentials: LoginCredentials): Promise<LoginAnswer | void> {
  await wait()
  if (credentials.identifier === 'bo' && credentials.password === 'secret') {
    if (credentials.code === undefined) return { challenge: 'totp' }
    if (credentials.code !== '123456') throw refused('invalid_totp_code')
  } else if (credentials.identifier !== 'ada' || credentials.password !== 'secret') {
    throw refused('invalid_credentials')
  }
  signedIn.value = credentials.identifier
}

/** The demo's change: the current password is "secret"; anything else is refused at its field. */
async function change(passwords: { currentPassword: string; newPassword: string }): Promise<void> {
  await wait()
  if (passwords.currentPassword !== 'secret') {
    throw new ApiError(422, { code: 'invalid_request', message: 'invalid request', fields: { currentPassword: words.value.wrong } })
  }
}

/** Sends nothing: the answer is the same for every address. */
const reset = wait as unknown as (email: string) => Promise<void>

// Pages of the application the example was cut from: the site says where such a link leads.
const [forgot, imprint] = [{ path: '/forgot-password' }, { path: '/imprint' }]
const links = { loginRoute: '/login', home: '/orders', imprint, version: '1.4.0', name: 'Kranich Rösterei' }
const router = useRouter()
/** A provider is no page of the application but a plain link that leaves it: here it goes no further, and is named like the others. */
function leave(event: MouseEvent): void {
  const provider = (event.target as Element).closest('a[data-provider]')
  if (!provider) return
  event.preventDefault()
  // As after the way back: its Button waits no longer.
  window.dispatchEvent(new Event('pageshow'))
  void router.push(provider.getAttribute('href')!)
}
</script>

<template>
  <section>
    <h2>Back to the page somebody wanted</h2>
    <div class="frame split" @click="leave">
      <LoginPage name="Kranich Rösterei" :next="words.orders" :login="login" :providers="providers" :forgot="forgot" :imprint="imprint" version="1.4.0">
        <template #aside="{ shape }"><BrandPanel :shape="shape" :image="roastery" name="Kranich Rösterei" :line="words.line" :note="shape === 'panel' ? words.help : undefined" /></template>
        <template #after><p class="help">{{ words.help }}</p></template>
      </LoginPage>
    </div>
    <p class="note" role="status">
      <template v-if="signedIn">{{ german ? 'Angemeldet als' : 'Signed in as' }} {{ signedIn }}.</template>
      <template v-else-if="german">Mit <code>ada</code> und <code>secret</code> geht es hinein; <code>bo</code> wird nach einem Code gefragt, <code>123456</code>.</template>
      <template v-else>Try <code>ada</code> with <code>secret</code>; <code>bo</code> is asked for a code, <code>123456</code>.</template>
    </p>
  </section>
  <section>
    <h2>On its own, after a session that ended</h2>
    <div class="frame split"><LoginPage v-bind="links" ended :login="login" :initial="{ identifier: 'ada' }" :forgot="forgot" /></div>
  </section>
  <section>
    <h2>A link for a new password</h2>
    <div class="frame"><LoginPage v-bind="links" state="forgotPassword" :login="login" :reset="reset" /></div>
  </section>
  <section>
    <h2>Change the password</h2>
    <div class="frame"><LoginPage v-bind="links" state="changePassword" :login="login" :change="change" /></div>
    <p class="note">{{ german ? 'Das aktuelle ist' : 'The current one is' }} <code>secret</code>.</p>
  </section>
  <section>
    <h2>Signed out</h2>
    <div class="frame"><LoginPage v-bind="links" state="loggedOut" :login="login" /></div>
  </section>
</template>

<style scoped>
.help { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@container login-page (min-width: 56rem) { .help { display: none; } }
/* DemoPage spaces every demo <section>; a Card rendered as a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
.frame { --ui-shell-h: 0px; }
.split { --ui-shell-h: 40rem; }
/* A page fills its stage, so the line under it keeps the page's margin by itself. */
.note { padding: var(--ui-space-3) var(--ui-page-p); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>

<script setup lang="ts">
import { ref } from 'vue'
import { ApiError } from '@/api/runtime'
import BrandPanel from '../../ui/BrandPanel/BrandPanel.vue'
import LoginPage from './LoginPage.vue'
import type { LoginAnswer, LoginCredentials, LoginProvider } from '../../ui/blocks/LoginForm/LoginForm.vue'

const signedIn = ref<string>()
const wait = () => new Promise((resolve) => setTimeout(resolve, 400))

const refused = (code: string): Error => Object.assign(new Error(code), { code })
const providers: LoginProvider[] = [{ name: 'oidc', label: 'Kranich Rösterei', href: '#login', icon: 'building-complex' }]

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
    throw new ApiError(422, { code: 'invalid_request', message: 'invalid request', fields: { currentPassword: 'This is not your current password.' } })
  }
}

// "Sign in again" stays on this demo page instead of a route the demo does not have.
const here = { hash: '#login' }
</script>

<template>
  <section id="login">
    <h2>Sign in</h2>
    <div class="frame"><LoginPage :login="login" :change="change" :providers="providers" :login-route="here" :forgot="here" :imprint="here" version="1.4.0"><template #logo><strong>Kranich Rösterei</strong></template></LoginPage></div>
    <p class="note" role="status">
      <template v-if="signedIn">Signed in as {{ signedIn }}.</template>
      <template v-else>Try <code>ada</code> with <code>secret</code>; <code>bo</code> is asked for a code, <code>123456</code>.</template>
    </p>
  </section>
  <section>
    <h2>With the brand beside it, after a session that ended</h2>
    <div class="frame split">
      <LoginPage ended :login="login" :providers="providers" :login-route="here" :forgot="here" version="1.4.0">
        <template #logo><strong>Kranich Rösterei</strong></template>
        <template #aside><BrandPanel name="Kranich Rösterei" line="Orders, stock and invoices of the roastery." note="Trouble signing in? The office is there from 7:30, extension 12." /></template>
      </LoginPage>
    </div>
  </section>
  <section>
    <h2>Signed out</h2>
    <div class="frame"><LoginPage state="loggedOut" :login="login" :change="change" :login-route="here" :imprint="here" version="1.4.0"><template #logo><strong>Kranich Rösterei</strong></template></LoginPage></div>
  </section>
  <section>
    <h2>Change the password</h2>
    <div class="frame"><LoginPage state="changePassword" :login="login" :change="change" :login-route="here" :imprint="here" version="1.4.0"><template #logo><strong>Kranich Rösterei</strong></template></LoginPage></div>
    <p class="note">The current one is <code>secret</code>.</p>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a Card rendered as a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
.frame { --ui-shell-h: 0px; }
.split { --ui-shell-h: 38rem; }
.note { margin-block-start: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>

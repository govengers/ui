<script setup lang="ts">
import { computed, ref } from 'vue'
import { ApiError } from '@/api/runtime'
import { looks } from '@/looks'
import { brandLooks, preset } from '@/presets'
import BrandPanel from '../../ui/BrandPanel/BrandPanel.vue'
import LoginPage from './LoginPage.vue'
import type { LoginAnswer, LoginCredentials, LoginProvider } from '../../ui/blocks/LoginForm/LoginForm.vue'

const signedIn = ref<string>()
const wait = () => new Promise((resolve) => setTimeout(resolve, 400))

const refused = (code: string): Error => Object.assign(new Error(code), { code })
const providers: LoginProvider[] = [{ name: 'oidc', label: 'Company SSO', href: '#login' }]

/** The demo's login: ada / secret signs in, bob / secret is asked for 123456, the rest fails. */
async function login(credentials: LoginCredentials): Promise<LoginAnswer | void> {
  await wait()
  if (credentials.identifier === 'bob' && credentials.password === 'secret') {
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

// The pattern that goes with the preset shown (demo/src/looks.ts).
const pattern = computed(() => [...brandLooks, ...looks].find(look => look.preset === preset.value)?.pattern ?? 'none')

// "Sign in again" stays on this demo page instead of a route the demo does not have.
const here = { hash: '#login' }
</script>

<template>
  <section id="login">
    <h2>Sign in (ada / secret; bob / secret asks for 123456)</h2>
    <p v-if="signedIn" class="note" role="status">Signed in as {{ signedIn }}.</p>
    <div class="frame"><LoginPage :login="login" :change="change" :providers="providers" :login-route="here" version="1.4.0" /></div>
  </section>
  <section>
    <h2>Split, with a BrandPanel in the aside slot (from 64rem)</h2>
    <div class="frame split">
      <LoginPage :login="login" :providers="providers" :login-route="here" version="1.4.0">
        <template #aside><BrandPanel :pattern="pattern"><strong class="ui-display">Acme</strong><p class="line ui-display">Every order, from quote to delivery.</p></BrandPanel></template>
      </LoginPage>
    </div>
  </section>
  <section>
    <h2>Logged out</h2>
    <div class="frame"><LoginPage state="loggedOut" :login="login" :change="change" :login-route="here" version="1.4.0" /></div>
  </section>
  <section>
    <h2>Change password (current password: secret)</h2>
    <div class="frame"><LoginPage state="changePassword" :login="login" :change="change" :login-route="here" version="1.4.0" /></div>
  </section>
</template>

<style scoped>
/* DemoPage spaces every demo <section>; a Card rendered as a section inside the page must not get that margin. */
.frame :deep(section) { margin-bottom: 0; }
.frame { border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
.frame :deep(.ui-app-shell) { min-height: 0; }
.frame :deep(.ui-app-shell__top) { position: static; }
.split :deep(.ui-app-shell) { min-height: 38rem; }
.line { max-width: 14ch; margin-top: auto; font-size: var(--ui-text-3xl); line-height: 1.05; }
.note { margin-bottom: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>

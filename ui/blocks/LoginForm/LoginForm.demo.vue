<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowReactive } from 'vue'
import Icon from '../../Icon/Icon.vue'
import LoginForm, { type LoginAnswer, type LoginCredentials, type LoginProvider } from './LoginForm.vue'

/** Who signed in, in each of the three forms. */
const signedIn = shallowReactive<Record<string, string>>({})
const refused = (code: string): Error => Object.assign(new Error(code), { code, status: 401 })
const providers: LoginProvider[] = [
  { name: 'company', label: 'your company account', href: '#company', icon: 'building-complex' },
  { name: 'github', label: 'GitHub', href: '#github' },
]
/** Nobody stands behind the links of this demo: it says where the browser would be, and comes back from there. */
const places: Record<string, string> = {
  '#company': 'Here the sign-in of your company would open, and lead back signed in.',
  '#github': 'Here GitHub would open, and lead back signed in.',
  '#forgot': 'Here the page for a new password would open.',
  '#account': 'Here the page that asks for an account would open.',
}
const elsewhere = ref<string>()
function arrive(): void {
  if (!places[location.hash]) return
  elsewhere.value = places[location.hash]
  window.history.replaceState(window.history.state, '', location.pathname + location.search)
  window.dispatchEvent(new Event('pageshow'))
}
onMounted(() => window.addEventListener('hashchange', arrive))
onBeforeUnmount(() => window.removeEventListener('hashchange', arrive))

/** ada / secret signs in, bo / secret is asked for 123456 or the backup code abcd-1234, mirela is locked, the rest is wrong. */
const loginOf = (form: string) => async ({ identifier, password, code, backupCode }: LoginCredentials): Promise<LoginAnswer | void> => {
  delete signedIn[form]
  elsewhere.value = undefined
  await new Promise((resolve) => setTimeout(resolve, 500))
  if (identifier === 'mirela') throw refused('account_locked')
  if (!['ada', 'bo'].includes(identifier) || password !== 'secret') throw refused('invalid_credentials')
  if (identifier === 'bo') {
    if (code === undefined) return { challenge: 'totp' }
    if (code !== (backupCode ? 'abcd-1234' : '123456')) throw refused('invalid_totp_code')
  }
  signedIn[form] = identifier
}
</script>

<template>
  <section>
    <h2>Sign in</h2>
    <LoginForm :login="loginOf('all')" title="Sign in to Ostermoor Coffee" :providers="providers" forgot="#forgot">
      <template #logo><svg class="logo" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" /><path class="bean" d="M10.5 3.5C5 6 11 10 5.5 12.5" /></svg></template>
      <template #provider-icon="{ provider }">
        <svg v-if="provider.name === 'github'" class="mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" /></svg>
        <Icon v-else-if="provider.icon" :name="provider.icon" />
      </template>
      <template #footer><a href="#account">Ask for an account</a></template>
    </LoginForm>
    <p class="note" role="status">
      <template v-if="elsewhere">{{ elsewhere }}</template>
      <template v-else-if="signedIn['all']">Signed in as {{ signedIn['all'] }}.</template>
      <template v-else>Try <code>ada</code> with <code>secret</code>. <code>bo</code> is asked for a code (<code>123456</code>, or the backup code <code>abcd-1234</code>), <code>mirela</code> is locked.</template>
    </p>
  </section>
  <section>
    <h2>One way in for everybody, the password on request</h2>
    <LoginForm :login="loginOf('sso')" :providers="providers.slice(0, 1)" layout="sso" notice="You were signed out after 8 hours. Sign in again to go on where you were." />
    <p v-if="elsewhere || signedIn['sso']" class="note">{{ elsewhere ?? `Signed in as ${signedIn['sso']}.` }}</p>
  </section>
  <section>
    <h2>Only a password</h2>
    <LoginForm :login="loginOf('only')" title="Sign in to the roastery" />
    <p v-if="signedIn['only']" class="note" role="status">Signed in as {{ signedIn['only'] }}.</p>
  </section>
</template>

<style scoped>
.ui-login-form, .note { margin-inline: auto; }
.note { margin-block-start: var(--ui-space-4); width: 26rem; max-width: 100%; color: var(--ui-muted); font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.logo { display: block; width: 2.25rem; height: 2.25rem; margin: -0.125rem; fill: currentColor; }
.mark { flex: none; width: var(--ui-icon-md); height: var(--ui-icon-md); fill: currentColor; }
.bean { fill: none; stroke: var(--ui-surface); stroke-width: 1.5; }
</style>

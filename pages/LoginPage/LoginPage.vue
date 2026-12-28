<script setup lang="ts">
// LoginPage recipe (login-and-session): the three auth screens on a bare AppShell, outside
// livewire. `login` and `change` come from the app's auth module (they end and rebuild the pair,
// then navigate); the page shows their errors. One file, `state` picks the screen; without
// `change` there is no change-password screen.
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import AppShell from '../../ui/AppShell/AppShell.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import { useSubmit } from '../../ui/submit'
import LoginForm, { type LoginAnswer, type LoginCredentials, type LoginProvider } from '../../ui/blocks/LoginForm/LoginForm.vue'
import { messages } from './messages'

const props = withDefaults(defineProps<{
  state?: 'login' | 'loggedOut' | 'changePassword' | undefined
  /** Signs in (see LoginForm): answers { challenge: 'totp' } for the code step, throws an Error whose message is shown. */
  login: (credentials: LoginCredentials) => Promise<LoginAnswer | void>
  /** The redirect logins (OIDC, GitHub), hrefs from session.loginHref. */
  providers?: readonly LoginProvider[] | undefined
  /** `sso`: the providers first, the password form behind a link. */
  layout?: 'password' | 'sso' | undefined
  /** Changes the password: throws an ApiError with fields (shown at the Fields) or an Error. None: no such screen, `changePassword` shows the sign-in. */
  change?: ((passwords: { currentPassword: string; newPassword: string }) => Promise<void>) | undefined
  /** Where "Sign in again" goes. */
  loginRoute?: RouteLocationRaw | undefined
  /** Where "Forgot password?" and "Imprint" lead: an address, or a route as an object. Without one there is no such link. */
  forgot?: RouteLocationRaw | undefined
  imprint?: RouteLocationRaw | undefined
  /** The session ended by itself: the sign-in says why somebody stands here. */
  ended?: boolean | undefined
  /** The app's version, shown under the card. */
  version?: string | undefined
}>(), { state: 'login', providers: () => [], layout: 'password', loginRoute: () => ({ name: 'auth.login' }) })

defineSlots<{
  /** The app's logo in the top bar; the app name by default. */
  logo?(): unknown
  /** Under the sign-in form: DevLogin in development builds (its card shows the guard). */
  after?(): unknown
  /** Fills the half beside the form on wide screens (a BrandPanel); phones and tablets show the top bar instead. */
  aside?(): unknown
}>()

const { t } = useI18n({ useScope: 'global', messages })

const shown = computed(() => (props.state === 'changePassword' && props.change === undefined ? 'login' : props.state))
const page = computed(() => ({ login: 'auth.login', loggedOut: 'auth.loggedOut', changePassword: 'auth.changePassword' })[shown.value])
const heading = computed(() => ({
  login: t('auth.login.heading', { app: t('auth.app') }),
  loggedOut: t('auth.loggedOut.heading'),
  changePassword: t('auth.changePassword.heading'),
})[shown.value])

// Change password: never prefilled; the repeat is checked here, the rest by the server.
const passwords = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' })
const changed = ref(false)
const changeForm = useTemplateRef<HTMLFormElement>('changeForm')
const { form, busy, done, error, errors } = useSubmit(async () => {
  if (passwords.newPassword !== passwords.confirmPassword) {
    throw Object.assign(new Error('mismatch'), { fields: { confirmPassword: t('auth.changePassword.mismatch') } })
  }
  await props.change?.({ currentPassword: passwords.currentPassword, newPassword: passwords.newPassword })
  Object.assign(passwords, { currentPassword: '', newPassword: '', confirmPassword: '' })
  // The browser forgets with it that somebody typed here: emptied, the fields would count as wrong.
  changeForm.value?.reset()
  changed.value = true
})
watch(busy, (runs) => { if (runs) changed.value = false })
</script>

<template>
  <AppShell bare :title="t('auth.app')" :nav="[]" :class="{ 'login-page--split': $slots.aside }">
    <div v-if="$slots.aside" class="login-page__aside"><slot name="aside" /></div>
    <Page :data-page="page" width="content">
      <!-- The h1 for assistive technology; the card's title says the same on screen. -->
      <PageHeader :title="heading" class="ui-visually-hidden" />
      <div class="login-page__column">
        <LoginForm v-if="shown === 'login'" :login="login" :providers="providers" :layout="layout" :forgot="forgot" :notice="ended ? t('auth.login.ended') : undefined" autofocus />
        <slot v-if="shown === 'login'" name="after" />

        <Card v-else-if="shown === 'loggedOut'" :title="t('auth.loggedOut.title')" as="section">
          <div class="login-page__stack">
            <p>{{ t('auth.loggedOut.text') }}</p>
            <Button variant="primary" block :to="loginRoute">{{ t('auth.loggedOut.again') }}</Button>
          </div>
        </Card>

        <form v-else ref="changeForm" method="post" v-bind="form">
          <Card :title="t('auth.changePassword.title')" as="section">
            <div class="login-page__stack">
              <Field :label="t('auth.changePassword.currentPassword')" :error="errors.currentPassword">
                <Input v-model="passwords.currentPassword" type="password" name="currentPassword" required autocomplete="current-password" />
              </Field>
              <Field :label="t('auth.changePassword.newPassword')" :hint="t('auth.changePassword.newPasswordHint')" :error="errors.newPassword">
                <Input v-model="passwords.newPassword" type="password" name="newPassword" required autocomplete="new-password" minlength="12" />
              </Field>
              <Field :label="t('auth.changePassword.confirmPassword')" :error="errors.confirmPassword">
                <Input v-model="passwords.confirmPassword" type="password" name="confirmPassword" required autocomplete="new-password" />
              </Field>
              <Button type="submit" variant="primary" block data-action="changePassword" :loading="busy" :done="done">{{ t('auth.changePassword.submit') }}</Button>
              <Banner v-if="error" variant="danger">{{ error }}</Banner>
              <Banner v-else-if="changed" variant="success">{{ t('auth.changePassword.changed') }}</Banner>
            </div>
          </Card>
        </form>

        <footer v-if="imprint || version" class="login-page__footer">
          <a v-if="typeof imprint === 'string'" :href="imprint">{{ t('auth.imprint') }}</a>
          <RouterLink v-else-if="imprint" :to="imprint">{{ t('auth.imprint') }}</RouterLink>
          <span v-if="version">{{ t('auth.version', { version }) }}</span>
        </footer>
      </div>
    </Page>
    <template v-if="$slots.logo" #brand><slot name="logo" /></template>
  </AppShell>
</template>

<style scoped>
.login-page__column { display: grid; grid-template-columns: minmax(0, 26rem); justify-content: center; gap: var(--ui-space-4); }
/* With an aside (D126) the panel carries the brand, so the top bar and its row go; below 64rem the
   panel goes and the bar is back, so the brand shows once at every width. */
.login-page__aside { display: none; }
@media (min-width: 64.0625rem) {
  .login-page--split { --ui-topbar-h: 0rem; }
  .login-page--split :deep(.ui-app-shell__top) { display: none; }
  .login-page--split :deep(.ui-app-shell__main) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; }
  .login-page__aside { display: block; align-self: stretch; }
}
.login-page__stack { display: grid; gap: var(--ui-space-4); }
.login-page__footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 var(--ui-space-4); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.login-page__footer a { display: inline-flex; align-items: center; color: inherit; }
@media (pointer: coarse) {
  .login-page__footer a { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); }
}
</style>

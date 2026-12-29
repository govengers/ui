<script setup lang="ts">
// LoginPage recipe (login-and-session): the screens of an application nobody is signed in to, outside its
// shell and outside livewire. One file, `state` picks the screen; a screen whose call is missing is not
// there. `login`, `reset` and `change` come from the app's auth module, which also navigates.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import LoginForm, { type LoginAnswer, type LoginCredentials, type LoginProvider } from '../../ui/blocks/LoginForm/LoginForm.vue'
import ChangePassword from './ChangePassword.vue'
import ForgotPassword from './ForgotPassword.vue'
import { messages } from './messages'

export type LoginState = 'login' | 'loggedOut' | 'forgotPassword' | 'changePassword'

const props = withDefaults(defineProps<{
  state?: LoginState | undefined
  /** The application's name, over the form and in the heading; `auth.app` by default. */
  name?: string | undefined
  /** Signs in (see LoginForm): answers { challenge: 'totp' } for the code step, throws an Error whose message is shown. */
  login: (credentials: LoginCredentials) => Promise<LoginAnswer | void>
  /** The redirect logins (OIDC, GitHub), hrefs from session.loginHref. */
  providers?: readonly LoginProvider[] | undefined
  /** `sso`: the providers first, the password form behind a link. */
  layout?: 'password' | 'sso' | undefined
  /** Stands in the fields already: the name of the last visit, the account of a sample. */
  initial?: Partial<LoginCredentials> | undefined
  /** Under the title: why somebody stands here, in place of the sentences of `ended` and `next`. */
  notice?: string | undefined
  /** The session ended by itself: the sign-in says so. */
  ended?: boolean | undefined
  /** The name of the page somebody wanted ("Orders"): the sign-in says that it leads there. */
  next?: string | undefined
  /** Sends a link that sets a new password. None: no such screen, `forgotPassword` shows the sign-in. */
  reset?: ((email: string) => Promise<void>) | undefined
  /** Changes the password: throws an ApiError with fields (shown at the Fields) or an Error. None: no such screen. */
  change?: ((passwords: { currentPassword: string; newPassword: string }) => Promise<void>) | undefined
  /** Where "Sign in again" and "Back to sign-in" go. */
  loginRoute?: RouteLocationRaw | undefined
  /** Where "Continue" goes once the password is changed. */
  home?: RouteLocationRaw | undefined
  /** Where "Forgot password?" and "Imprint" lead: an address, or a route as an object. Without one there is no such link. */
  forgot?: RouteLocationRaw | undefined
  imprint?: RouteLocationRaw | undefined
  /** The app's version at the foot, and where it leads: the release notes. */
  version?: string | undefined
  changelog?: RouteLocationRaw | undefined
}>(), { state: 'login', providers: () => [], layout: 'password', loginRoute: () => ({ name: 'auth.login' }), home: '/' })

const slots = defineSlots<{
  /** The app's logo over the form, in place of its name. With an `aside` that carries it. */
  logo?(): unknown
  /** Under the card, in every state: DevLogin in development builds (its card shows the guard). */
  after?(): unknown
  /** Beside the form, or over it where the page is narrow: a BrandPanel with this `shape`. */
  aside?(scope: { shape: 'panel' | 'band' }): unknown
}>()

const { t, locale } = useI18n({ useScope: 'global', messages })
/** REPLACE: the languages of your application, each in its own words. One is no choice. */
const languages = [{ value: 'en', label: 'English' }, { value: 'de', label: 'Deutsch' }] as const

const app = computed(() => props.name ?? t('auth.app'))
const shown = computed(() => ((props.state === 'changePassword' && !props.change) || (props.state === 'forgotPassword' && !props.reset) ? 'login' : props.state))
const heading = computed(() => (shown.value === 'login' ? t('auth.login.heading', { app: app.value }) : t(`auth.${shown.value}.title`)))
const why = computed(() => {
  if (props.notice) return props.notice
  if (props.ended) return props.next ? t('auth.login.endedNext', { page: props.next }) : t('auth.login.ended')
  return props.next ? t('auth.login.next', { page: props.next }) : undefined
})
/** The legal and technical links at the foot, those that lead somewhere. */
const foot = computed(() => [
  { key: 'imprint', label: t('auth.imprint'), to: props.imprint },
  { key: 'version', label: props.version && t('auth.version', { version: props.version }), to: props.changelog },
].filter(({ key, label, to }) => label && (to || key === 'version')))
</script>

<template>
  <div class="login-page" :data-split="slots.aside ? '' : undefined">
    <div class="login-page__halves">
      <template v-if="slots.aside">
        <div class="login-page__band"><slot name="aside" shape="band" /></div>
        <div class="login-page__panel"><slot name="aside" shape="panel" /></div>
      </template>
      <main class="login-page__main">
        <Page :data-page="`auth.${shown}`" class="login-page__page">
          <!-- The h1 for assistive technology; the title in the card says the same on screen. -->
          <PageHeader :title="heading" class="ui-visually-hidden" />
          <div v-if="!slots.aside" class="login-page__name ui-display"><slot name="logo">{{ app }}</slot></div>
          <LoginForm v-if="shown === 'login'" :login="login" :providers="providers" :layout="layout" :forgot="forgot" :initial="initial" :notice="why" autofocus />
          <Card v-else-if="shown === 'loggedOut'" :title="t('auth.loggedOut.title')" :description="t('auth.loggedOut.text')" as="section">
            <Button variant="primary" block :to="loginRoute">{{ t('auth.loggedOut.again') }}</Button>
          </Card>
          <ForgotPassword v-else-if="shown === 'forgotPassword' && reset" :reset="reset" :login-route="loginRoute" :initial="initial?.identifier" />
          <ChangePassword v-else-if="change" :change="change" :home="home" />
          <slot name="after" />
        </Page>
        <footer class="login-page__foot">
          <template v-for="{ key, label, to } in foot" :key="key">
            <a v-if="typeof to === 'string'" :href="to">{{ label }}</a>
            <RouterLink v-else-if="to" :to="to">{{ label }}</RouterLink>
            <span v-else>{{ label }}</span>
          </template>
          <span class="login-page__languages">
            <!-- By its place: the button that was pressed stays, and the focus with it. -->
            <button v-for="({ value, label }, index) in languages.filter(({ value }) => value !== new Intl.Locale(locale).language)" :key="index" type="button" :lang="value" @click="locale = value">{{ label }}</button>
          </span>
        </footer>
      </main>
    </div>
  </div>
</template>

<style scoped>
.login-page { --_h: var(--ui-shell-h, 100dvh); container: login-page / inline-size; background: var(--ui-bg); color: var(--ui-ink); }
.login-page__halves { display: grid; grid-template-rows: auto minmax(0, 1fr); min-height: var(--_h); }
.login-page__panel { display: none; }
/* In a look whose panels stand off the edges of the screen, the brand's does, too. */
.login-page__halves > :is(.login-page__band, .login-page__panel) { padding: var(--ui-sheet-inset); & > :deep(.ui-brand-panel) { border-radius: min(var(--ui-radius-card), 9 * var(--ui-sheet-inset)); } }
/* The one card here is no pane beside others, also in a look whose blocks touch. */
.login-page__main { --ui-page-blocks: apart; display: flex; flex-direction: column; grid-row: 2; min-width: 0; padding-block-end: env(safe-area-inset-bottom, 0px); }
/* Nothing stands over the form there that a rule could part from it. */
.login-page[data-split] .login-page__main { --ui-card-rule: transparent; }
/* Page has a width of its own, and says so twice. */
.login-page .login-page__main > .login-page__page { max-width: calc(26rem + 2 * var(--ui-page-p)); padding-block-start: var(--_top, var(--ui-space-6)); gap: var(--ui-space-4); }
/* Every screen has its title as large as the sign-in has. */
.login-page__main :deep(.ui-card__title) { font-size: var(--ui-text-xl); }
.login-page__name { font-size: var(--ui-text-lg); overflow-wrap: anywhere; }

/* A little over the middle, from the top: a card that grows moves nothing in it. */
@container (min-width: 40rem) {
  .login-page:not([data-split]) .login-page__main { --_top: max(var(--ui-space-8), (var(--_h) - 32rem) * 0.4); }
}
/* Under the strip of the brand its edge is the line over the form, also in a look that rules off its sections. */
@container (max-width: 55.99rem) {
  .login-page[data-split] .login-page__main { --ui-card-lead: 0px; }
}
@container (min-width: 56rem) {
  .login-page[data-split] .login-page__halves { grid-template: minmax(0, 1fr) / var(--ui-sign-in-columns); }
  .login-page__band { display: none; }
  .login-page__panel { display: block; grid-row: 1; }
  .login-page[data-split] .login-page__main { grid-row: 1; grid-column: 2; }
  .login-page[data-split] .login-page__main { --_top: max(var(--ui-space-8), (var(--_h) - 29rem) * 0.4); }
}

/* In a look whose blocks touch the sign-in is a pane itself: no box in it, and its words stand on the edge of what is below them.
   Asked of the page by its name, because what holds the card is set apart. */
@container login-page style(--ui-page-blocks: touch) {
  /* The form of the sign-in is the card, the other screens have theirs in a box. */
  .login-page .login-page__page > :deep(.ui-card), .login-page .login-page__page > :deep(div > .ui-card) { --ui-card-box: 0; --ui-card-rule: transparent; }
  .login-page .login-page__foot { background: none; }
}

/* Small print, but a finger's height. A strip over the whole width, so that a look can give it a ground; its text keeps the
   edges of the card. */
.login-page__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--ui-space-5); margin-block-start: auto; padding: var(--ui-space-4) max(var(--ui-page-p), (100% - 26rem) / 2); background: var(--ui-strip); font-size: var(--ui-text-xs); }
.login-page__foot > * { color-scheme: var(--ui-strip-scheme); color: var(--ui-muted); }
.login-page__languages { display: flex; gap: var(--ui-space-4); margin-inline-start: auto; }
.login-page__foot :is(a, button) { display: inline-flex; align-items: center; min-height: var(--ui-space-6); padding: 0; border: 0; border-radius: var(--ui-radius-sm); background-color: transparent; font: inherit; text-decoration: underline; text-decoration-color: color-mix(in srgb, currentcolor 45%, transparent); text-underline-offset: 0.2em; cursor: pointer; }
.login-page__foot button { color: inherit; }
.login-page__foot :is(a, button):focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (hover: hover) { .login-page__foot :is(a, button):hover { color: var(--ui-ink); text-decoration-color: currentcolor; } }
@media (pointer: coarse) { .login-page__foot :is(a, button) { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); } }
</style>

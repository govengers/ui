<script lang="ts">
export type { LoginAnswer, LoginCredentials, LoginProvider } from './login'
</script>

<script setup lang="ts">
// LoginForm: the redirect providers (OIDC, GitHub) first, then user name or email and password, then the
// code of the second factor as a step of its own. Outside livewire: a pair belongs to an identity, which
// only exists after the login. The page passes `login` (session.login wrapped with the navigation, D57).
// What is wrong with the password stands in the line under it, whose room is there from the start, beside
// the way out; the rest stands under the button. So no answer moves anything away from the pointer.
import { computed, nextTick, onMounted, onScopeDispose, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Card from '../../Card/Card.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import { useSubmit } from '../../submit'
import LoginCode from './LoginCode.vue'
import { isAboutAccount, lastProvider, refusalOf, rememberProvider, sentence, type LoginAnswer, type LoginCredentials, type LoginProvider } from './login'

const props = withDefaults(defineProps<{
  login: (credentials: LoginCredentials) => Promise<LoginAnswer | void>
  title?: string | undefined
  /** Why somebody stands here: "You were signed out after 8 hours." */
  notice?: string | undefined
  providers?: readonly LoginProvider[] | undefined
  /** `sso`: only the providers, the password form behind a Button. */
  layout?: 'password' | 'sso' | undefined
  /** Where "Forgot password?" leads: an address, or a route as an object. Without it there is no such link. */
  forgot?: RouteLocationRaw | undefined
  /** Stands in the fields already: the name of the last visit, the account of a sample. */
  initial?: Partial<Pick<LoginCredentials, 'identifier' | 'password'>> | undefined
  /** The focus goes to the first empty field: for a page that is only this form. Not on a touch screen. */
  autofocus?: boolean | undefined
}>(), { providers: () => [], layout: 'password' })

const slots = defineSlots<{
  /** Above the title: the application's logo. */
  logo?(): unknown
  /** The mark of a provider, in place of its `icon`. */
  'provider-icon'?(scope: { provider: LoginProvider }): unknown
  /** Under the form: links (create an account). */
  footer?(): unknown
}>()

const { t } = useI18n()
const id = useId()
const identifier = ref(props.initial?.identifier ?? '')
const password = ref(props.initial?.password ?? '')
const code = ref('')
const backup = ref(false)
const step = ref<'credentials' | 'code'>('credentials')
const digits = ref(6)
/** Which way the step on the screen came; the first one stands there. */
const turn = ref<'next' | 'back'>()
/** Asked for with the Button, or somebody is typing in it already when the providers come. */
const revealed = ref(false)
const passwordShown = computed(() => revealed.value || props.layout === 'password' || props.providers.length === 0)
watch(passwordShown, (still) => { if (!still && formElement.value?.contains(document.activeElement)) revealed.value = true }, { flush: 'sync' })
const formElement = useTemplateRef<HTMLFormElement>('formElement')
const identifierInput = useTemplateRef<InstanceType<typeof Input>>('identifierInput')
const passwordInput = useTemplateRef<InstanceType<typeof Input>>('passwordInput')
const codeStep = useTemplateRef<InstanceType<typeof LoginCode>>('codeStep')

const { form, busy, done, error, errors, clear } = useSubmit(async () => {
  // Some password managers write into the field without telling anybody.
  identifier.value = (identifierInput.value?.input?.value ?? identifier.value).trim()
  password.value = passwordInput.value?.input?.value ?? password.value
  const credentials: LoginCredentials = { identifier: identifier.value, password: password.value }
  if (step.value === 'code') Object.assign(credentials, { code: code.value, backupCode: backup.value })
  let answer: LoginAnswer | void
  try {
    answer = await props.login(credentials)
  } catch (failure) {
    // Another name stands there by now: what is wrong with the last one is not said of this one.
    if (step.value === 'credentials' && identifier.value.trim() !== credentials.identifier && isAboutAccount(failure)) throw new DOMException('not asked any more', 'AbortError')
    if (step.value === 'code' && (failure as { code?: unknown } | null)?.code === 'no_pending_login') await go('credentials')
    throw refusalOf(failure, t, credentials.backupCode)
  }
  if (answer?.challenge === 'totp' && step.value === 'credentials') {
    // The code is for who was sent, whatever was typed while the answer was on its way.
    identifier.value = credentials.identifier
    password.value = credentials.password
    digits.value = answer.digits ?? 6
    return go('code')
  }
  // Enrolment is the app's screen; its `login` navigates there, this is the fallback sentence.
  if (answer?.challenge === 'totp_setup') throw sentence(t('ui.totpSetupRequired'))
  rememberProvider(null)
  through.value = true
})
/** Signed in: the tick on the Button is for that, not for a password that leads on to the code. */
const through = ref(false)

async function go(next: 'credentials' | 'code'): Promise<void> {
  turn.value = next === 'code' ? 'next' : 'back'
  step.value = next
  code.value = ''
  backup.value = false
  if (next === 'code') return
  // Back means somebody else, or from the start: the password of the last try is no use to either.
  password.value = ''
  await nextTick()
  identifierInput.value?.focus()
  identifierInput.value?.select()
}
function back(): void {
  forget()
  void go('credentials')
}
function switchCode(): void {
  forget()
  code.value = ''
  backup.value = !backup.value
}

// A refusal stays in its place until the next answer is there, also when something else is typed meanwhile:
// gone and back again it would move the Button twice. What was refused is selected, so that typing replaces it.
const nothing = { identifier: '', password: '', code: '', form: '' }
const refusal = shallowRef(nothing)
const shown = computed(() => {
  const found = !busy.value && (Object.keys(errors).length > 0 || error.value !== '')
  return found ? { ...nothing, ...errors, form: error.value } : refusal.value
})
/** The same sentence a second time changes nothing on the page: it is read out once more. */
const again = ref('')
watch(busy, (runs) => {
  if (runs) return void (again.value = '')
  const before = refusal.value
  refusal.value = { ...nothing, ...errors, form: error.value }
  const { password: wrong, code: refused, form: other } = refusal.value
  if (JSON.stringify(before) === JSON.stringify(refusal.value)) again.value = wrong || refused || other
  if (wrong || refused) setTimeout(() => (passwordInput.value ?? codeStep.value)?.select())
})
// Found before anything was sent: the last answer is no longer the news.
watch(() => Object.keys(errors).length, (count) => { if (count > 0 && !busy.value) refusal.value = nothing }, { flush: 'sync' })
function forget(): void {
  clear()
  refusal.value = nothing
}
// What was said, "locked" or "wrong", was about somebody else.
watch(identifier, () => { if (!busy.value && refusal.value !== nothing) forget() }, { flush: 'sync' })

// ---- The way out to a provider takes a moment: the pressed one says so, the others wait, and so does the password. One way in at a time ----
const leaving = ref<string>()
const last = ref(lastProvider())
const settle = (): void => void (leaving.value = undefined)
let patience: ReturnType<typeof setTimeout> | undefined
function leave(provider: LoginProvider, event: MouseEvent): void {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
  leaving.value = provider.name
  rememberProvider(provider.name)
  clearTimeout(patience)
  // Stopped, or it never answered: the way is open again.
  patience = setTimeout(settle, 10_000)
}
// Back from the provider the page may come out of the browser's memory as it was left.
onMounted(() => window.addEventListener('pageshow', settle))
onScopeDispose(() => {
  clearTimeout(patience)
  window.removeEventListener('pageshow', settle)
})

/** The next page asks for the address: it gets what was typed here, in the state of the visit and not in the address of the page. */
const forgotten = computed<RouteLocationRaw>(() => (typeof props.forgot === 'object' ? { ...props.forgot, state: { identifier: identifier.value.trim() } } : props.forgot ?? ''))

async function showPassword(): Promise<void> {
  revealed.value = true
  await nextTick()
  identifierInput.value?.focus()
}
onMounted(() => {
  // Somebody is already somewhere else on the page, or a keyboard would come up over the card.
  if (!props.autofocus || document.activeElement !== document.body || matchMedia('(pointer: coarse)').matches) return
  const first = identifierInput.value?.input
  ;(first?.value ? passwordInput.value?.input : first)?.focus({ preventScroll: true })
})
const heading = computed(() => (step.value === 'code' ? t('ui.loginCode') : props.title ?? t('ui.signIn')))
</script>

<template>
  <Card class="ui-login-form" as="section" :aria-labelledby="id">
    <template #header>
      <div v-if="slots.logo" class="ui-login-form__logo"><slot name="logo" /></div>
      <h2 :id="id" class="ui-login-form__title">{{ heading }}</h2>
      <p v-if="notice && step === 'credentials'" class="ui-login-form__notice">{{ notice }}</p>
    </template>
    <div class="ui-login-form__way">
      <div :key="step" class="ui-login-form__step ui-turn" :data-turn="turn">
        <div v-if="step === 'credentials' && providers.length > 0" class="ui-login-form__providers">
          <Button
            v-for="(provider, at) in providers"
            :key="provider.name"
            block
            :variant="at === 0 && !passwordShown ? 'primary' : 'secondary'"
            :href="provider.href"
            :loading="leaving === provider.name"
            :disabled="busy || (leaving !== undefined && leaving !== provider.name)"
            data-action="loginSso"
            :data-provider="provider.name"
            @click="leave(provider, $event)"
          >
            <template v-if="slots['provider-icon'] || provider.icon" #icon><slot name="provider-icon" :provider="provider"><Icon v-if="provider.icon" :name="provider.icon" /></slot></template>
            {{ t('ui.signInWith', { provider: provider.label }) }}
            <template v-if="last === provider.name && (providers.length > 1 || passwordShown)" #trailing><span class="ui-login-form__last">{{ t('ui.loginLast') }}</span></template>
          </Button>
          <Button v-if="!passwordShown" variant="ghost" block @click="showPassword">{{ t('ui.usePassword') }}</Button>
          <p v-else class="ui-login-form__or">{{ t('ui.orSignInWith') }}</p>
        </div>
        <!-- post: what is typed never ends up in the address, also when no script runs. -->
        <form v-if="passwordShown" ref="formElement" class="ui-login-form__form" method="post" v-bind="form">
          <template v-if="step === 'credentials'">
            <!-- Whoever is signed in is the one whose name stands there: it waits with the Button. -->
            <Field :label="t('ui.identifier')" :error="shown.identifier">
              <Input ref="identifierInput" v-model="identifier" name="identifier" required autocomplete="username" autocapitalize="none" spellcheck="false" enterkeyhint="next" :readonly="busy" />
            </Field>
            <Field class="ui-login-form__password" :label="t('ui.password')" :error="shown.password">
              <Input ref="passwordInput" v-model="password" type="password" name="password" required autocomplete="current-password" enterkeyhint="go" :readonly="busy" />
              <template v-if="forgot" #aside>
                <a v-if="typeof forgot === 'string'" :href="forgot">{{ t('ui.loginForgot') }}</a>
                <RouterLink v-else :to="forgotten">{{ t('ui.loginForgot') }}</RouterLink>
              </template>
            </Field>
          </template>
          <LoginCode v-else ref="codeStep" v-model="code" v-model:backup="backup" :identifier="identifier" :digits="digits" :busy="busy" :error="shown.code" @back="back" @complete="formElement?.requestSubmit()" />
          <Button type="submit" variant="primary" block data-action="login" :loading="busy" :disabled="leaving !== undefined" :done="done && through">{{ t('ui.signIn') }}</Button>
          <Button v-if="step === 'code'" variant="ghost" block :disabled="busy" @click="switchCode">{{ backup ? t('ui.useAuthenticator') : t('ui.useBackupCode') }}</Button>
          <Banner v-if="shown.form" variant="danger">{{ shown.form }}</Banner>
          <p class="ui-visually-hidden" role="status">{{ again }}</p>
        </form>
        <div v-if="slots.footer && step === 'credentials'" class="ui-login-form__footer"><slot name="footer" /></div>
      </div>
    </div>
  </Card>
</template>

<style scoped>
/* A width of its own, so that it does not shrink to its words where the parent does not stretch it. */
.ui-login-form { width: 26rem; max-width: 100%; }
.ui-login-form__logo { margin-block-end: var(--ui-space-5); }
.ui-login-form__title { font-size: var(--ui-text-xl); }
.ui-login-form__notice { margin-block-start: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); line-height: var(--ui-leading); text-wrap: pretty; }
/* A step comes in from its side: inside the card. With room for the ring around what is as wide as the step. */
.ui-login-form__way { margin-inline: calc(-1 * var(--ui-space-1)); padding-inline: var(--ui-space-1); overflow-x: clip; }
.ui-login-form__step { container: ui-login-step / inline-size; margin-block-start: var(--ui-space-2); }
.ui-login-form__step, .ui-login-form__form { display: flex; flex-direction: column; gap: var(--ui-space-4); }
.ui-login-form__form { position: relative; }
.ui-login-form__providers { display: flex; flex-direction: column; gap: var(--ui-space-2); }
/* The name of a company is read whole, in large type too. */
.ui-login-form__providers :deep(.ui-button__label) { overflow-wrap: anywhere; }
.ui-login-form__last { font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); }
.ui-login-form__or { display: flex; align-items: center; gap: var(--ui-space-3); margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-login-form__or::before, .ui-login-form__or::after { content: ""; flex: 1; border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-login-form__footer { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-4); font-size: var(--ui-text-sm); }
/* The line under the password: what was wrong with it, or Caps Lock, and at its end the way out. Two lines of a
   refusal find their room where a link and the gap above the button stand anyway. */
.ui-login-form__password { --_line: calc(var(--ui-text-sm) * var(--ui-leading)); grid-template-rows: auto auto minmax(calc(2 * var(--_line) + var(--ui-space-1)), auto); margin-block-end: calc(-1 * var(--ui-space-2)); }
.ui-login-form__password:not(:has(.ui-field__aside)) { grid-template-rows: auto auto minmax(calc(var(--_line) + var(--ui-space-1)), auto); }
.ui-login-form__password :deep(.ui-field__aside) { grid-area: 3 / 2; align-self: start; margin-block: var(--ui-space-1) 0; }
/* On the line of what was wrong, whose height the link does not have. */
.ui-login-form__password :deep(.ui-field__aside > *) { align-items: flex-start; }
.ui-login-form__password :deep(:is(.ui-field__error, .ui-field__note)) { grid-area: 3 / 1; }
.ui-login-form__password :deep(.ui-field__error ~ .ui-field__note) { grid-row: 4; }
/* Large type on a small screen: the words get the room of the sign, and "Forgot password?" a line of its own. */
@container ui-login-step (max-width: 15rem) {
  .ui-login-form__providers :deep(.ui-button > svg:first-child) { display: none; }
  .ui-login-form__password :deep(.ui-field__aside) { grid-area: 6 / 1 / auto / -1; justify-self: start; }
  .ui-login-form__password.ui-login-form__password { --_line: calc(var(--ui-text-sm) * var(--ui-leading)); grid-template-rows: none; margin-block-end: 0; }
}
@media (pointer: coarse) {
  /* A finger's height, taken out of the room around it. */
  .ui-login-form__footer { margin-block: calc((1lh - var(--ui-touch-min)) / 2); }
  .ui-login-form__footer > :slotted(:is(a, button)) { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); }
}
</style>

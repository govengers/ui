<script lang="ts">
export type { LoginAnswer, LoginCredentials, LoginProvider } from './login'
</script>

<script setup lang="ts">
// LoginForm: the redirect providers (OIDC, GitHub) first, then user name or email and password, then the
// code of the second factor as a step of its own. Outside livewire: a pair belongs to an identity, which
// only exists after the login. The page passes `login` (session.login wrapped with the navigation, D57).
// What is wrong stands at its field, the rest under the button, so nothing moves away from the pointer.
import { computed, nextTick, onMounted, onScopeDispose, reactive, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Card from '../../Card/Card.vue'
import Field from '../../Field/Field.vue'
import { afterPress } from '../../Field/validity'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import { useSubmit } from '../../submit'
import LoginCode from './LoginCode.vue'
import { lastProvider, refusalOf, rememberProvider, sentence, type LoginAnswer, type LoginCredentials, type LoginProvider } from './login'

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
const identifier = ref('')
const password = ref('')
const code = ref('')
const backup = ref(false)
const step = ref<'credentials' | 'code'>('credentials')
/** Which way the step on the screen came; the first one stands there. */
const turn = ref<'next' | 'back'>()
const passwordShown = ref(props.layout === 'password' || props.providers.length === 0)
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
    if (step.value === 'code' && (failure as { code?: unknown } | null)?.code === 'no_pending_login') await go('credentials')
    throw refusalOf(failure, t)
  }
  if (answer?.challenge === 'totp' && step.value === 'credentials') return go('code')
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
  clear()
  void go('credentials')
}
function switchCode(): void {
  clear()
  code.value = ''
  backup.value = !backup.value
}

// A refusal stays in its place until the next answer is there: gone and back again it would move the
// Button twice. What was refused is selected, so that typing replaces it.
const said = reactive({ identifier: '', password: '', code: '', form: '' })
watch([busy, error, () => ({ ...errors })], () => {
  if (busy.value) return
  Object.assign(said, { identifier: errors['identifier'] ?? '', password: errors['password'] ?? '', code: errors['code'] ?? '', form: error.value })
  if (!said.identifier && (said.password || said.code)) setTimeout(() => (passwordInput.value ?? codeStep.value)?.select())
})

const capsLock = ref(false)
/** Every key and press knows it; what a password manager sends is neither. */
function lookAtCaps(event: KeyboardEvent | PointerEvent): void {
  capsLock.value = event.getModifierState?.('CapsLock') ?? false
}
const forgetCaps = (): void => void (capsLock.value = false)

// ---- The way out to a provider takes a moment: the pressed one says so, the others wait ----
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

async function showPassword(): Promise<void> {
  passwordShown.value = true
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
    <div :key="step" class="ui-login-form__step ui-turn" :data-turn="turn">
      <div v-if="step === 'credentials' && providers.length > 0" class="ui-login-form__providers">
        <Button
          v-for="(provider, at) in providers"
          :key="provider.name"
          block
          :variant="at === 0 && !passwordShown ? 'primary' : 'secondary'"
          :href="provider.href"
          :loading="leaving === provider.name"
          :disabled="leaving !== undefined && leaving !== provider.name"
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
          <Field :label="t('ui.identifier')" :error="said.identifier">
            <Input ref="identifierInput" v-model="identifier" name="identifier" required autocomplete="username" autocapitalize="none" spellcheck="false" enterkeyhint="next" />
          </Field>
          <Field :label="t('ui.password')" :hint="capsLock ? t('ui.capsLock') : undefined" :error="said.password">
            <Input ref="passwordInput" v-model="password" type="password" name="password" required autocomplete="current-password" enterkeyhint="go" @keydown="lookAtCaps" @keyup="lookAtCaps" @pointerdown="lookAtCaps" @blur="afterPress(forgetCaps)" />
            <template v-if="forgot" #aside>
              <a v-if="typeof forgot === 'string'" :href="forgot">{{ t('ui.loginForgot') }}</a>
              <RouterLink v-else :to="forgot">{{ t('ui.loginForgot') }}</RouterLink>
            </template>
          </Field>
          <p class="ui-visually-hidden" role="status">{{ capsLock ? t('ui.capsLock') : '' }}</p>
        </template>
        <LoginCode v-else ref="codeStep" v-model="code" v-model:backup="backup" :identifier="identifier" :error="said.code" @back="back" @complete="formElement?.requestSubmit()" />
        <Button type="submit" variant="primary" block data-action="login" :loading="busy" :done="done && through">{{ t('ui.signIn') }}</Button>
        <Button v-if="step === 'code'" variant="ghost" block @click="switchCode">{{ backup ? t('ui.useAuthenticator') : t('ui.useBackupCode') }}</Button>
        <Banner v-if="said.form" variant="danger">{{ said.form }}</Banner>
      </form>
      <div v-if="slots.footer && step === 'credentials'" class="ui-login-form__footer"><slot name="footer" /></div>
    </div>
  </Card>
</template>

<style scoped>
.ui-login-form { width: 100%; max-width: 26rem; }
.ui-login-form__logo { margin-block-end: var(--ui-space-5); }
.ui-login-form__title { font-size: var(--ui-text-xl); }
.ui-login-form__notice { margin-block-start: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); line-height: var(--ui-leading); text-wrap: pretty; }
/* A step comes in from its side: inside the card. */
.ui-login-form :deep(.ui-card__body) { overflow-x: clip; }
.ui-login-form__step { margin-block-start: var(--ui-space-2); }
.ui-login-form__step, .ui-login-form__form { display: flex; flex-direction: column; gap: var(--ui-space-4); }
.ui-login-form__providers { display: flex; flex-direction: column; gap: var(--ui-space-2); }
.ui-login-form__last { font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); }
.ui-login-form__or { display: flex; align-items: center; gap: var(--ui-space-3); margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-login-form__or::before, .ui-login-form__or::after { content: ""; flex: 1; height: var(--ui-border-width); background: var(--ui-divider); }
.ui-login-form__footer { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-4); font-size: var(--ui-text-sm); }
@media (pointer: coarse) {
  .ui-login-form__footer > :slotted(:is(a, button)) { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); }
}
</style>

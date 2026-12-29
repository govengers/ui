<script setup lang="ts">
// The sign-in recipe in the look's own way: its drawing beside the form, soft a photograph, neutral
// nothing at all. The visitor's account stands in the fields, so one press leads in.
import { computed, onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import LoginPage from '../../../../pages/LoginPage/LoginPage.vue'
import BrandPanel from '../../../../ui/BrandPanel/BrandPanel.vue'
import type { LoginCredentials } from '../../../../ui/blocks/LoginForm/LoginForm.vue'
import { safeRedirect } from '../../../../ui/session'
import roastery from '../../pictures/roastery.webp'
import { useSample } from '../sample'
import { useRelease } from './release'
import { check, companyName, enter, isSignedOut, rememberTyped, suggested, typedBefore } from './session'

const props = defineProps<{ state?: 'login' | 'forgotPassword' }>()
const { t } = useI18n({ useScope: 'global' })
const router = useRouter()
const route = useRoute()
const { look } = useSample()
const { version } = useRelease()
const [person, colleague] = suggested()

/** Where the person was going when the sign-in came in between, and what the navigation calls it. */
const target = computed(() => router.resolve(safeRedirect(route.query['redirect'])))
const next = computed(() => {
  const title = [...target.value.matched].reverse().map(({ meta }) => meta['title'] ?? meta['area']).find(Boolean)
  return route.query['redirect'] && title ? t(String(title)) : undefined
})
/** Another one with every screen: whoever has left the one they pressed on is not pulled in, also when they are back on it by then. */
let visit = {}
const leave = (): void => { visit = {} }
watch(() => props.state, leave)
onBeforeUnmount(leave)
async function login(credentials: LoginCredentials): Promise<void> {
  const mine = visit
  const person = await check(credentials)
  if (mine !== visit) return
  enter(person)
  await router.replace(target.value)
}
async function reset(email: string): Promise<void> {
  rememberTyped(email)
  await new Promise((resolve) => setTimeout(resolve, 300)) // as long as a real server thinks
}
/** The account of the visitor stands in the fields with its password; somebody else, whom they have typed, without one. */
const initial = computed((): Partial<LoginCredentials> => {
  void props.state // another screen: what was typed on the one before counts by now
  const before = typedBefore()
  return before === undefined || before === person.email ? { identifier: person.email, password: 'secret' } : { identifier: before }
})
function onInput({ target: field }: Event): void {
  if (field instanceof HTMLInputElement && ['identifier', 'email'].includes(field.name)) rememberTyped(field.value.trim())
}
</script>

<template>
  <LoginPage
    :state="state" :name="companyName" :login="login" :reset="reset" :initial="initial" @input="onInput"
    :next="next" :notice="next ? undefined : isSignedOut() ? t('starter.signIn.out') : undefined"
    :forgot="{ name: 'auth.forgot', query: route.query }" :login-route="{ name: 'auth.login', query: route.query }" :imprint="{ name: 'imprint', query: { ...route.query, from: state === 'forgotPassword' ? 'forgot' : undefined } }" :version="version"
  >
    <template #after>
      <p class="how">{{ state === 'forgotPassword' ? t('starter.signIn.noMail') : initial.password ? t('starter.signIn.how', { name: person.name.split(' ')[0], other: colleague.email }) : t('starter.signIn.whoever', { one: person.email, other: colleague.email }) }}</p>
      <!-- Where the panel of the brand has no room, or the look has none, whoever cannot get in finds it here. -->
      <p class="how" :class="{ beside: look.pattern !== 'none' }">{{ t('starter.signIn.note') }}</p>
    </template>
    <template v-if="look.pattern !== 'none'" #aside="{ shape }">
      <BrandPanel :shape="shape" :name="companyName" :line="t('starter.signIn.line')" :note="shape === 'panel' ? t('starter.signIn.note') : undefined" :image="look.preset === 'soft' ? roastery : undefined" />
    </template>
  </LoginPage>
</template>

<style scoped>
.how { color: var(--ui-muted); font-size: var(--ui-text-sm); line-height: var(--ui-leading); text-wrap: pretty; }
@container login-page (min-width: 56rem) { .beside { display: none; } }
</style>

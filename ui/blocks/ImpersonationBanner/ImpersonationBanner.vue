<script setup lang="ts">
// ImpersonationBanner: the mode an admin is in while acting as another user (D59): who, how long, and
// the way out. It is no warning but a mode everything on the page stands under, so it is a bar in the
// primary colour, and `data-stays` lets AppShell keep it on the screen. Nothing while the identity has no
// impersonator. Emits `expired` once the end passed, so the app resumes the session (govengers/auth
// ends it on the next request).
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { useNow } from '../../now'
import type { SessionIdentity } from '../../session'

const props = defineProps<{
  /** session.identity.value */
  identity: SessionIdentity | null
  /** session.stopImpersonating */
  stop: () => Promise<void>
  /** When the impersonation ends; identity.impersonationEndsAt by default. */
  endsAt?: string | Date | undefined
  /** The app forbids writes while impersonating: the banner says so. */
  readOnly?: boolean | undefined
  /** The way out when Stop fails: a second Button then. */
  signOut?: (() => unknown) | undefined
}>()
const emit = defineEmits<{ expired: [] }>()
const { t, locale } = useI18n()

/** What is empty names nobody. */
const nameOf = ({ name, username, email, subject }: SessionIdentity): string => [name, username, email].find(each => each?.trim()) ?? subject
/** Two people may have the same name: the address they sign in with tells them apart. */
const account = computed(() => [props.identity?.email, props.identity?.username].find(each => each?.trim() && props.identity && each !== nameOf(props.identity)))
const actor = computed(() => props.identity?.impersonator)
const end = computed(() => {
  const value = props.endsAt ?? props.identity?.impersonationEndsAt
  const time = value === undefined ? Number.NaN : new Date(value).getTime()
  return Number.isNaN(time) ? undefined : time // an unreadable end is no countdown, not an ended impersonation
})

// Minutes until the last two, then seconds: a time that ticks for an hour is only restless.
const counts = computed(() => actor.value !== undefined && end.value !== undefined)
const minute = useNow('minute', counts)
const near = computed(() => counts.value && end.value! - minute.value.getTime() < 3 * 60_000)
const second = useNow('second', near)
const left = computed(() => (end.value === undefined ? undefined : Math.max(0, (end.value - (near.value ? second : minute).value.getTime()) / 1000)))
const over = computed(() => left.value === 0)
const time = computed(() => {
  const seconds = left.value ?? 0
  const unit = (value: number, name: string): string => new Intl.NumberFormat(locale.value, { style: 'unit', unit: name, unitDisplay: 'short' }).format(value)
  if (seconds <= 120) return unit(Math.ceil(seconds), 'second')
  const minutes = Math.ceil(seconds / 60)
  return minutes < 60 ? unit(minutes, 'minute') : [unit(Math.floor(minutes / 60), 'hour'), ...(minutes % 60 > 0 ? [unit(minutes % 60, 'minute')] : [])].join(' ')
})
/** The last two minutes stand out, and are said once: a time that counts is not announced. */
const last = computed(() => left.value !== undefined && left.value <= 120 && !over.value)
const warning = ref('')
watch(last, (now) => { warning.value = now ? t('ui.timeLeft', { time: time.value }) : '' }, { immediate: true })
watch(left, (seconds, before) => {
  if (seconds === 0 && before !== 0 && actor.value !== undefined) emit('expired')
}, { immediate: true })

/** Without an answer for so long it is as good as none: the way out must not hang on it. */
const patience = 10_000
const stopping = ref(false)
const leaving = ref(false)
/** Which way out did not work. */
const failed = ref<'stop' | 'out'>()
/** Every failure is said, also the second one that says the same. */
const failures = ref(0)
/** Whose account it is: what went wrong with one says nothing about the next. */
const whose = computed(() => props.identity && actor.value && `${props.identity.subject} ${actor.value.subject}`)
watch(whose, () => { stopping.value = leaving.value = false; failed.value = undefined })
async function run(): Promise<void> {
  const before = whose.value
  stopping.value = true
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([props.stop(), new Promise((_, reject) => { timer = setTimeout(reject, patience) })])
    if (whose.value === before) failed.value = undefined
  } catch {
    // Whether the server did it before the answer was lost is not known here.
    if (whose.value === before) {
      failed.value = 'stop'
      failures.value++
    }
  } finally {
    clearTimeout(timer)
    if (whose.value === before) stopping.value = false
  }
}
async function leave(): Promise<void> {
  leaving.value = true
  try {
    await props.signOut?.()
  } catch {
    failed.value = 'out'
    failures.value++
  } finally {
    leaving.value = false
  }
}
/** The Button that had the focus goes with the banner, whoever ended it: the person starts on the page, as oneself. */
function onLeave(banner: Element): void {
  if (document.activeElement !== document.body && !banner.contains(document.activeElement)) return
  (banner.closest('.ui-app-shell') ?? document).querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
}
</script>

<template>
  <Transition name="ui-impersonation-banner" @before-leave="onLeave">
    <div v-if="identity && actor" class="ui-impersonation-banner" :data-alone="!!failed || over || undefined" data-stays>
      <div class="ui-impersonation-banner__clip">
        <div class="ui-impersonation-banner__line">
          <Avatar :name="nameOf(identity)" :src="identity.picture" size="sm" aria-hidden="true" />
          <p class="ui-impersonation-banner__text">
            <!-- What went wrong names the person, too: one sentence, not two that say the same. -->
            <strong v-if="failed" :key="`failed ${failures}`" class="ui-impersonation-banner__failed" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ t(failed === 'out' ? 'ui.impersonationOutFailed' : 'ui.impersonationStopFailed', { target: nameOf(identity) }) }}</strong>
            <!-- Whether the server has ended it too is for the app to ask. -->
            <strong v-else class="ui-impersonation-banner__who" role="status">{{ t(over ? 'ui.impersonationEnded' : 'ui.impersonating', { target: nameOf(identity) }) }} <span v-if="account" class="ui-impersonation-banner__account">{{ account }}</span></strong>
            <span v-if="!failed" class="ui-impersonation-banner__more">
              <span v-if="left !== undefined && !over" class="ui-impersonation-banner__left" :data-last="last || undefined">{{ t('ui.timeLeft', { time }) }}</span>
              <span v-if="readOnly">{{ t('ui.readOnly') }}</span>
              <span class="ui-impersonation-banner__actor">{{ t('ui.impersonatingActor', { actor: nameOf(actor) }) }}</span>
            </span>
          </p>
          <span class="ui-visually-hidden" role="status">{{ warning }}</span>
          <Button v-if="failed && signOut" size="sm" class="ui-impersonation-banner__out" data-action="logout" :loading="leaving" @click="leave">{{ t('ui.signOut') }}</Button>
          <!-- One Button in both states: somebody may stand on it when the time ends. -->
          <Button size="sm" data-action="stopImpersonation" :loading="stopping" :aria-label="over || failed ? undefined : t('ui.stopImpersonatingLabel', { target: nameOf(identity) })" @click="run">{{ over ? t('ui.impersonationBack', { actor: nameOf(actor) }) : failed ? t('ui.retry') : t('ui.stopImpersonating') }}</Button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.ui-impersonation-banner { container-type: inline-size; display: grid; grid-template-rows: 1fr; background: var(--ui-primary); color: var(--ui-on-primary); font-size: var(--ui-text-sm); }
.ui-impersonation-banner__clip { min-height: 0; }
.ui-impersonation-banner__line { display: flex; align-items: center; gap: var(--ui-space-3); padding: var(--ui-space-2) var(--ui-page-p); }
.ui-impersonation-banner__text { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-4); margin: 0; line-height: var(--ui-leading-tight); }
.ui-impersonation-banner__failed > .ui-icon { align-self: center; }
/* The account goes under the name as a whole, on the same edge. */
.ui-impersonation-banner__who { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-2); font-weight: var(--ui-weight-semibold); overflow-wrap: anywhere; }
.ui-impersonation-banner__more { min-width: 0; display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-4); }
.ui-impersonation-banner__more > * { min-width: 0; overflow-wrap: anywhere; }
.ui-impersonation-banner__left { font-variant-numeric: tabular-nums lining-nums; }
.ui-impersonation-banner__account { min-width: 0; font-weight: var(--ui-weight-normal); }
.ui-impersonation-banner__left[data-last] { font-weight: var(--ui-weight-semibold); }
.ui-impersonation-banner__failed { display: inline-flex; align-items: baseline; gap: var(--ui-space-2); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading); overflow-wrap: anywhere; text-wrap: balance; }
/* The banner the other way round: a look's own Button may be a shade of the page and would not be seen here.
   A name longer than the place goes on in the next line, on the Button too. */
.ui-impersonation-banner :deep(.ui-button) {
  --ui-ink: var(--ui-primary);
  --ui-button-line: transparent;
  --ui-button-ground: var(--ui-on-primary);
  --ui-button-hover: color-mix(in srgb, var(--ui-on-primary) 88%, var(--ui-primary));
  --ui-button-press: color-mix(in srgb, var(--ui-on-primary) 78%, var(--ui-primary));
}
/* Under the pointer the ground gives way a little: the darker shade keeps the word as easy to read. */
@media (hover: hover) { .ui-impersonation-banner :deep(.ui-button:hover) { --ui-ink: var(--ui-primary-active); } }
.ui-impersonation-banner :deep(.ui-button:active) { --ui-ink: var(--ui-primary-active); }
/* The way back is the one that is meant; to sign out is the way round it. */
.ui-impersonation-banner :deep(.ui-button.ui-impersonation-banner__out) {
  --ui-ink: var(--ui-on-primary);
  --ui-button-line: var(--ui-on-primary);
  --ui-button-ground: transparent;
  --ui-button-hover: var(--ui-primary-hover);
  --ui-button-press: var(--ui-primary-active);
}
.ui-impersonation-banner :deep(.ui-button) { flex-shrink: 1; max-width: 100%; padding-block: var(--ui-space-1); white-space: normal; overflow-wrap: anywhere; }
.ui-impersonation-banner :deep(.ui-button:focus-visible) { outline-color: var(--ui-on-primary); outline-offset: 2px; }

/* Narrow: the name, and under it how long and who one is. The picture stands in the bar above already. */
@container (max-width: 40rem) {
  .ui-impersonation-banner__line > :deep(.ui-avatar) { display: none; }
  .ui-impersonation-banner__text { flex-direction: column; flex-wrap: nowrap; gap: 0.125rem; }
  .ui-impersonation-banner__more { gap: 0 var(--ui-space-3); font-size: var(--ui-text-xs); }
  /* A long word on the Button goes under the sentence before it presses it into a column. */
  .ui-impersonation-banner__line { flex-wrap: wrap; justify-content: flex-end; }
  .ui-impersonation-banner__text { flex-basis: min(8rem, 100%); }
  /* That it went wrong, or is over, is a whole sentence: it needs the room, and the ways out stand under it. */
  [data-alone] > * > * > .ui-impersonation-banner__text { flex-basis: 70%; }
}
@container (max-width: 30rem) { [data-alone] > * > * > .ui-impersonation-banner__text { flex-basis: 100%; } }

/* It pushes the page down when the mode begins and lets it go when it ends; on a page that opens in the
   mode it stands there from the start. */
.ui-impersonation-banner-enter-active { transition: grid-template-rows var(--ui-duration-move) var(--ui-ease-out), opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-impersonation-banner-leave-active { transition: grid-template-rows var(--ui-duration-move) var(--ui-ease-out), opacity var(--ui-duration) var(--ui-ease-out); }
.ui-impersonation-banner-enter-from, .ui-impersonation-banner-leave-to { grid-template-rows: 0fr; opacity: 0; }
.ui-impersonation-banner:is(.ui-impersonation-banner-enter-active, .ui-impersonation-banner-leave-active) > .ui-impersonation-banner__clip { overflow: hidden; }
</style>

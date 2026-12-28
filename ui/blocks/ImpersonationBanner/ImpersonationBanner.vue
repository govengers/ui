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

const nameOf = (identity: SessionIdentity): string => identity.name ?? identity.username ?? identity.email ?? identity.subject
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
watch(left, (seconds, before) => {
  if (seconds === 0 && before !== 0 && actor.value !== undefined) emit('expired')
}, { immediate: true })

const root = ref<HTMLElement | null>(null)
const stopping = ref(false)
const failed = ref(false)
async function run(): Promise<void> {
  const banner = root.value
  const main = (banner?.closest('.ui-app-shell') ?? document).querySelector<HTMLElement>('main')
  stopping.value = true
  failed.value = false
  try {
    await props.stop()
    // The Button that had the focus goes with the banner: the person starts on the page, as oneself.
    if (document.activeElement === document.body || banner?.contains(document.activeElement)) main?.focus({ preventScroll: true })
  } catch {
    failed.value = true
  } finally {
    stopping.value = false
  }
}
</script>

<template>
  <Transition name="ui-impersonation-banner">
    <div v-if="identity && actor" ref="root" class="ui-impersonation-banner" :data-failed="failed || undefined" data-stays>
      <div class="ui-impersonation-banner__clip">
        <div class="ui-impersonation-banner__line">
          <Avatar :name="nameOf(identity)" :src="identity.picture" size="sm" aria-hidden="true" />
          <p class="ui-impersonation-banner__text">
            <!-- What went wrong names the person, too: one sentence, not two that say the same. -->
            <strong v-if="failed" class="ui-impersonation-banner__failed" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ t('ui.impersonationStopFailed', { target: nameOf(identity) }) }}</strong>
            <strong v-else class="ui-impersonation-banner__who" role="status">{{ over ? t('ui.impersonationEnded', { target: nameOf(identity) }) : t('ui.impersonating', { target: nameOf(identity) }) }}</strong>
            <span v-if="!over && !failed" class="ui-impersonation-banner__more">
              <!-- A time that counts down is not announced; its end is, above. -->
              <span v-if="left !== undefined" class="ui-impersonation-banner__left" aria-live="off">{{ t('ui.timeLeft', { time }) }}</span>
              <span v-if="readOnly">{{ t('ui.readOnly') }}</span>
              <span class="ui-impersonation-banner__actor">{{ t('ui.impersonatingActor', { actor: nameOf(actor) }) }}</span>
            </span>
          </p>
          <Button v-if="failed && signOut" size="sm" data-action="logout" @click="signOut()">{{ t('ui.signOut') }}</Button>
          <Button v-if="over" size="sm" data-action="stopImpersonation" :loading="stopping" @click="run">{{ t('ui.impersonationBack', { actor: nameOf(actor) }) }}</Button>
          <Button v-else size="sm" data-action="stopImpersonation" :loading="stopping" :aria-label="t('ui.stopImpersonatingLabel', { target: nameOf(identity) })" @click="run">{{ t('ui.stopImpersonating') }}</Button>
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
.ui-impersonation-banner__who { font-weight: var(--ui-weight-semibold); overflow-wrap: anywhere; }
.ui-impersonation-banner__more { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-4); }
.ui-impersonation-banner__left { font-variant-numeric: tabular-nums lining-nums; }
.ui-impersonation-banner__failed { display: inline-flex; align-items: center; gap: var(--ui-space-2); font-weight: var(--ui-weight-semibold); overflow-wrap: anywhere; }
.ui-impersonation-banner :deep(.ui-button:focus-visible) { outline-color: var(--ui-on-primary); outline-offset: 2px; }

/* Narrow: the name, and under it how long. */
@container (max-width: 40rem) {
  .ui-impersonation-banner__text { flex-direction: column; flex-wrap: nowrap; gap: 0.125rem; }
  .ui-impersonation-banner__more { gap: 0 var(--ui-space-3); font-size: var(--ui-text-xs); }
  .ui-impersonation-banner__actor { display: none; }
  /* A long word on the Button goes under the sentence before it presses it into a column. */
  .ui-impersonation-banner__line { flex-wrap: wrap; justify-content: flex-end; }
  .ui-impersonation-banner__text { flex-basis: min(8rem, 100% - 2.75rem); }
  /* What went wrong needs the room; the two ways out stand under it. */
  [data-failed] > * > * > .ui-impersonation-banner__text { flex-basis: 70%; }
}

/* It pushes the page down when the mode begins and lets it go when it ends; on a page that opens in the
   mode it stands there from the start. */
.ui-impersonation-banner-enter-active { transition: grid-template-rows var(--ui-duration-move) var(--ui-ease-out), opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-impersonation-banner-leave-active { transition: grid-template-rows var(--ui-duration-move) var(--ui-ease-out), opacity var(--ui-duration) var(--ui-ease-out); }
.ui-impersonation-banner-enter-from, .ui-impersonation-banner-leave-to { grid-template-rows: 0fr; opacity: 0; }
.ui-impersonation-banner:is(.ui-impersonation-banner-enter-active, .ui-impersonation-banner-leave-active) > .ui-impersonation-banner__clip { overflow: hidden; }
</style>

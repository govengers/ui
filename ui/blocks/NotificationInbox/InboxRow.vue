<script setup lang="ts">
// One notification: who or what, the message, when. The whole row is the link; the mark at its end is
// the one other control, and says by itself whether it was read: a dot, or a ring.
import { computed, nextTick, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { rememberFocus } from '../../focus'
import { useNow } from '../../now'
import { whenOf, type InboxEntry } from './inbox'

const props = defineProps<{
  entry: InboxEntry
  /** It stands with those that wait for the person. */
  waits: boolean
  /** The rows of this list have a sign, so one without gets the general one. */
  signed: boolean
  /** The first one with something to press: that takes the focus when the list opens. */
  first: boolean
  /** The names of the calls behind the mark; without the second one nothing can be marked as unread. */
  actions: { read: string; unread?: string | undefined }
}>()
const emit = defineEmits<{ follow: [event: MouseEvent]; mark: [read: boolean] }>()

/** Where nothing can be marked as unread the pressed Button is gone: the focus goes on to what is next to it. */
function onMark(): void {
  const back = props.actions.unread ? undefined : rememberFocus()
  emit('mark', props.entry.unread)
  if (back) void nextTick(back)
}

const { t, locale } = useI18n()
const id = useId()
const at = useNow()
const when = computed(() => whenOf(props.entry, props.waits, { locale: locale.value, t, at: at.value }))
const sign = computed(() => props.entry.signs?.icon ?? (props.entry.signs?.failed ? 'circle-exclamation-point' : 'bell'))
const onClick = (event: MouseEvent): void => emit('follow', event)
/** A middle click opens it in another tab: seen all the same. */
function onAuxclick(event: MouseEvent): void {
  if (event.button === 1) emit('follow', event)
}
/** One that leads nowhere hears no press either: a screen reader would call it clickable. */
const target = computed(() => (props.entry.item.route ? { is: RouterLink, to: props.entry.item.route, onClick, onAuxclick } : { is: 'div' }))
</script>

<template>
  <span v-if="signed" class="ui-inbox-row__mark" :data-failed="entry.signs?.failed || undefined">
    <Avatar v-if="entry.signs?.by" :name="entry.signs.by.name" :src="entry.signs.by.src" :kind="entry.signs.by.kind" size="sm" aria-hidden="true" />
    <Icon v-else :name="sign" />
  </span>
  <component v-bind="target" :is="target.is" class="ui-inbox-row__main" :autofocus="first && entry.item.route ? true : undefined">
    <span class="ui-inbox-row__line">
      <span :id="id" class="ui-inbox-row__title">{{ entry.item.title }}</span>
      <span v-if="entry.unread" class="ui-visually-hidden">, {{ t('ui.unread') }}, </span>
      <time class="ui-inbox-row__when" :datetime="when.at" :title="when.full" :data-late="when.late || undefined">{{ when.text }}</time>
    </span>
    <span v-if="entry.item.body" class="ui-inbox-row__body" :data-whole="waits || undefined">{{ entry.item.body }}</span>
  </component>
  <span class="ui-inbox-row__end">
    <Button v-if="entry.unread || actions.unread" variant="ghost" size="sm" :label="t(entry.unread ? 'ui.markRead' : 'ui.markUnread')" :aria-describedby="id" :autofocus="first && !entry.item.route ? true : undefined" :data-action="entry.unread ? actions.read : actions.unread" @click="onMark">
      <template #icon><span class="ui-inbox-row__dot" /></template>
    </Button>
  </span>
</template>

<style scoped>
.ui-inbox-row__mark { display: grid; place-items: center; width: 1.75rem; height: 1.75rem; color: var(--ui-muted); }
.ui-inbox-row__mark[data-failed] { color: var(--ui-danger); }

.ui-inbox-row__main { display: flex; flex-direction: column; min-width: 0; padding-block: calc((1.75rem - 1lh) / 2); color: inherit; font-size: var(--ui-text-sm); text-decoration: none; outline: none; }
/* With the keys nothing stops under the head of the panel. */
.ui-inbox-row__main, .ui-inbox-row__end > * { scroll-margin-block-start: 6rem; }
/* The link takes the whole row; the mark at its end lies above it. */
a.ui-inbox-row__main::after { content: ""; position: absolute; inset: 0; border-radius: var(--ui-radius-control); }
a.ui-inbox-row__main:focus-visible::after { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
/* Where a word or two of the message are left beside it, the time goes on a line of its own. */
.ui-inbox-row__line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); }
.ui-inbox-row__title { flex: 1 1 9rem; min-width: 0; overflow-wrap: anywhere; text-wrap: pretty; }
.ui-inbox-row__when { flex: none; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-inbox-row__when[data-late] { color: var(--ui-danger); }
.ui-inbox-row__body { color: var(--ui-muted); overflow-wrap: anywhere; }
/* On a phone held upright no two of them have the same room beside the title: there all of them stand at the end, not between what somebody wants and why. */
@container ui-inbox (max-width: 23rem) {
  .ui-inbox-row__line { display: contents; }
  .ui-inbox-row__title { flex: none; }
  .ui-inbox-row__when { order: 1; margin-block-start: var(--ui-space-1); }
}
/* The rest is said where it leads; one that leads nowhere says all of it here, and one that waits, for its last words are the question. */
a > .ui-inbox-row__body:not([data-whole]) { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }

/* Only as wide as the dot: the Button around it, larger under a finger, reaches over its place. */
.ui-inbox-row__end { position: relative; z-index: 1; align-self: start; display: grid; justify-content: center; align-content: center; width: 1.25rem; height: 1.75rem; }
@media (pointer: coarse) {
  .ui-inbox-row__end { justify-content: start; width: calc(var(--ui-touch-min) - var(--ui-space-2)); }
}
.ui-inbox-row__dot { width: 0.5rem; height: 0.5rem; border: 0.09375rem solid var(--ui-border-strong); border-radius: var(--ui-radius-pill); transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
</style>

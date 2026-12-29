<script setup lang="ts">
// Activity: who did what when on a record, by day, with what people said about it in between. The
// older ones wait behind a Button; what somebody else adds never moves the row one is reading: above
// a reader it waits, below one it says so. A line shows where one was last here.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { useBeyond, useSight } from '../../beyond'
import { dueIn } from '../../due'
import { useNow } from '../../now'
import { againOf, dayName, daysOf, inOrder, sentence, type ActivityEntry, type ActivityOrder } from './activity'
import ActivityRow from './ActivityRow.vue'
import { useArrivals } from './arrivals'

const props = withDefaults(defineProps<{
  entries: readonly ActivityEntry[]
  /** Which one stands first. `oldest` reads as a story and ends where the next word is written; `newest` answers "what happened last". */
  order?: ActivityOrder | undefined
  /** How many stand open at first, the newest ones; the others behind one press. */
  limit?: number | undefined
  /** How many still older ones the server has: they are asked for with `older`. */
  older?: number | undefined
  /** ISO time of the reader's last visit: what is newer stands open, after a line that says so. Read once, when the record is opened. */
  seen?: string | undefined
  /** The reader's own name, as it stands in `by`: only their own entry comes in over what they are reading. */
  me?: string | undefined
  /** Its name for assistive technology. */
  label?: string | undefined
  loading?: boolean | undefined
  /** Why it could not be read, as a sentence. */
  error?: string | undefined
}>(), { order: 'oldest', limit: 10, older: 0 })
const emit = defineEmits<{
  older: []
  retry: []
  /** The time of the newest one the reader has had before them: the next `seen`. What still waits is not among them. */
  'update:seen': [at: string]
}>()
defineSlots<{
  /** In place of the face or the sign. */
  mark?: (scope: { entry: ActivityEntry }) => unknown
  /** How what somebody said is drawn, a MarkdownView for one. */
  text?: (scope: { entry: ActivityEntry }) => unknown
  /** What is folded behind an entry with a `detail`. */
  detail?: (scope: { entry: ActivityEntry }) => unknown
  /** After the time: a Menu for one's own comment. */
  end?: (scope: { entry: ActivityEntry }) => unknown
  /** In place of the sentence when nothing has happened yet. */
  empty?: () => unknown
}>()

const { t, locale } = useI18n()
const id = useId()
const root = ref<HTMLElement | null>(null)
const head = ref<HTMLElement | null>(null)
const foot = ref<HTMLElement | null>(null)
const now = useNow()

const hovered = ref(false)
/** What a bar of the application covers there, in pixels: the style of the edge has worked it out. */
const covered = (side: 'top' | 'bottom') => (): number => (head.value ? parseFloat(getComputedStyle(head.value)[side]) || 0 : 0)
const above = useBeyond(head, 'top', covered('top'))
const below = useBeyond(foot, 'bottom', covered('bottom'))
const reading = (): boolean => hovered.value || above.value || (root.value?.contains(document.activeElement) ?? false)
const { record, shown, since, visit, folded, waiting, arrived, told, unfold, letIn } = useArrivals(() => props.entries, () => props.order, () => props.limit, () => props.seen, () => props.me, reading)
const days = computed(() => daysOf(shown.value, visit.value).map((day) => ({ ...day, again: againOf(day) })))
/** Those that came in over one that stood there: they wait until it is off their place (ui/motion.css). */
const over = shallowRef<ReadonlySet<string>>(new Set())
watch(shown, (now, was) => {
  const stood = new Set(was.map(({ id }) => id))
  const last = now.map(({ id }) => stood.has(id)).lastIndexOf(true)
  over.value = new Set(now.slice(0, last + 1).map(({ id }) => id).filter((id) => !stood.has(id)))
})
const follows = (entry: ActivityEntry | undefined): '' | undefined => (entry && over.value.has(entry.id) ? '' : undefined)
const more = computed(() => folded.value + props.older)
const visited = computed(() => (since.value ? t('ui.activitySeen', { when: dueIn(since.value, locale.value, now.value).text }) : ''))

/** New ones at the end, under the edge of the screen, until they are seen. */
const unseen = ref(0)
watch(arrived, (entries) => { if (props.order === 'oldest' && below.value) unseen.value += entries.length })
watch(below, (hidden) => { if (!hidden) unseen.value = 0 })
const news = computed(() => (props.order === 'newest' ? waiting.value : unseen.value))
/** The newest one that stands there, once its end of the list was on the screen: what lies below it, or in a tab nobody looks at, was not seen. */
const newest = computed(() => shown.value.at(props.order === 'newest' ? 0 : -1))
const inSight = useSight(computed(() => (props.order === 'newest' ? head.value : foot.value)), () => newest.value?.id, () => [covered('top')(), covered('bottom')()])
const looking = ref(document.visibilityState !== 'hidden')
const look = (): void => { looking.value = document.visibilityState !== 'hidden' }
onMounted(() => document.addEventListener('visibilitychange', look))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', look))
const reached = computed(() => (inSight.value && looking.value ? newest.value?.at : undefined))
watch(reached, (at) => { if (at !== undefined) emit('update:seen', at) }, { immediate: true })
const heard = computed(() => told.value.map((entry) => sentence(entry, t)).join('. '))

const rowOf = (entry: string | undefined): HTMLElement | undefined => [...root.value?.querySelectorAll<HTMLElement>('[data-entry]:not([inert], [inert] *)') ?? []].find((row) => row.dataset['entry'] === entry)
/** To the row, for the eye and for the keys; the Button that led there may be gone. */
async function goTo(entry: string | undefined): Promise<void> {
  await nextTick()
  const row = rowOf(entry)
  if (!row) return
  row.focus({ preventScroll: true })
  row.scrollIntoView({ block: 'nearest', behavior: getComputedStyle(row).getPropertyValue('--ui-motion').trim() === '0' ? 'auto' : 'smooth' })
}
/** The oldest one that stood there when still older ones were asked for; the Button turns until they are here. */
const asked = ref<string>()
function showOlder(): void {
  const [local, remote] = [folded.value, props.older]
  const next = unfold()
  if (local > 0) void goTo(next)
  if (remote === 0) return
  asked.value = inOrder(props.entries)[0]?.id
  emit('older')
}
watch(() => inOrder(props.entries), (sorted) => {
  if (asked.value === undefined) return
  const at = sorted.findIndex(({ id }) => id === asked.value)
  if (at === 0) return
  asked.value = undefined
  // From the Button, which may be gone, to the first of them; who went on reading elsewhere stays there.
  const active = document.activeElement
  if (active === document.body || active?.closest('.ui-activity__more')) void goTo(sorted[props.order === 'newest' ? at - 1 : 0]?.id)
})
watch(() => [props.loading, props.error], () => { if (!props.loading || props.error) asked.value = undefined }, { flush: 'post' })
/** The Button goes with the error: the focus goes on to what it brought. */
let retried = false
function retry(): void {
  retried = true
  emit('retry')
}
watch(() => props.error, async (error) => {
  await nextTick()
  if (!error && retried && document.activeElement === document.body) rowOf(shown.value[0]?.id)?.focus({ preventScroll: true })
  retried = false
})
function showNew(): void {
  if (props.order === 'newest') return void goTo(letIn())
  unseen.value = 0
  void goTo(shown.value.at(-1)?.id)
}
</script>

<template>
  <section ref="root" class="ui-activity" :aria-label="label ?? t('ui.activity')" :aria-busy="loading || undefined" :data-order="order" @pointerenter="hovered = $event.pointerType !== 'touch'" @pointerleave="hovered = false">
    <span ref="head" class="ui-activity__edge" />
    <Banner v-if="error" variant="danger" class="ui-activity__error">
      {{ error }}
      <template #action><Button size="sm" :loading="loading" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>
    <template v-if="entries.length === 0">
      <div v-if="loading" class="ui-activity__loading"><div v-for="n in 4" :key="n"><Skeleton shape="circle" width="0.4375rem" /><Skeleton :width="['70%', '45%', '60%', '50%'][n - 1]" /></div></div>
      <div v-else-if="!error" class="ui-activity__empty"><slot name="empty">{{ t('ui.activityEmpty') }}</slot></div>
    </template>
    <template v-else>
      <div v-if="news > 0 && order === 'newest'" class="ui-activity__news"><Button size="sm" :label="t('ui.activityNew', { n: news }, news)" @click="showNew"><template #icon><Icon name="arrow-up" /></template>{{ t('ui.activityNewShort', { n: news }) }}</Button></div>
      <div v-if="more > 0 && order === 'oldest'" class="ui-activity__more"><Button size="sm" variant="ghost" :loading="asked !== undefined" @click="showOlder">{{ t('ui.activityOlder', { n: more }, more) }}</Button></div>
      <!-- A day comes, goes and makes room as a whole, its name with it; another record is simply there. -->
      <TransitionGroup :key="record" tag="div" name="ui-list" class="ui-activity__days" @before-leave="(day) => day.setAttribute('inert', '')">
        <div v-for="day in days" :key="day.key" class="ui-activity__day" :data-follows="follows(day.entries.at(-1))">
          <p :id="`${id}-${day.key}`" class="ui-activity__date"><time :datetime="day.key">{{ dayName(day.at, now, locale, t) }}</time></p>
          <TransitionGroup tag="ol" name="ui-list" class="ui-activity__entries" :aria-labelledby="`${id}-${day.key}`" @before-leave="(row) => row.setAttribute('inert', '')">
            <template v-for="(entry, n) in day.entries" :key="entry.id">
              <li v-if="day.visit === n" class="ui-activity__visit">{{ visited }}</li>
              <li class="ui-activity__entry" :data-entry="entry.id" :data-follows="follows(entry)" tabindex="-1">
                <ActivityRow :entry="entry" :again="day.again.has(entry.id)">
                  <template v-if="$slots.mark" #mark><slot name="mark" :entry="entry" /></template>
                  <template v-if="$slots.text" #text><slot name="text" :entry="entry" /></template>
                  <template v-if="$slots.detail" #detail><slot name="detail" :entry="entry" /></template>
                  <template v-if="$slots.end" #end><slot name="end" :entry="entry" /></template>
                </ActivityRow>
              </li>
            </template>
            <li v-if="day.visit === day.entries.length" key="visit" class="ui-activity__visit">{{ visited }}</li>
          </TransitionGroup>
        </div>
      </TransitionGroup>
      <div v-if="more > 0 && order === 'newest'" class="ui-activity__more"><Button size="sm" variant="ghost" :loading="asked !== undefined" @click="showOlder">{{ t('ui.activityOlder', { n: more }, more) }}</Button></div>
      <div v-if="news > 0 && order === 'oldest'" class="ui-activity__news" data-end><Button size="sm" :label="t('ui.activityNew', { n: news }, news)" @click="showNew"><template #icon><Icon name="arrow-down" /></template>{{ t('ui.activityNewShort', { n: news }) }}</Button></div>
    </template>
    <span ref="foot" class="ui-activity__edge" />
    <p class="ui-visually-hidden" role="status">{{ heard }}</p>
  </section>
</template>

<style scoped>
.ui-activity { --ui-activity-gutter: 1.75rem; container-type: inline-size; display: flex; flex-direction: column; min-width: 0; max-width: var(--ui-content-max); }
/* It stands where it is: `top` and `bottom` only say in pixels what the bars of the application cover. */
.ui-activity__edge { height: 0; inset-block: max(0px, var(--ui-sticky-top, 0px)) max(0px, var(--ui-sticky-bottom, 0px)); }
.ui-activity__days { position: relative; }
.ui-activity__day { width: 100%; }
/* Under one that is on its way out there is no room to leave. */
.ui-activity__day:not(.ui-list-leave-active) ~ .ui-activity__day { margin-block-start: var(--ui-space-6); }
.ui-activity__date { margin-block-end: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
.ui-activity__entries { position: relative; margin: 0; padding: 0; list-style: none; }
.ui-activity__entry:not(.ui-list-leave-active) { position: relative; }
.ui-activity__entry { width: 100%; padding-block-end: var(--ui-space-4); border-radius: var(--ui-radius-sm); scroll-margin-block-start: var(--ui-space-10); }
.ui-activity__entry:last-child { padding-block-end: 0; }
.ui-activity__entry:focus-visible { outline-offset: var(--ui-space-1); }
/* From one mark to the next, so it needs no ground to hide behind. */
.ui-activity__entry:not(:last-child)::before {
  content: "";
  position: absolute;
  inset-block: calc(1.3125rem + var(--ui-space-1)) 0;
  inset-inline-start: calc((var(--ui-activity-gutter) - var(--ui-border-width)) / 2);
  width: var(--ui-border-width);
  background: var(--ui-track);
}
.ui-activity__entry:has(> [data-said])::before { inset-block-start: calc(1.75rem + var(--ui-space-1)); }
/* Where one was last here: a rule through the days, with its words where the sentences stand. */
.ui-activity__visit { display: flex; align-items: center; gap: var(--ui-space-3); padding-block: var(--ui-space-1) var(--ui-space-5); color: var(--ui-ink); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); }
.ui-activity__visit::before, .ui-activity__visit::after { content: ""; height: 0; border-block-start: var(--ui-border-width) solid var(--ui-border-strong); }
.ui-activity__visit::before { flex: none; width: var(--ui-activity-gutter); }
.ui-activity__visit::after { flex: 1; }
.ui-activity__visit:last-child { padding-block: 0; }

.ui-activity__more { margin-block: 0 var(--ui-space-4); }
.ui-activity[data-order="newest"] .ui-activity__more { margin-block: var(--ui-space-4) 0; }
/* Its words on the edge of the days; a contrast theme draws its frame, which stands there then. */
@media (forced-colors: none) { .ui-activity__more > .ui-button { margin-inline-start: calc(-1 * (var(--ui-space-3) + var(--ui-border-width))); } }

/* It stands over the list, on the line of the day: nothing moves when it comes. In the middle of the list it lies at the end of a
   row, no wider than the time there, and never over who did what. */
.ui-activity__news { position: sticky; inset-block-start: calc(max(0px, var(--ui-sticky-top)) + var(--ui-space-2)); z-index: var(--ui-z-sticky); display: grid; justify-items: end; height: 0; }
.ui-activity__news[data-end] { inset-block: auto calc(max(0px, var(--ui-sticky-bottom)) + var(--ui-control-h-sm) + var(--ui-space-3)); }
.ui-activity__news > .ui-button { margin-block-start: -0.375rem; border-radius: var(--ui-radius-pill); padding-inline: var(--ui-space-3); background: var(--ui-raised); box-shadow: var(--ui-shadow-md); animation: ui-activity-news var(--ui-duration) var(--ui-ease-out) backwards; }
@container (max-width: 26rem) { .ui-activity__news > .ui-button > :deep(.ui-icon) { display: none; } }
@keyframes ui-activity-news { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel)); } }

.ui-activity__error { margin-block-end: var(--ui-space-4); border-radius: var(--ui-radius-control); }
.ui-activity__empty { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-activity__loading { display: grid; gap: var(--ui-space-4); }
/* What happened is a line behind a dot; only what somebody said has a face, and nobody knows of that yet. */
.ui-activity__loading > div { display: grid; grid-template-columns: var(--ui-activity-gutter) minmax(0, 1fr); align-items: center; column-gap: var(--ui-space-3); min-height: 1lh; font-size: var(--ui-text-sm); }
.ui-activity__loading > div > :first-child { justify-self: center; }
</style>

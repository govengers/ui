<script setup lang="ts">
// ApprovalRoute: who has to agree, in which order, and where it stands: the people in steps, what each
// of them decided and said, whose turn it is and since when. `compact` is one row of faces for a
// table cell: a button named by the whole sentence, with the route itself on a card beside it.
import { computed, onBeforeUpdate, onUpdated, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import HoverCard from '../../HoverCard/HoverCard.vue'
import Icon from '../../Icon/Icon.vue'
import { doneAt, dueIn } from '../../due'
import { formatAge } from '../../format'
import { useNow } from '../../now'
import { tempoOf } from '../../tempo'
import { facesOf, heldSince, isDone, namesOf, shownIn, standingOf, waitingFor, type RoutePerson, type RouteStep, type StepState } from './route'
import RouteFace from './RouteFace.vue'
import RouteWhen from './RouteWhen.vue'

const props = defineProps<{
  steps: readonly RouteStep[]
  /** Who asked: the first line of the route, and who has it when it was sent back. */
  askedBy?: { name: string; src?: string | undefined } | undefined
  /** ISO time. */
  askedAt?: string | undefined
  /** Until when: a date, or an ISO time. It stands until the route is finished, also while it is back with the one who asked. */
  due?: string | undefined
  /** ISO time: somebody took the question back before all had answered. What was said stays, and it is nobody's turn any more. */
  withdrawnAt?: string | undefined
  /** One row of faces, for a table cell; a press opens the whole route. */
  compact?: boolean | undefined
}>()
defineSlots<{
  /** Beside a person whose turn it is: remind, hand over. */
  actions?: (scope: { person: RoutePerson; step: RouteStep; index: number }) => unknown
}>()

const { t, locale } = useI18n()
const now = useNow()
const standing = computed(() => {
  const stands = standingOf(props.steps, props.askedAt)
  return props.withdrawnAt ? { ...stands, states: stands.states.map((state): StepState => (state === 'done' ? state : 'next')) } : stands
})
const finished = computed(() => props.steps.length > 0 && standing.value.at === props.steps.length)
const until = computed(() => (props.due && !finished.value && !props.withdrawnAt ? dueIn(props.due, locale.value, now.value) : undefined))
const back = computed(() => standing.value.states[standing.value.at] === 'back')

/** Without steps nobody was chosen either: that stands where the first one would. */
const rows = computed<readonly RouteStep[]>(() => (props.steps.length > 0 ? props.steps : [{ people: [] }]))
const returned = computed(() => props.steps[standing.value.at]?.people.find(({ answer }) => answer === 'sentBack')?.name ?? '')

/** That it is late is said in words where there are words; the row of a table has the sign. */
const turn = computed(() => (props.compact && until.value?.state === 'late' ? 'late' : 'waiting'))
const faceOf = (person: RoutePerson, state: StepState): 'approved' | 'sentBack' | 'waiting' | 'late' | 'next' => person.answer ?? (state === 'waiting' ? turn.value : 'next')
const moment = (at: string): string => doneAt(at, locale.value, now.value)
/** What there is to say about a person, in a few words. */
const answerOf = (person: RoutePerson): string => [t(person.answer === 'approved' ? 'ui.approved' : 'ui.sentBack'), person.at && moment(person.at)].filter(Boolean).join(', ')
/** "3 days ago", and after a week the day as the answers have it. */
const age = (at: string): string => (now.value.getTime() - Date.parse(at) < 7 * 86_400_000 ? formatAge(at, locale.value, now.value) : doneAt(at, locale.value, now.value, true))
/** Since when it waits for them, and the last reminder; how long is left stands beside it. */
function askedOf(person: RoutePerson | undefined): string[] {
  const since = person ? heldSince(person, standing.value.since) : standing.value.since
  return [since && t('ui.routeAsked', { when: age(since) }), person?.remindedAt && t('ui.routeReminded', { when: age(person.remindedAt) })].filter((part) => typeof part === 'string' && part !== '') as string[]
}
/** What stands over a step of several people: what it is about, and how many of them it takes until it is done. */
function ruleOf(step: RouteStep): string | undefined {
  const n = step.people.length
  const done = step.people.filter(({ answer }) => answer === 'approved').length
  if (n < 2) return undefined
  if (isDone(step)) return step.title
  const rule = step.need === 'one' ? t('ui.routeOne', { n }) : [t(n === 2 ? 'ui.routeBoth' : 'ui.routeAll', { n }), done > 0 && t('ui.routeSoFar', { done })].filter(Boolean).join(', ')
  return step.title ? `${step.title}: ${rule}` : rule
}
/** Any one of them can answer: since when is said once, for all of them. */
const together = (step: RouteStep): boolean => step.need === 'one' && step.people.length > 1
/** What of it is not so for this one of them: they took over later, or were reminded. */
function apartOf(person: RoutePerson): string {
  const { since } = standing.value
  const words = askedOf(person).slice(since && heldSince(person, since) === since ? 1 : 0).join(', ')
  return words.charAt(0).toLocaleUpperCase(locale.value) + words.slice(1)
}

/** The whole route in one sentence: the name of the compact form, and what is said when it moves on. */
const sentence = computed(() => {
  if (props.withdrawnAt) return t('ui.routeWithdrawn', { when: moment(props.withdrawnAt) })
  if (finished.value) return t('ui.routeDone')
  const step = props.steps.length > 0 && t('ui.stepOf', { n: standing.value.at + 1, total: props.steps.length })
  const last = rows.value[standing.value.at]!
  const names = namesOf(waitingFor(props.steps, props.askedBy), locale.value, last.need === 'one' ? 'disjunction' : 'conjunction')
  const who = [names ? t('ui.routeWaits', { who: names }) : last.people.length === 0 && t('ui.routeNobody'), until.value && t('ui.due', { when: until.value.text })].filter(Boolean).join(', ')
  return [step, back.value && t('ui.routeBack', { by: returned.value }), who].filter(Boolean).join('. ')
})

// An answer takes a line away over some people and gives one to others: they go to their new places with what is said about them.
const route = ref<HTMLElement | null>(null)
const stood = new Map<Element, { top: number; turn: boolean }>()
const people = (): HTMLElement[] => [...route.value?.querySelectorAll<HTMLElement>('.ui-approval-route__person') ?? []]
const topOf = (element: Element): number => element.getBoundingClientRect().top - route.value!.getBoundingClientRect().top
onBeforeUpdate(() => {
  stood.clear()
  for (const person of people()) stood.set(person, { top: topOf(person), turn: person.hasAttribute('data-turn') })
})
onUpdated(() => {
  const tempo = route.value && tempoOf(route.value)
  if (!tempo) return
  const id = 'ui-approval-route'
  for (const person of people()) for (const running of person.getAnimations()) if (running.id === id) running.cancel()
  // Read all, then write all.
  const ways = people().map((person) => ({ person, by: (stood.get(person)?.top ?? topOf(person)) - topOf(person) }))
  for (const { person, by } of ways) {
    if (Math.abs(by) <= 1) continue
    person.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { ...tempo, id })
    // Since when it is theirs is a new line: it waits until there is room for it, below the route something of the page stands already.
    if (person.hasAttribute('data-turn') && !stood.get(person)?.turn) person.querySelector('.ui-approval-route__state')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 0.6 * tempo.duration, delay: 0.4 * tempo.duration, easing: tempo.easing, fill: 'backwards' })
  }
})

/** In a cell: at most so many steps and faces of a step. Those that are done go first, those far ahead are a number. */
const [room, faces] = [4, 3]
const hidden = computed(() => (props.steps.length > room ? Math.min(props.steps.length - room + 1, standing.value.at) : 0))
const inCell = computed(() => props.steps.map((step, index) => ({ step, index })).slice(hidden.value, props.steps.length - hidden.value > room ? hidden.value + room - 1 : undefined))
const ahead = computed(() => props.steps.length - hidden.value - inCell.value.length)
</script>

<template>
  <HoverCard v-if="compact" :label="t('ui.route')">
    <button type="button" class="ui-approval-route" data-compact :aria-label="sentence" :data-state="finished ? 'done' : standing.states[standing.at]">
      <span v-if="back && askedBy" class="ui-approval-route__faces" data-state="done"><RouteFace :name="askedBy.name" :src="askedBy.src" :state="turn" /></span>
      <span v-if="hidden > 0" class="ui-approval-route__hidden"><Icon name="check" size="sm" />{{ hidden }}</span>
      <span v-for="{ step, index } in inCell" :key="index" class="ui-approval-route__faces" :data-state="standing.states[index]">
        <RouteFace v-for="person in facesOf(step, faces)" :key="person.name" :name="person.name" :src="person.src" :state="faceOf(person, standing.states[index]!)" />
        <span v-if="shownIn(step).length > faces" class="ui-approval-route__rest">+{{ shownIn(step).length - faces }}</span>
        <Icon v-if="step.people.length === 0" name="circle-dashed" class="ui-approval-route__empty" />
      </span>
      <span v-if="ahead > 0" class="ui-approval-route__ahead">+{{ ahead }}</span>
      <span v-if="steps.length === 0" class="ui-approval-route__state">{{ sentence }}</span>
    </button>
    <template #card>
      <ApprovalRoute class="ui-approval-route__card" :steps="steps" :asked-by="askedBy" :asked-at="askedAt" :due="due" :withdrawn-at="withdrawnAt"><template v-if="$slots.actions" #actions="scope"><slot name="actions" v-bind="scope" /></template></ApprovalRoute>
    </template>
  </HoverCard>

  <div v-else ref="route" class="ui-approval-route" :data-state="finished ? 'done' : standing.states[standing.at]">
    <ol class="ui-approval-route__steps" :aria-label="t('ui.route')">
      <li v-if="askedBy" class="ui-approval-route__step" data-state="done">
        <div class="ui-approval-route__person" :data-turn="back || undefined">
          <RouteFace :name="askedBy.name" :src="askedBy.src" :state="back ? 'waiting' : 'asked'" />
          <div class="ui-approval-route__words">
            <p class="ui-approval-route__name">{{ askedBy.name }}</p>
            <p v-if="back" class="ui-approval-route__state"><RouteWhen :parts="[t(standing.since ? 'ui.routeHasIt' : 'ui.routeBack', { by: returned, when: standing.since && age(standing.since) })]" :until="until" /></p>
            <p v-else class="ui-approval-route__state">{{ askedAt ? t('ui.routeAskedAt', { when: moment(askedAt) }) : t('ui.routeAskedFor') }}</p>
          </div>
        </div>
      </li>
      <li v-for="(step, index) in rows" :key="index" class="ui-approval-route__step" :data-state="standing.states[index]" :aria-current="standing.states[index] === 'waiting' ? 'step' : undefined">
        <Transition name="ui-approval-route__rule">
          <p v-if="ruleOf(step)" class="ui-approval-route__rule">
            {{ ruleOf(step) }}<template v-if="together(step) && standing.states[index] === 'waiting'">. <RouteWhen :parts="askedOf(undefined)" :until="until" /></template>
          </p>
        </Transition>
        <div v-if="step.people.length === 0" class="ui-approval-route__person"><Icon name="circle-dashed" class="ui-approval-route__empty" /><div class="ui-approval-route__words"><p class="ui-approval-route__state"><RouteWhen :parts="[step.title ? `${step.title}: ${t('ui.routeNobody')}` : t('ui.routeNobody')]" :until="index === standing.at ? until : undefined" /></p></div></div>
        <div v-for="person in shownIn(step)" :key="person.name" class="ui-approval-route__person" :data-turn="(standing.states[index] === 'waiting' && !person.answer) || undefined">
          <RouteFace :name="person.name" :src="person.src" :state="faceOf(person, standing.states[index]!)" />
          <div class="ui-approval-route__words">
            <p class="ui-approval-route__who"><span class="ui-approval-route__name">{{ person.name }}</span><span v-if="step.title && step.people.length === 1" class="ui-approval-route__title">{{ step.title }}</span></p>
            <p v-if="person.answer" class="ui-approval-route__state">{{ answerOf(person) }}</p>
            <p v-else-if="standing.states[index] === 'waiting' && !together(step)" class="ui-approval-route__state"><RouteWhen :parts="askedOf(person)" :until="until" /></p>
            <p v-else-if="standing.states[index] === 'waiting' && apartOf(person)" class="ui-approval-route__state">{{ apartOf(person) }}</p>
            <p v-if="person.handedFrom" class="ui-approval-route__state">{{ t('ui.routeHanded', { name: person.handedFrom.name }) }}<template v-if="person.handedFrom.reason">: {{ person.handedFrom.reason }}</template></p>
            <p v-if="person.comment" class="ui-approval-route__comment">{{ person.comment }}</p>
          </div>
          <div v-if="$slots.actions && standing.states[index] === 'waiting' && !person.answer" class="ui-approval-route__actions"><slot name="actions" :person="person" :step="step" :index="index" /></div>
        </div>
      </li>
    </ol>
    <p v-if="withdrawnAt" class="ui-approval-route__withdrawn" aria-hidden="true">{{ sentence }}</p>
    <p class="ui-visually-hidden" role="status">{{ sentence }}</p>
  </div>
</template>

<style scoped>
.ui-approval-route { container-type: inline-size; min-width: 0; max-width: 40rem; font-size: var(--ui-text-sm); }
.ui-approval-route__steps { margin: 0; padding: 0; list-style: none; }
.ui-approval-route__step { position: relative; display: grid; gap: var(--ui-space-3); padding-block-end: var(--ui-space-5); }
.ui-approval-route__step:last-child { padding-block-end: 0; }

/* The way from one step to the next; it fills when the step is done. Two people of one step stand side
   by side in time, so nothing leads from one to the other. */
.ui-approval-route__step:not(:last-child) > .ui-approval-route__person:last-child::before,
.ui-approval-route__step:not(:last-child) > .ui-approval-route__person:last-child::after,
.ui-approval-route__rule::before {
  content: "";
  position: absolute;
  inset-block: calc(1.75rem + var(--ui-space-2)) calc(-1 * var(--ui-space-3));
  inset-inline-start: calc(0.875rem - 1px);
  width: 2px;
  background: var(--ui-track);
}
.ui-approval-route__step:not(:last-child) > .ui-approval-route__person:last-child::after { background: var(--ui-ink-2); scale: 1 0; transform-origin: top; transition: scale max(0.01ms, calc(var(--ui-moves) * var(--ui-duration-slow))) var(--ui-ease); }
.ui-approval-route__step[data-state="done"]:not(:last-child) > .ui-approval-route__person:last-child::after { scale: 1 1; }
/* A line of words between two steps: the way goes on beside it. Over the first step nothing leads there. */
.ui-approval-route__step:first-child > .ui-approval-route__rule::before { display: none; }
.ui-approval-route__rule::before { inset-block: calc(-1 * var(--ui-space-2)) var(--ui-space-1); }
.ui-approval-route__step:not([data-state="next"]) > .ui-approval-route__rule::before { background: var(--ui-ink-2); }

.ui-approval-route__person { position: relative; display: grid; grid-template-columns: 1.75rem minmax(0, 1fr) auto; align-items: start; column-gap: var(--ui-space-3); }
/* A name alone is as high as the face: room for the way below it. */
.ui-approval-route__step:not(:last-child) > .ui-approval-route__person:last-child { min-height: 2.5rem; }
.ui-approval-route__words { min-width: 0; overflow-wrap: anywhere; padding-block-start: calc((1.75rem - 1lh) / 2); }
.ui-approval-route__who { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-2); }
.ui-approval-route__name { color: var(--ui-ink-2); }
.ui-approval-route__step[data-state="done"] .ui-approval-route__name { color: var(--ui-ink); }
[data-turn] .ui-approval-route__name { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.ui-approval-route__state { color: var(--ui-muted); }
/* Where a face will be. */
.ui-approval-route__empty { width: 1.75rem; height: 1.75rem; color: var(--ui-border-strong); }
.ui-approval-route__comment { max-width: var(--ui-measure); margin-block-start: var(--ui-space-1); color: var(--ui-ink); white-space: pre-line; text-wrap: pretty; }
.ui-approval-route__rule { position: relative; margin-block-end: calc(-1 * var(--ui-space-1)); padding-inline-start: calc(1.75rem + var(--ui-space-3)); color: var(--ui-muted); }
/* What it took is said no longer: it fades where it stood, while the people come up to its place. */
.ui-approval-route__rule-leave-active { position: absolute; inset-inline: 0; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-approval-route__rule-leave-to { opacity: 0; }
.ui-approval-route__title { color: var(--ui-muted); }
.ui-approval-route__withdrawn { margin-block-start: var(--ui-space-3); }
.ui-approval-route__actions { display: flex; gap: var(--ui-space-2); }

/* On the card, which is as wide as what is in it. */
.ui-approval-route__card { width: 20rem; max-width: 100%; }

/* ---- one row of faces ---- */
/* Ring and sign stand over the faces; the room for them is its own, for a cell may cut what sticks out. */
.ui-approval-route[data-compact] { container-type: normal; border: 0; border-radius: var(--ui-radius-control); background: none; color: inherit; font: inherit; font-size: var(--ui-text-sm); text-align: start; cursor: pointer; display: inline-flex; flex-wrap: wrap; align-items: center; row-gap: var(--ui-space-2); padding: 0.1875rem 0.25rem 0.25rem 0.1875rem; vertical-align: middle; }
.ui-approval-route__faces { display: inline-flex; align-items: center; }
/* The sign of one beside the ring of the next. */
.ui-approval-route__faces > * + * { margin-inline-start: 0.625rem; }
.ui-approval-route__faces + .ui-approval-route__faces::before { content: ""; width: var(--ui-space-3); height: 2px; margin-inline: 0.375rem 0.3125rem; background: var(--ui-track); transition: background-color var(--ui-duration-slow) var(--ui-ease); }
.ui-approval-route__faces + .ui-approval-route__faces:not([data-state="next"])::before { background: var(--ui-ink-2); }
.ui-approval-route__hidden { display: inline-flex; align-items: center; gap: 0.125rem; margin-inline-end: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-approval-route__hidden + .ui-approval-route__faces::before { display: none; }
.ui-approval-route__ahead { margin-inline-start: var(--ui-space-2); }
.ui-approval-route__rest { margin-inline-start: var(--ui-space-1); }
.ui-approval-route :is(.ui-approval-route__rest, .ui-approval-route__ahead) { color: var(--ui-muted); font-size: var(--ui-text-xs); }

@media (pointer: coarse) { .ui-approval-route[data-compact] { min-height: var(--ui-touch-min); } }
/* A Table on a phone lets what can be pressed reach over the lines around it, as high as text: faces and signs are higher. */
@media (pointer: coarse) and (max-width: 40rem) { .ui-approval-route[data-compact] { margin-block: 0.4375rem; } }

/* Without grounds the way would be gone. */
@media (forced-colors: active) {
  .ui-approval-route :is(.ui-approval-route__person, .ui-approval-route__rule, .ui-approval-route__faces)::before { forced-color-adjust: none; background-color: GrayText; }
  .ui-approval-route__faces::before { --ui-ink-2: CanvasText; }
  .ui-approval-route .ui-approval-route__person::after { forced-color-adjust: none; background-color: CanvasText; }
}

@container (max-width: 26rem) {
  .ui-approval-route__person { grid-template-columns: 1.75rem minmax(0, 1fr); }
  .ui-approval-route__actions { grid-column: 2; margin-block-start: var(--ui-space-2); }
}
</style>

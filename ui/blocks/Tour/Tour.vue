<script setup lang="ts">
// Tour: a DrivePlan as a walk the person does themselves (D25). A Spotlight at every stop says what to
// do; the tour goes on when it is done, whichever way: a press, a value, Next, or because what comes
// next is there already. It goes to other pages by itself and lives on through a reload. The steps are walk.ts.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Spotlight from '../../Spotlight/Spotlight.vue'
import type { DrivePlan } from '../../agent/types'
import { countOf, keep, keptOf, outlineOf, settle, stopsOf } from './tour'
import { useWalk } from './walk'

const props = defineProps<{
  /** The steps; `null` ends the tour without a word. */
  plan: DrivePlan | null
  /** A name for it in this browser: it goes on after a reload or on another page, and `tourSeen(name)` knows it later. */
  remember?: string | undefined
  /** The button does the step for a person who does not want to: for a demonstration, not for real data. */
  acts?: boolean | undefined
  /** A last sentence in the middle of the page, with a way back to the start. */
  closing?: string | undefined
}>()

const emit = defineEmits<{
  /** A stop begins. */
  step: [index: number]
  /** The last one is done. */
  done: []
  /** The person left at this stop. */
  close: [index: number]
}>()

const { t } = useI18n()
const spotlight = useTemplateRef<{ focus(): void }>('spotlight')
/** After the last stop: the closing word stands there. */
const over = ref(false)

const { stops, index, stop, sight, going, leaving, waits, passable, needed, holds, strayed, refused, back, elsewhere, does, skips, go, goBack, next, found, acted, set, leave } = useWalk({
  acts: () => props.acts === true,
  begins(at) {
    if (props.remember) keep(props.remember, { outline: outlineOf(props.plan), index: at })
    emit('step', at)
  },
  stands(at, path) {
    if (props.remember) keep(props.remember, { outline: outlineOf(props.plan), index: at, path })
  },
  ends() {
    leave()
    if (props.closing) over.value = true
    else finish()
  },
})
/** A field the page insists on, still empty: the sentence says what to do, and passing over it would only end in its complaint. */
const asked = computed(() => needed.value && !holds.value && !does.value && sight.value === 'there' && stop.value?.until === 'value')
/** Passing over it would lead to nothing that can be shown: a form that was not opened, a row that was not made. */
const sole = computed(() => sight.value === 'there' && ['press', 'done'].includes(stop.value?.until ?? '') && !does.value && !passable.value)
/** The target went with the press that did the step, and there is nothing to look for here any more, after the last one or before the tour leaves the page: the card goes with it. */
const went = ref(false)
const parting = computed(() => went.value && (leaving.value || (going.value && !waits.value && index.value === stops.value.length - 1)))
function see(there: boolean): void {
  went.value = !there
  found(there)
}
const answers = computed(() => stop.value !== undefined && sight.value !== 'looking' && (stop.value.until !== 'there' || sight.value === 'gone') && !waits.value && !asked.value && !sole.value)
const count = computed(() => countOf(stops.value, index.value ?? 0))

const words = computed(() => (over.value ? props.closing ?? '' : waits.value ? t('ui.tourWaits') : strayed.value ? t('ui.tourElsewhere') : refused.value || (stop.value?.text ?? '')))
const missing = computed(() => {
  if (['there', 'done'].includes(stop.value?.until ?? '') && sight.value !== 'gone' && stop.value?.text) return stop.value.text
  if (waits.value) return t('ui.tourWaits')
  if (sight.value !== 'gone') return t('ui.planLooking')
  return elsewhere.value === undefined ? t('ui.notHereYet') : t('ui.tourElsewhere')
})
/** What the button of this stop does, in a word. One stop alone is a hint: there is nothing to pass over. */
const nextLabel = computed(() => {
  if (sight.value === 'gone' && elsewhere.value !== undefined) return t('ui.tourThere')
  if (does.value) return t('ui.tourDo')
  if (count.value.total === 1) return t('ui.tourGotIt')
  if (skips.value) return t('ui.tourSkip')
  return index.value === stops.value.length - 1 ? t('ui.done') : t('ui.next')
})

/** Passing over is the exception; the way to the right page and a hint's only button are not. */
const quiet = computed(() => skips.value && count.value.total > 1 && !(sight.value === 'gone' && elsewhere.value !== undefined))

function finish(): void {
  over.value = false
  if (props.remember) settle(props.remember)
  emit('done')
}
function close(): void {
  if (over.value) return finish()
  const at = index.value ?? 0
  leave()
  if (props.remember) settle(props.remember)
  emit('close', at)
}
function restart(): void {
  over.value = false
  go(0)
}

watch(() => outlineOf(props.plan), (outline) => {
  over.value = false
  set(props.plan ? stopsOf(props.plan) : [], props.remember ? keptOf(props.remember, outline) : undefined)
}, { immediate: true })
// The same stops with other words: the language changed, or a figure in them. What the person's own press has just
// changed is not told at the stop they are leaving; Spotlight says a moment after the press that it was one.
const reword = (): void => { if (props.plan && !going.value) stops.value = stopsOf(props.plan) }
watch(() => props.plan, () => setTimeout(reword))
watch(going, reword)
// The button that was pressed may be gone at the next stop; the keyboard stays in the bubble.
watch([index, over, sight, nextLabel], async () => {
  const held = document.activeElement?.closest('.ui-spotlight__bubble')
  await nextTick()
  if (held?.isConnected && !held.contains(document.activeElement) && document.activeElement === document.body) spotlight.value?.focus()
})
</script>

<template>
  <Spotlight
    ref="spotlight" :open="over || (stop !== undefined && !parting)" :target="strayed ? null : stop?.target ?? null" :text="words" :missing-text="missing"
    :step="stop && stop.until !== 'there' && count.total > 1 ? count.step : undefined" :total="count.total" :wide="stop?.until === 'done'" :clear="stop?.clear" :close-label="t(over ? 'ui.close' : 'ui.tourLeave')"
    :can-next="answers" :can-back="back !== undefined && !waits" @next="next" @back="goBack" @close="close" @acted="acted" @found="see"
  >
    <template #actions>
      <template v-if="over">
        <Button size="sm" variant="ghost" @click="restart">{{ t('ui.tourAgain') }}</Button>
        <Button size="sm" variant="primary" @click="finish">{{ t('ui.close') }}</Button>
      </template>
      <template v-else-if="stop">
        <Button v-if="back !== undefined && !waits" size="sm" variant="ghost" :disabled="going" @click="goBack">{{ t('ui.back') }}</Button>
        <Button v-if="answers" size="sm" :variant="quiet ? 'secondary' : 'primary'" :disabled="going" @click="next">{{ nextLabel }}</Button>
      </template>
    </template>
  </Spotlight>
</template>

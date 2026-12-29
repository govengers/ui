<script setup lang="ts">
// Draws a running story: a Spotlight on each step, which a press on its target, a change of its
// field or the button moves on. With a `tour` (the collection's Tour block) that runs the story, as
// long as the story does not set the clock: it takes `plan`, a DrivePlan, and emits `done` and `close`.
import { computed, onBeforeUnmount, onMounted, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { resolveTarget } from '../../../ui/agent/types'
import Spotlight from '../../../ui/Spotlight/Spotlight.vue'
import { toast, toasts } from '../../../ui/Toast/toast'
import type { Story } from './sample'
import { planOf, type StoryRun } from './story'

const props = defineProps<{ run: StoryRun; story: Story; tour?: Component | undefined }>()
const { t } = useI18n()
const step = computed(() => props.run.current.value)
const label = computed(() => (!step.value ? undefined : step.value.number === step.value.total ? t('ui.done') : step.value.look || props.run.lost.value ? t('ui.next') : t('ui.go')))

const Tour = computed(() => (props.story.steps.some((each) => each.clock !== undefined) ? undefined : props.tour))

/** The person did what the step asks: seen before the application acts on it, gone on after. */
function heard(event: Event): void {
  if (step.value === undefined || step.value.look || step.value.wait || step.value.until || Tour.value) return
  const field = step.value.value !== undefined
  if (field !== (event.type === 'change')) return
  const did = step.value
  const target = resolveTarget(did.target)
  // A press on a row presses the link in it, too: that is one step, not two.
  if (target && event.target instanceof Node && target.contains(event.target)) setTimeout(() => void (step.value === did && props.run.next()))
}
onMounted(() => {
  document.addEventListener('click', heard, true)
  document.addEventListener('change', heard, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', heard, true)
  document.removeEventListener('change', heard, true)
})
/** What the application says of the last press, with its way back, is worth more than the end of the round. */
watch(() => props.run.done.value, (done) => { if (done && toasts.length === 0) toast({ message: t('sample.storyDone') }) })
</script>

<template>
  <component :is="Tour" v-if="Tour && step" :plan="planOf(story, run.steps)" acts @done="run.finish()" @close="run.stop()" />
  <Spotlight
    v-else
    :target="step?.target ?? null"
    :text="run.lost.value ? t('sample.storyLost') : step?.text ?? ''"
    :step="step?.number"
    :total="step?.total"
    :next-label="label"
    :can-next="!step?.wait || run.lost.value"
    @next="run.lost.value ? run.next() : run.go()"
    @close="run.stop()"
  />
</template>

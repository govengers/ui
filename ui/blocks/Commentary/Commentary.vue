<script setup lang="ts">
// Commentary: a developer uses the application and says what they think of it. The voice is recorded, and
// beside it, on one clock, where the pointer rests, what is pressed, typed into and opened, so that "this
// button" is a button with a name and a file. It stands at the side of the window, for developers only:
// ui/stage.ts says where.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Popover from '../../Popover/Popover.vue'
import { formatSpan } from '../../format'
import { topModal } from '../../modal'
import { useShortcuts } from '../../shortcuts'
import CommentaryDone from './CommentaryDone.vue'
import CommentaryStart, { type Choice } from './CommentaryStart.vue'
import { useEdge } from './edge'
import { picturable } from './pictures'
import { clock, commentary, type Problem, type Recorder } from './recorder'

const props = defineProps<{
  /** What it is called in the recording; the address without it. */
  app?: string | undefined
  /** The build, `import.meta.env.VITE_APP_VERSION`. */
  version?: string | undefined
  /** Errors and failed requests the application has collected: `() => feedbackBuffer()?.entries() ?? []`. */
  problems?: (() => readonly Problem[]) | undefined
  /** It stands in the page instead of at the side of the window, and answers no keys. Docs only. */
  preview?: boolean | undefined
  /** The recorder it shows; the one of this tab without it. Tests and docs only. */
  recorder?: Recorder | undefined
}>()

const { t, locale } = useI18n()
const recorder = props.recorder ?? commentary
const { state } = recorder
const live = computed(() => state.phase === 'recording' || state.phase === 'paused')
const open = ref(false)
/** A browser that a script drives has nobody who speaks, and its pictures are of the page. */
const nobody = !props.preview && navigator.webdriver === true

// ---- What is pointed at ----

const aimed = shallowRef<{ box: DOMRect; done: boolean }>()
let fading: ReturnType<typeof setTimeout> | undefined
/** `done`: it was pointed at or marked. The frame stays for a moment, or nobody knows that it was. */
function aim(box: DOMRect | null, done = false): void {
  if (!done && aimed.value?.done) return
  clearTimeout(fading)
  aimed.value = box ? { box, done } : undefined
  if (done) fading = setTimeout(() => { aimed.value = undefined }, 700)
}
onBeforeUnmount(() => clearTimeout(fading))
const frame = computed(() => (aimed.value ? { insetInlineStart: 0, insetBlockStart: 0, translate: `${aimed.value.box.x}px ${aimed.value.box.y}px`, inlineSize: `${aimed.value.box.width}px`, blockSize: `${aimed.value.box.height}px` } : undefined))

// ---- Start, stop, mark ----

const about = () => ({ app: props.app ?? location.host, build: props.version, language: locale.value, problems: props.problems, aim })
const end = ref<InstanceType<typeof Button> | null>(null)
async function start(choice: Choice): Promise<void> {
  await recorder.start({ ...about(), ...choice })
  if (!live.value) return
  open.value = false
  await nextTick()
  // The panel has gone with the press that started it.
  ;(end.value?.$el as HTMLElement | undefined)?.focus()
}
const stop = async (): Promise<void> => {
  await recorder.finish()
  await nextTick()
  open.value = true
}
/** The same key: it opens the panel, for the browser asks for the microphone only after somebody has read why. */
function toggle(): void {
  if (live.value) void stop()
  else open.value = !open.value
}
function close(): void {
  open.value = false
  void recorder.close()
}
const again = (): void => { void recorder.close() }

let gone = (): void => undefined
onMounted(() => {
  if (props.preview) return
  gone = recorder.shown()
  void recorder.resume(about())
})
onBeforeUnmount(() => gone())

if (!props.preview) {
  useShortcuts(() => t('ui.commentary'), () => [
    { keys: 'mod+shift+k', label: t(live.value ? 'ui.commentaryStop' : 'ui.commentary'), inFields: true, run: toggle },
    { keys: 'mod+shift+m', label: t('ui.commentaryMark'), inFields: true, when: state.phase === 'recording', run: () => recorder.mark() },
  ], { overModals: true })
}

// ---- The time ----

const spoken = ref(0)
const tell = (): void => { spoken.value = Math.floor((state.spoken + (state.since === undefined ? 0 : clock() - state.since)) / 1000) }
watch(() => [state.phase, state.since, state.spoken], tell, { immediate: true })
const telling = setInterval(tell, 250)
onBeforeUnmount(() => clearInterval(telling))
const time = computed(() => `${Math.floor(spoken.value / 60)}:${String(spoken.value % 60).padStart(2, '0')}`)

// ---- Over everything, and in the dialog that is open: the page around it takes no press ----

const { place, onPointerdown, onKeydown } = useEdge()
const root = ref<HTMLElement | null>(null)
async function raise(): Promise<void> {
  await nextTick()
  if (!props.preview && !root.value?.matches(':popover-open')) root.value?.showPopover?.()
}
onMounted(raise)
watch(topModal, raise, { flush: 'post' })
/** What somebody has to know now, the most pressing first. */
const said = computed(() => (state.trouble === 'gone' ? t('ui.commentaryGone') : state.silent ? t('ui.commentarySilent') : state.fleeting ? t('ui.commentaryFleeting') : ''))
const status = computed(() => ({ idle: '', starting: '', recording: t('ui.commentaryRuns'), paused: t('ui.commentaryPaused'), handing: t('ui.commentaryHanding'), done: '' })[state.phase])
</script>

<template>
  <Teleport v-if="!nobody" :to="topModal ?? 'body'" :disabled="preview || !topModal">
    <div ref="root" class="ui-commentary" data-commentary :popover="preview ? undefined : 'manual'" :data-preview="preview || undefined">
      <div v-if="frame" class="ui-commentary__frame" :data-done="aimed?.done || undefined" :style="frame" />
      <div class="ui-commentary__edge" :data-phase="state.phase" :data-side="place.side" :style="{ '--_at': place.at }" @pointerdown="onPointerdown" @keydown="onKeydown">
        <Popover v-if="!live" v-model="open" :title="state.phase === 'done' ? t(state.handed?.to === 'file' ? 'ui.commentarySaved' : 'ui.commentaryHanded') : t('ui.commentary')" :placement="place.side === 'end' ? 'start' : 'end'">
          <template #trigger="{ toggle: press, expanded }">
            <Button variant="ghost" class="ui-commentary__tab" :label="state.phase === 'handing' ? t('ui.commentaryHanding') : t('ui.commentary')" keys="mod+shift+k" :loading="state.phase === 'handing'" v-bind="expanded" @click="press"><template #icon><Icon name="mic" /></template></Button>
          </template>
          <CommentaryDone v-if="state.phase === 'done' && state.handed" :handed="state.handed" :refused="state.refused" @save-again="recorder.saveAgain()" />
          <CommentaryStart v-else :state="state" @start="start" @hand-over="recorder.handOver($event)" @forget="recorder.forget($event)" />
          <template v-if="state.phase === 'done'" #actions>
            <Button variant="ghost" @click="again">{{ t('ui.commentaryAgain') }}</Button>
            <Button @click="close">{{ t('ui.close') }}</Button>
          </template>
        </Popover>
        <section v-else class="ui-commentary__live" :aria-label="t('ui.commentary')">
          <span class="ui-commentary__voice" :data-silent="state.silent || undefined" aria-hidden="true">
            <Icon :name="state.silent || state.phase === 'paused' ? 'mic-off' : 'mic'" />
            <span class="ui-commentary__level"><span :style="{ '--_level': state.level }" /></span>
          </span>
          <time class="ui-commentary__time" :datetime="`PT${spoken}S`" :aria-label="formatSpan(spoken)">{{ time }}</time>
          <Button variant="ghost" :label="t('ui.commentaryMark')" keys="mod+shift+m" :disabled="state.phase === 'paused'" @click="recorder.mark()"><template #icon><Icon name="flag" /></template></Button>
          <Button v-if="!state.pictures && picturable()" variant="ghost" :label="t('ui.commentaryPictures')" @click="recorder.picture()"><template #icon><Icon name="image" /></template></Button>
          <Button variant="ghost" :label="t(state.phase === 'paused' ? 'ui.commentaryGoOn' : 'ui.commentaryPause')" @click="state.phase === 'paused' ? recorder.goOn() : recorder.pause()"><template #icon><Icon :name="state.phase === 'paused' ? 'play' : 'pause'" /></template></Button>
          <Button ref="end" variant="ghost" class="ui-commentary__stop" :label="t('ui.commentaryStop')" keys="mod+shift+k" @click="stop"><template #icon><Icon name="circle-stop" /></template></Button>
          <p v-if="said" class="ui-commentary__said">{{ said }}</p>
        </section>
        <p class="ui-visually-hidden" role="status">{{ said || status }}</p>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* The whole window, and no press of it: only what stands at the edge takes one. */
.ui-commentary { position: fixed; inset: 0; width: auto; height: auto; margin: 0; padding: 0; border: 0; overflow: visible; background: none; color: var(--ui-ink); pointer-events: none; }
.ui-commentary:not(:popover-open):not([data-preview]) { display: none; }
.ui-commentary::backdrop { display: none; }
.ui-commentary[data-preview] { position: relative; min-height: 14rem; }

.ui-commentary__edge {
  position: absolute; inset-block-start: calc(var(--_at) * 100%); translate: 0 -50%; pointer-events: auto; touch-action: none;
  border: var(--ui-border-width) solid var(--ui-raised-line); background: var(--ui-raised); box-shadow: var(--ui-shadow-md); --ui-button-ghost-ink: initial;
}
.ui-commentary__edge[data-side="end"] { inset-inline-end: 0; border-inline-end: 0; border-start-start-radius: var(--ui-radius-card); border-end-start-radius: var(--ui-radius-card); }
.ui-commentary__edge[data-side="start"] { inset-inline-start: 0; border-inline-start: 0; border-start-end-radius: var(--ui-radius-card); border-end-end-radius: var(--ui-radius-card); }

.ui-commentary__live { display: grid; justify-items: center; gap: var(--ui-space-1); padding: var(--ui-space-2) var(--ui-space-1); }
.ui-commentary__voice { display: grid; justify-items: center; gap: var(--ui-space-1); color: var(--ui-danger); cursor: grab; }
[data-phase="paused"] .ui-commentary__voice { color: var(--ui-muted); }
.ui-commentary__voice[data-silent] { color: var(--ui-warning); }
.ui-commentary__level { inline-size: 1.5rem; block-size: 0.25rem; border-radius: var(--ui-radius-pill); background: var(--ui-surface-3); overflow: hidden; }
.ui-commentary__level > span { display: block; block-size: 100%; background: currentColor; transform-origin: left; scale: var(--_level) 1; transition: scale var(--ui-duration-fast) linear; }
[dir="rtl"] .ui-commentary__level > span { transform-origin: right; }
.ui-commentary__time { font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; cursor: grab; }
.ui-commentary__stop :deep(.ui-icon) { color: var(--ui-danger); }

.ui-commentary__said { position: absolute; inset-block-start: 0; inline-size: max-content; max-inline-size: 16rem; padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-card); background: var(--ui-warning-soft); color: var(--ui-on-warning-soft); font-size: var(--ui-text-sm); }
[data-side="end"] .ui-commentary__said { inset-inline-end: calc(100% + var(--ui-space-2)); }
[data-side="start"] .ui-commentary__said { inset-inline-start: calc(100% + var(--ui-space-2)); }

.ui-commentary__frame { position: absolute; outline: 2px dashed var(--ui-accent); outline-offset: 2px; border-radius: var(--ui-radius-control); }
.ui-commentary__frame[data-done] { outline-style: solid; }
@media print { .ui-commentary { display: none; } }
@media (forced-colors: active) { .ui-commentary__level > span { background: CanvasText; } }
</style>

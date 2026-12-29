<script setup lang="ts">
// One example alone in its document: the frame in a stage, or a tab of its own. It does what the page
// around it says and answers with its height.
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onErrorCaptured, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { pages, previews } from 'virtual:previews'
import { pieces } from 'virtual:pieces'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Toast from '../../../../ui/Toast/Toast.vue'
import { atOnce } from '../../../../ui/theme'
import { preset } from '../../presets'
import LedTo from './LedTo.vue'
import { override } from './overrides'
import { hush, stay } from './quiet'
import { isForm, wantsRoom } from './room'
import { roomOfSheet, tallest, type FromStage, type StageState, type ToStage } from './stage-frame'

const props = defineProps<{ start: StageState }>()
const state = reactive({ ...props.start })
const entry = computed(() => pieces.find(({ path }) => path === state.piece))
const failed = ref<string>()

const view = computed(() => {
  const { piece, example } = state
  if (!entry.value?.preview) return undefined
  return defineAsyncComponent(async () => {
    if (example === 0) return (await previews[piece]!()).default
    const found = (await pages[piece]!()).examples[example]
    if (!found) throw new Error(`${piece} has no example ${example + 1}`)
    return (await found.load()).default
  })
})
onErrorCaptured(error => {
  console.error(error)
  failed.value = error instanceof Error ? error.message : String(error)
  say({ from: 'stage', failed: failed.value })
  return false
})
watch(() => [state.piece, state.example, state.run, state.props], () => { failed.value = undefined })

watchEffect(() => override(state.props))
watchEffect(() => { preset.value = state.look })
const { locale } = useI18n({ useScope: 'global' })
watchEffect(() => { locale.value = state.lang; document.documentElement.lang = state.lang })
const attribute = (name: string, value: string | undefined): void => {
  if (value === undefined) document.documentElement.removeAttribute(name)
  else document.documentElement.setAttribute(name, value)
}
watch(() => state.theme, theme => atOnce(() => attribute('data-theme', theme === 'auto' ? undefined : theme)), { immediate: true })
watchEffect(() => {
  attribute('data-density', state.density === 'compact' ? 'compact' : undefined)
  attribute('dir', state.dir === 'rtl' ? 'rtl' : undefined)
  attribute('data-motion', state.motion === 'reduced' ? 'reduced' : state.motion === 'system' ? undefined : 'full')
})
/** Five times slower: the times of the look, multiplied on the document that all others are computed from. */
const times = ['--ui-duration-fast', '--ui-duration', '--ui-duration-slow', '--ui-duration-spring']
watch(() => [state.motion, preset.value], async () => {
  const { style } = document.documentElement
  for (const name of times) style.removeProperty(name)
  if (state.motion !== 'slow') return
  await nextTick()
  for (const name of times) {
    const time = getComputedStyle(document.documentElement).getPropertyValue(name)
    style.setProperty(name, `calc(${time} * 5)`)
  }
}, { immediate: true, flush: 'post' })

function say(message: FromStage): void {
  if (window.parent !== window) window.parent.postMessage(message, location.origin)
}
// Another piece, or the same one again, stands at its own address, and no link of it has been pressed yet.
const [route, router] = [useRoute(), useRouter()]
watch(() => [state.piece, state.example, state.run], () => void router.replace(`/${state.piece}`))
const led = computed(() => (route.matched.length === 0 || route.path === `/${state.piece}` ? undefined : route.fullPath))
watch(led, to => say({ from: 'stage', led: to ?? null }))
/** In a tab of its own nothing around it says so. */
const alone = window.parent === window

function hear(event: MessageEvent<ToStage>): void {
  if (event.origin !== location.origin || event.source !== window.parent || event.data?.to !== 'stage') return
  Object.assign(state, event.data.state)
}

const box = ref<HTMLElement>()

/** Presses what opens the piece, as a person would, once the example stands. */
async function open(): Promise<void> {
  const { behind } = entry.value ?? {}
  const { piece, run } = state
  if (!behind || !state.open || state.example !== 0) return
  for (let frames = 0; frames < 60 && !box.value?.querySelector('button'); frames += 1) await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  if (piece !== state.piece || run !== state.run || document.querySelector(':popover-open, dialog[open]')) return
  const button = box.value?.querySelector<HTMLElement>('[aria-haspopup]') ?? box.value?.querySelector('button')
  if (behind === 'hover') button?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  else button?.click()
}
/**
 * Out of sight a panel closes with its button. A picture is made before anybody has scrolled to it, and
 * nobody can press in it: the example begins again when the button comes into sight.
 */
let away = false
const sight = new IntersectionObserver(entries => {
  const { isIntersecting } = entries.at(-1)!
  if (isIntersecting && away) { sight.disconnect(); state.run += 1 }
  away = !isIntersecting
})
function comeBack({ newState, target }: Event & { newState?: string }): void {
  const button = (target as HTMLElement).parentElement?.firstElementChild
  if (newState !== 'closed' || !button || !window.frameElement?.closest('[inert]')) return
  away = false
  sight.disconnect()
  sight.observe(button)
}
/** Where the example stood when a panel found too little room: it stays there while the frame grows, under the pointer that pressed. */
const held = ref<number>()
watch(() => [state.piece, state.example, state.run], () => { held.value = undefined })
let across = window.innerWidth
/** A panel that fits neither under nor over its trigger would lie over it, or lose its end: the frame gets as high as it takes. In an
    application the page scrolls for that, and a frame has nothing to scroll. */
function makeRoom(): void {
  if (window.parent === window || !box.value) return
  const open = [...document.querySelectorAll<HTMLElement>('[popover][id][data-placement]:popover-open')].filter(({ dataset }) => dataset['placement'] !== 'start' && dataset['placement'] !== 'end')
  if (across !== window.innerWidth && open.length === 0) held.value = undefined
  across = window.innerWidth
  // A sheet covers its trigger and scrolls: it wants the frame as high as what it holds, and its foot is that of the frame.
  const sheet = entry.value?.tier === 'page' ? undefined : [...document.querySelectorAll<HTMLElement>('dialog.ui-sheet[data-side="bottom"][open]:not([data-inline])')].at(-1)
  if (sheet) {
    const needs = [sheet, ...sheet.querySelectorAll('.ui-dialog__body')].reduce((sum, { scrollHeight, clientHeight }) => sum + scrollHeight - clientHeight, sheet.offsetHeight)
    held.value ??= box.value.offsetTop
    return say({ from: 'stage', room: roomOfSheet(needs, window.innerHeight) })
  }
  const wants = open.flatMap(panel => {
    const trigger = document.querySelector(`[aria-controls="${CSS.escape(panel.id)}"][aria-expanded="true"]`)
    if (!trigger) return []
    const { maxHeight } = panel.style
    panel.style.maxHeight = ''
    const needs = panel.offsetHeight
    panel.style.maxHeight = maxHeight
    const { top, bottom } = trigger.getBoundingClientRect()
    return needs + 12 > Math.max(top, window.innerHeight - bottom) ? [{ from: top + window.scrollY, to: bottom + window.scrollY + needs + 24 }] : []
  })
  if (wants.length === 0) return
  const [start, end] = [Math.min(...wants.map(({ from }) => from)), Math.ceil(Math.max(...wants.map(({ to }) => to)))]
  // Where the highest frame is too low for it the example goes up as far as that takes, but stays on the stage.
  const top = box.value.offsetTop
  held.value = Math.max(Math.min(top, 16), top - Math.max(0, end - tallest))
  const up = top - held.value
  say({ from: 'stage', room: { from: start - up, to: end - up } })
}
// What opens or starts by itself leaves the focus on the page around it, until somebody is at work here.
hush(window.parent !== window)
stay()
const touches = ['pointerdown', 'keydown', 'focusin'] as const
const speak = (): void => hush(false)
watch(() => [state.piece, state.run, state.open], () => void open(), { flush: 'post' })
/** It gets the width of a form with a list beside it, and takes as much of that as it may (room.ts). */
const roomy = ref(false)
watch(() => [state.piece, state.example], () => { roomy.value = false })
const observer = new ResizeObserver(([size]) => {
  if (!size) return
  roomy.value ||= !entry.value?.wide && !entry.value?.behind && (isForm(box.value!) || wantsRoom(box.value!, 'min(100%, 44rem)'))
  say({ from: 'stage', height: Math.ceil(size.contentRect.height) })
})
onMounted(() => {
  window.addEventListener('message', hear)
  for (const name of touches) window.addEventListener(name, speak, true)
  window.addEventListener('toggle', makeRoom, true)
  window.addEventListener('beforetoggle', comeBack, true)
  window.addEventListener('resize', makeRoom)
  observer.observe(box.value!)
  say({ from: 'stage', ready: true })
  void open()
})
onBeforeUnmount(() => { window.removeEventListener('message', hear); for (const name of touches) window.removeEventListener(name, speak, true); window.removeEventListener('toggle', makeRoom, true); window.removeEventListener('beforetoggle', comeBack, true); window.removeEventListener('resize', makeRoom); observer.disconnect(); sight.disconnect() })
</script>

<template>
  <main class="stage" :data-page="entry?.tier === 'page' ? '' : undefined" :data-wide="entry?.wide && !entry.behind ? '' : undefined" :data-behind="entry?.behind && state.example === 0 ? '' : undefined" :style="held === undefined ? undefined : { alignContent: 'start', gridTemplateRows: 'none', paddingBlockStart: `${held}px` }">
    <div ref="box" class="box" :data-roomy="roomy || undefined">
      <EmptyState v-if="failed" kind="failed" title="This example does not start" :description="failed" />
      <component :is="view" v-else-if="view" :key="`${state.piece} ${state.example} ${state.run}`" />
      <EmptyState v-else kind="not-found" title="Nothing to show" :description="entry ? `${entry.name} has no picture: it is code that pieces share.` : `There is no piece at ${state.piece}.`" />
    </div>
    <LedTo v-if="alone" alone :to="led" />
    <Toast />
  </main>
</template>

<style scoped>
.stage { display: grid; min-height: 100dvh; align-content: center; justify-items: center; padding: var(--ui-space-6); }
.box { width: fit-content; min-width: min(100%, 18rem); max-width: 100%; }
.box[data-roomy] { width: min(100%, 44rem); }
.stage[data-wide] .box { width: 100%; max-width: 70rem; }
/* An example that is narrower than the width it was given stands in the middle, as one that brings its own. */
.box > :deep(:where(:only-child)) { margin-inline: auto; }
/* What opens under its button gets the room there, all of it: a strip above the button would cut the panel. */
.stage[data-behind] { align-content: start; }
/* A page brings its own margins and starts at the top. */
.stage[data-page] { display: block; padding: 0; }
.stage[data-page] .box { max-width: none; }
/* A box of its own (a window, a sheet of paper) is the stage, not a second one on it. */
.stage:has(> .box > .frame:not(.low)) { padding: 0; align-content: start; }
.stage > .box:has(> .frame:not(.low)) { width: 100%; max-width: none; }
.stage > .box > :deep(.frame:not(.low)) { max-inline-size: none; border: 0; border-radius: 0; }
@media (max-width: 40rem) {
  .stage:not([data-page]):not(:has(> .box > .frame:not(.low))) { padding: var(--ui-space-4); }
}
</style>

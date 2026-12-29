<script setup lang="ts">
// The root of a sample's document: the view in its shell, and what an application has once: the
// toasts, the history behind Undo, the list of the keys, the story.
import { computed, inject, nextTick, onScopeDispose, ref, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView, useRoute, useRouter } from 'vue-router'
import ShortcutSheet from '../../../ui/ShortcutSheet/ShortcutSheet.vue'
import Toast from '../../../ui/Toast/Toast.vue'
import { provideUndo } from '../../../ui/undo'
import { useSample, type Sample } from './sample'
import SampleShell from './SampleShell.vue'
import type { StoryRun } from './story'
import StoryRunner from './StoryRunner.vue'

defineProps<{ sample: Sample; tour?: Component | undefined }>()
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { shortcutsOpen } = useSample()
provideUndo()
const story = inject<StoryRun | undefined>('story', undefined)

/** Another view is another element. Views that share a frame (`meta.frame`), two sides of one record, keep it. */
const frame = computed(() => route.meta['frame'] ?? route.matched.at(-1)?.path)

// Another view fades in; the first one stands at once. What was pressed is often gone with the old
// view (a row, the way back): then the main part takes the focus, not the document. After Back it is the
// link one had followed, so that the next Tab goes on where one was.
const moved = ref(false)
let back = false
onScopeDispose(router.options.history.listen((_to, _from, { direction }) => { back = direction === 'back' }))
router.beforeResolve((to, from) => {
  if (from.matched.length > 0 && to.matched.at(-1) !== from.matched.at(-1)) moved.value = true
})
router.afterEach(async (_to, from) => {
  const followed = back ? `main a[href="${CSS.escape(router.resolve(from).href)}"]` : undefined
  back = false
  await nextTick()
  const main = document.querySelector<HTMLElement>('main')
  if (!moved.value || ![null, main, document.body].includes(document.activeElement as HTMLElement | null)) return
  main?.focus({ preventScroll: true })
  // What a view measures or reads first is there some frames later. Whoever goes on meanwhile is left alone.
  for (let tries = 0; followed && tries < 20 && document.activeElement === main; tries++) {
    document.querySelector<HTMLElement>(followed)?.focus({ preventScroll: true })
    await new Promise((next) => setTimeout(next, 25))
  }
})
</script>

<template>
  <RouterView v-if="route.meta['bare']" />
  <component :is="sample.shell ?? SampleShell" v-else :nav="sample.navigation(t)" :title="typeof sample.company === 'string' ? sample.company : sample.company()">
    <RouterView v-slot="{ Component: View }"><component :is="View" :key="frame" :class="{ arrives: moved }" /></RouterView>
  </component>
  <Toast />
  <ShortcutSheet v-model="shortcutsOpen" />
  <StoryRunner v-if="story && sample.story" :run="story" :story="sample.story" :tour="tour" />
</template>

<style scoped>
.arrives { animation: arrive var(--ui-duration-fast) var(--ui-ease-out) backwards; }
/* As in Page.vue: never the ground alone. */
@keyframes arrive { from { opacity: 0.5; } }
</style>

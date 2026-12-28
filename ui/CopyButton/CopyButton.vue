<script setup lang="ts">
// CopyButton: copies `value` and says what became of it, in place and to assistive technology
// (D123). Its words share one cell, so the width never changes, and its name stays the label. A
// write that settles after a newer press, another value or the unmount does nothing.
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'

defineOptions({ inheritAttrs: false })
const attrs = useAttrs()
const buttonAttrs = computed(() => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')))

const props = withDefaults(defineProps<{
  value: string
  /** The accessible name, and the text at rest: name the thing ("Copy invoice number"). */
  label?: string | undefined
  iconOnly?: boolean | undefined
  size?: 'sm' | 'md' | undefined
  variant?: 'ghost' | 'secondary' | undefined
}>(), { size: 'sm', variant: 'ghost' })

const emit = defineEmits<{ copied: []; failed: [] }>()
const { t } = useI18n()

type State = 'idle' | 'copied' | 'failed'
/** How long the button says Copied before it offers the copy again; a failure stays. */
const copiedFor = 2000

const state = ref<State>('idle')
/** What the status region says: emptied by a press, so the same outcome twice is read twice. */
const said = ref<State>('idle')
const name = computed(() => props.label ?? t('ui.copy'))
const faces = computed(() => [
  { state: 'idle', icon: 'copy', text: name.value },
  { state: 'copied', icon: 'check', text: t('ui.copied') },
  { state: 'failed', icon: 'circle-exclamation-point', text: t('ui.copyFailedShort') },
] as const)
const face = computed(() => faces.value.find((candidate) => candidate.state === state.value)!)
const message = computed(() => (said.value === 'idle' ? '' : said.value === 'copied' ? t('ui.copied') : t('ui.copyFailedShort')))

/** The press whose write may still speak; anything newer makes it stale. */
let current = 0
let timer: ReturnType<typeof setTimeout> | undefined

function show(next: State): void {
  clearTimeout(timer)
  state.value = next
  said.value = next
  if (next === 'copied') timer = setTimeout(show, copiedFor, 'idle')
}

async function copy(): Promise<void> {
  // Nothing to copy (a value emptied while its dialog fades out): the clipboard keeps what it holds.
  if (props.value === '') return
  const mine = ++current
  if (state.value === 'failed') show('idle')
  said.value = 'idle'
  let worked = true
  // No clipboard (an insecure page) throws here as a refused write does, but at once: without the
  // tick the emptied text never renders, and a second failure would change and say nothing.
  try { await navigator.clipboard.writeText(props.value) } catch {
    worked = false
    await nextTick()
  }
  if (mine !== current) return
  show(worked ? 'copied' : 'failed')
  if (worked) emit('copied')
  else emit('failed')
}

function forget(): void {
  current += 1
  show('idle')
}
watch(() => props.value, forget)
onBeforeUnmount(forget)
</script>

<template>
  <span class="ui-copy-button" :class="attrs['class']" :style="attrs['style'] as string | undefined" :data-state="state">
    <Button v-bind="buttonAttrs" :variant="variant" :size="size" :label="name" @click="copy">
      <template v-if="iconOnly" #icon><Icon :name="face.icon" /></template>
      <template v-if="!iconOnly" #default>
        <span class="ui-copy-button__faces" aria-hidden="true">
          <span v-for="item in faces" :key="item.state" class="ui-copy-button__face" :data-current="item.state === state || undefined"><Icon :name="item.icon" />{{ item.text }}</span>
        </span>
      </template>
    </Button>
    <span class="ui-visually-hidden" role="status">{{ message }}</span>
  </span>
</template>

<style scoped>
/* The status text is positioned: without this it would sit in, and could widen, the page. */
.ui-copy-button { position: relative; display: inline-flex; }
/* All faces in one cell: the widest sets the width, visibility keeps the others' place. The current
   one only inherits: `visible` on it would show it through a parent that is hidden. */
.ui-copy-button__faces { display: inline-grid; justify-items: center; }
.ui-copy-button__face { grid-area: 1 / 1; display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.ui-copy-button__face:not([data-current]) { visibility: hidden; }
</style>

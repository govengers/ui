<script lang="ts">
/** Takes the tick off the button that copied last: only one value is in the clipboard. */
let takeBack: (() => void) | undefined
/** Every press has its number, and the clipboard holds the value of the highest one that was written. */
let presses = 0
let written = 0
</script>

<script setup lang="ts">
// CopyButton: copies `value` and says what became of it, in place and to assistive technology
// (D123). Copied is the tick every Button shows when it went through; the one before loses its tick then.
// A refusal is said in words, also where the button is an icon alone, because the person has to do
// something else now. A write that settles after a newer press, another value, the unmount or the copy of a
// later press elsewhere does nothing.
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
  variant?: 'ghost' | 'secondary' | 'primary' | undefined
  /** `link` where the value is an address. */
  icon?: 'copy' | 'link' | undefined
  /** An empty `value` does the same. */
  disabled?: boolean | undefined
}>(), { size: 'sm', variant: 'ghost', icon: 'copy' })

const emit = defineEmits<{ copied: []; failed: [] }>()
const { t } = useI18n()

type State = 'idle' | 'copied' | 'failed'
/** How long the button says Copied before it offers the copy again; a failure stays. */
const copiedFor = 2000

const state = ref<State>('idle')
/** What the status region says: emptied by a press, so the same outcome twice is read twice. */
const said = ref<State>('idle')
const name = computed(() => props.label ?? t('ui.copy'))
const failed = computed(() => state.value === 'failed')
/** With the refusal, for that is what stands on the button then: who speaks to it says what is read there. */
const called = computed(() => (failed.value ? `${name.value}: ${t('ui.copyFailedShort')}` : name.value))
const message = computed(() => ({ idle: '', copied: t('ui.copied'), failed: t('ui.copyFailedShort') })[said.value])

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
  const mine = current = ++presses
  if (state.value === 'failed') show('idle')
  said.value = 'idle'
  let worked = true
  // No clipboard (an insecure page) throws here as a refused write does, but at once: without the
  // tick the emptied text never renders, and a second failure would change and say nothing.
  try { await navigator.clipboard.writeText(props.value) } catch {
    worked = false
    await nextTick()
  }
  if (mine < written) return
  // What another one copied is not in the clipboard any more, whatever became of this button meanwhile.
  if (worked) {
    written = mine
    if (takeBack !== rest) takeBack?.()
    takeBack = undefined
  }
  if (mine !== current) return
  if (worked) takeBack = rest
  show(worked ? 'copied' : 'failed')
  if (worked) emit('copied')
  else emit('failed')
}

/** Another button copied. A refusal stays, that is about this one. */
function rest(): void {
  if (state.value === 'copied') show('idle')
}
function forget(): void {
  current = 0
  show('idle')
}
watch(() => props.value, forget)
/** For who offers another way to copy it: once that was taken, a refusal here is no news any more. */
defineExpose({ forget })
onBeforeUnmount(() => {
  forget()
  if (takeBack === rest) takeBack = undefined
})
</script>

<template>
  <span class="ui-copy-button" :class="attrs['class']" :style="attrs['style'] as string | undefined" :data-state="state">
    <Button v-bind="buttonAttrs" :variant="variant" :size="size" :label="called" :disabled="disabled || value === ''" :done="state === 'copied'" @click="copy">
      <template #icon><Icon :name="failed ? 'circle-exclamation-point' : icon" /></template>
      <template v-if="!iconOnly || failed" #default>
        <span class="ui-copy-button__words" aria-hidden="true">
          <span v-if="!iconOnly">{{ name }}</span>
          <span v-if="failed" class="ui-copy-button__failed">{{ t('ui.copyFailedShort') }}</span>
        </span>
      </template>
    </Button>
    <span class="ui-visually-hidden" role="status">{{ message }}</span>
  </span>
</template>

<style scoped>
/* The status text is positioned: without this it would sit in, and could widen, the page. */
.ui-copy-button { position: relative; display: inline-flex; }
/* The refusal lies over the label, which keeps its room: the button may grow, it never shrinks. */
.ui-copy-button__words { display: inline-grid; vertical-align: top; }
.ui-copy-button__words > span { grid-area: 1 / 1; text-align: start; }
.ui-copy-button[data-state="failed"] .ui-copy-button__words > :not(.ui-copy-button__failed) { opacity: 0; }
/* On what stands in the Button, so that it holds while the pointer is still on it. On the accent the words say it. */
.ui-copy-button[data-state="failed"] > :deep(.ui-button:not([data-variant="primary"]) > *) { color: var(--ui-on-danger-soft); }
</style>

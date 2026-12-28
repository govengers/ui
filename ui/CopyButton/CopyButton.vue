<script setup lang="ts">
// CopyButton: copies `value` and says what became of it, in place and to assistive technology
// (D123). Copied is the tick every Button shows when it went through; a refusal is said in words, also
// where the button is an icon alone, because the person has to do something else now. Its name stays
// the label. A write that settles after a newer press, another value or the unmount does nothing.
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
    <Button v-bind="buttonAttrs" :variant="variant" :size="size" :label="name" :done="state === 'copied'" @click="copy">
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
.ui-copy-button__words > span { grid-area: 1 / 1; }
.ui-copy-button__words:has(.ui-copy-button__failed) > :not(.ui-copy-button__failed) { opacity: 0; }
/* On what stands in the Button, so that it holds while the pointer is still on it. On the accent the words say it. */
.ui-copy-button[data-state="failed"] > :deep(.ui-button:not([data-variant="primary"]) > *) { color: var(--ui-on-danger-soft); }
</style>

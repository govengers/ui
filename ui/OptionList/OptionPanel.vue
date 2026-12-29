<script setup lang="ts">
// OptionPanel: where an OptionList opens. A panel that grows out of its field, below it or above, 8px
// from every edge; with `sheet` a sheet from the bottom instead, for a long list on a phone. The
// focus is not its business: a manual popover, because the field keeps the keys while it is open.
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { follow } from '../place'
import Sheet from '../Sheet/Sheet.vue'

const props = defineProps<{
  open: boolean
  /** The field it belongs to; asked every frame. */
  anchor: () => HTMLElement | null
  /** The title of the sheet, the name of the panel. */
  title: string
  sheet?: boolean | undefined
  /** At least as wide as the field. */
  matchWidth?: boolean | undefined
  align?: 'start' | 'end' | undefined
  /** `dialog` when the focus moves into it. */
  role?: 'dialog' | undefined
  /** A Done button under a sheet that stays open while several are chosen. */
  done?: boolean | undefined
}>()
/** `close`: the person is done with it, or its field is gone; `done` keeps what was typed, a sheet that is put away does not. `opened`: it stands, the focus may go in. `gone`: it is off the screen. */
const emit = defineEmits<{ close: [reason: 'outside' | 'lost' | 'sheet' | 'done']; opened: []; gone: [] }>()
defineSlots<{ default?: () => unknown }>()

const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
/** What is in it stays until it has faded out. */
const shown = ref(false)
/** Decided when it opens: a phone that is turned keeps what it shows. */
const asSheet = ref(false)

let leave = (): void => undefined
/** The side is chosen by the tallest it has been: rows that narrow down to one must not make it jump over the field. */
let tallest = 0
/** And as wide as its longest row has been, so that it stands still while rows come and go; under a field, as wide as that. */
let widest = 0
let fits = true
let sizes: ResizeObserver | undefined
function measure(): void {
  const { value: element } = panel
  if (!element) return
  if (fits) {
    element.style.width = 'fit-content'
    // offsetWidth is rounded: one more, or the longest row wraps.
    widest = Math.max(widest, element.offsetWidth + 1)
    element.style.width = `${widest}px`
  }
  element.style.maxHeight = ''
  tallest = Math.max(tallest, element.offsetHeight)
}

async function enter(): Promise<void> {
  asSheet.value = props.sheet
  shown.value = true
  await nextTick()
  const element = panel.value
  if (!props.open) return
  if (element) {
    if (!element.matches(':popover-open')) element.showPopover()
    tallest = widest = 0
    const anchor = props.anchor()
    // The final width first: narrower rows wrap and count too high.
    if (props.matchWidth && anchor) element.style.minWidth = `${anchor.offsetWidth}px`
    fits = !props.matchWidth || !anchor || anchor.offsetWidth < 16 * parseFloat(getComputedStyle(document.documentElement).fontSize)
    if (!fits) element.style.width = '0'
    measure()
    if (typeof ResizeObserver !== 'undefined' && content.value) (sizes = new ResizeObserver(measure)).observe(content.value)
    leave = follow(props.anchor, element, () => ({ align: props.align, matchWidth: props.matchWidth, height: tallest }), () => emit('close', 'lost'))
    window.addEventListener('pointerdown', onPress, true)
  }
  emit('opened')
}

function stay(): void {
  leave()
  leave = () => undefined
  sizes?.disconnect()
  window.removeEventListener('pointerdown', onPress, true)
}

async function exit(): Promise<void> {
  stay()
  const element = panel.value
  // The Sheet says itself when it is gone.
  if (!element) return
  if (element.matches(':popover-open')) element.hidePopover()
  await Promise.allSettled((element.getAnimations?.() ?? []).map(({ finished }) => finished))
  gone()
}
function gone(): void {
  if (props.open || !shown.value) return
  shown.value = false
  emit('gone')
}

function onPress(event: PointerEvent): void {
  const target = event.target as Node
  if (!panel.value?.contains(target) && !props.anchor()?.contains(target)) emit('close', 'outside')
}

watch(() => props.open, (now) => void (now ? enter() : exit()), { immediate: true, flush: 'post' })
onBeforeUnmount(stay)
</script>

<template>
  <!-- Its own fields are no fields of the form around it: what they say stays in here. -->
  <Sheet
    v-if="shown && asSheet"
    class="ui-option-panel__sheet"
    :model-value="open"
    :title="title"
    @update:model-value="(now) => now || emit('close', 'sheet')"
    @close="gone"
    @input.stop
    @change.stop
    @focusout.stop
    @click.stop
  >
    <div class="ui-option-panel__tall" :data-done="done || undefined"><slot /></div>
    <template v-if="done" #actions><Button variant="primary" @click="emit('close', 'done')">{{ t('ui.done') }}</Button></template>
  </Sheet>
  <div v-else-if="shown" ref="panel" popover="manual" class="ui-option-panel ui-panel" :role="role" :aria-label="role && title" @input.stop @change.stop @click.stop>
    <div ref="content" class="ui-option-panel__content"><slot /></div>
  </div>
</template>

<style scoped>
/* How it grows and goes: .ui-panel in ui/motion.css. place.ts sets top, left, max-height and the width of the field as the least. */
.ui-option-panel {
  inset: auto;
  z-index: var(--ui-z-overlay);
  /* measure() sets the width between the two. */
  min-width: min(16rem, 100vw - 2 * var(--ui-space-2));
  max-width: min(24rem, 100vw - 2 * var(--ui-space-2));
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: var(--ui-raised);
  color: var(--ui-ink);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  /* As in a Popover: by night the lines of the page are the colour of the panel. */
  --ui-divider: var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
  font-weight: var(--ui-weight-normal);
  text-align: start;
  white-space: normal;
  cursor: auto;
}
.ui-option-panel, .ui-option-panel__content { flex-direction: column; min-height: 0; }
.ui-option-panel:popover-open, .ui-option-panel__content { display: flex; }

/* As high whatever is found, so that nothing jumps under the finger; the search field stays on top. It
   fills the body of the Sheet to its edges, and head and foot always have room beside it: a body that
   scrolled as well would take the search field along. */
.ui-option-panel__tall {
  --ui-option-h: max(3rem, var(--ui-control-h));
  --_frame: 4.5rem;
  display: flex;
  flex-direction: column;
  height: min(70dvh, 90dvh - var(--_frame), 100dvh - var(--ui-keyboard, 0px) - var(--ui-space-4) - var(--_frame));
  margin: var(--ui-sticky-top) calc(-1 * var(--ui-card-p)) var(--ui-sticky-bottom);
  /* Of the page, however small the text of a cell it was opened from. */
  font-size: var(--ui-text-md);
}
.ui-option-panel__tall[data-done] { --_frame: 9.75rem; }
.ui-option-panel__tall :deep(:is(.ui-option-list__rows, .ui-option-list__waiting)) { flex: 1 1 auto; max-height: none; padding-inline: calc(var(--ui-card-p) - var(--ui-space-2)); }
.ui-option-panel__tall :deep(:is(.ui-option-list__search, .ui-option-list__line, .ui-option-list__nothing, .ui-option-list__footer)) { padding-inline: var(--ui-card-p); }
.ui-option-panel__tall :deep(.ui-option-list__search) { min-height: 3rem; }
</style>

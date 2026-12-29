<script setup lang="ts">
// Switch: an on/off setting that applies at once, a <button role="switch">. Space and Enter toggle
// natively. With `save` it does the waiting itself: the thumb moves at every press, a ring turns in it
// while the server answers, and it goes back with the reason when it says no. With `name`, a hidden input carries
// the state into a form post and the button carries `data-field`, so an agent target by field name
// reaches the element to press. Attributes land on the button, class and style on the row.
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import { useField } from '../Field/field'
import { isTemporary, useSubmit } from '../submit'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: boolean | undefined
  label?: string | undefined
  /** A second, muted line: what it does, or why it cannot be changed. */
  description?: string | undefined
  /** Stores the new state and rejects when it could not. The Switch shows the rest. */
  save?: ((value: boolean) => Promise<unknown>) | undefined
  /** Where the label stands. `start` is a row of settings: words first, the switch at the far end. */
  labelSide?: 'start' | 'end' | undefined
  size?: 'sm' | 'md' | undefined
  disabled?: boolean | undefined
  name?: string | undefined
}>(), { modelValue: false, labelSide: 'end', size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const { t } = useI18n()
const attrs = useAttrs()
const field = useField()
const id = useId()
const others = computed(() => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')))
const describedBy = computed(() => [why.value && `${id}-error`, props.description && `${id}-description`, attrs['aria-describedby'], field?.describedBy.value].filter(Boolean).join(' ') || undefined)

/** What the person asked for last, from the press until the model has it too. */
const wanted = ref<boolean>()
const on = computed(() => wanted.value ?? props.modelValue)
/** What the server took last, while the model may not know it yet: a refusal goes back to that. */
const kept = ref<boolean>()
// The last press counts: made while a call runs, it is sent after the answer.
const { submit, busy, error, errors, clear } = useSubmit(async () => {
  for (let value: boolean | undefined; value !== wanted.value;) {
    value = wanted.value!
    try {
      await props.save!(value)
    } catch (failure) {
      if (wanted.value === value) throw failure
      // Taken back meanwhile: what was refused is not wanted any more, and what is wanted stands already. Without an answer,
      // or when somebody else has set it meanwhile, it does not: the last press is sent.
      if (!isTemporary(failure) && wanted.value === (kept.value ?? props.modelValue)) return
      continue
    }
    kept.value = value
    emit('update:modelValue', value)
  }
})
/** Whose refusal it is, for those who hear it. */
const called = computed(() => props.label ?? (attrs['aria-label'] as string | undefined) ?? field?.label.value)
/** A server that names the field says more about it than one that refuses as a whole. */
const why = computed(() => (props.name && errors[props.name]) || error.value)

// The thumb travels for the person who pressed. What somebody else changes is there at once, or a page
// of settings twitches by itself.
const travels = ref(false)
let asked: boolean | undefined
let timer: ReturnType<typeof setTimeout> | undefined
watch(() => props.modelValue, (now) => {
  if (busy.value) return
  travels.value = now === asked
  asked = undefined
  // The push of what stands here already is no news.
  if (now === wanted.value) wanted.value = undefined
  else clear()
})

async function press(): Promise<void> {
  asked = !on.value
  travels.value = true
  if (!props.save) {
    emit('update:modelValue', asked)
    await nextTick()
    asked = undefined
    return
  }
  clearTimeout(timer)
  if (!busy.value) kept.value = wanted.value
  wanted.value = asked
  if (busy.value) return
  const stored = await submit() ? wanted.value : kept.value
  // What is stored may still be on its way as a push: until then the thumb stays there.
  wanted.value = stored === props.modelValue ? undefined : stored
  if (wanted.value !== undefined) timer = setTimeout(() => { wanted.value = undefined }, 10_000)
  asked = undefined
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="ui-switch" :class="attrs['class']" :style="attrs['style'] as string | undefined" :data-side="labelSide" :data-size="size" :data-travels="travels || undefined">
    <button
      v-bind="others"
      :id="field && !field.group.value && !label && !$slots.default ? field.id : attrs['id'] as string | undefined"
      type="button"
      role="switch"
      class="ui-switch__button"
      :data-field="name"
      :aria-checked="on"
      :aria-busy="busy || undefined"
      :aria-labelledby="(attrs['aria-labelledby'] as string | undefined) ?? (!attrs['aria-label'] && (label || $slots.default) ? `${id}-label` : undefined)"
      :aria-describedby="describedBy"
      :disabled="disabled"
      @click="press"
    >
      <span class="ui-switch__track"><span class="ui-switch__thumb"><span v-if="busy" class="ui-switch__wait" /></span></span>
      <span v-if="label || $slots.default || description" class="ui-switch__text">
        <span v-if="label || $slots.default"><span :id="`${id}-label`" class="ui-switch__label"><slot>{{ label }}</slot></span><span v-if="busy" class="ui-switch__saving">{{ t('ui.barSaving') }}</span></span>
        <span v-if="description" :id="`${id}-description`" class="ui-switch__description">{{ description }}</span>
      </span>
    </button>
    <!-- Heard on its own, perhaps from another row: it begins with what it is about. -->
    <p v-if="why" class="ui-switch__error" role="alert"><Icon name="circle-exclamation-point" size="sm" class="ui-switch__error-icon" /><span><span v-if="called" class="ui-visually-hidden">{{ called }}: </span><span :id="`${id}-error`">{{ why }}</span></span></p>
    <input v-if="name" type="hidden" :name="name" :value="busy ? kept ?? modelValue : on" :disabled="disabled">
  </div>
</template>

<style scoped>
.ui-switch {
  --_w: var(--ui-space-10);
  --_h: var(--ui-space-6);
  --_gap: var(--ui-space-3);
  width: fit-content;
  max-width: 100%;
  font-size: var(--ui-text-sm);
}
.ui-switch[data-size="sm"] { --_w: var(--ui-space-8); --_h: var(--ui-space-5); --_gap: var(--ui-space-2); }

/* The row is the click target: a control's height, the track centred on the first line. */
.ui-switch__button {
  display: flex;
  align-items: flex-start;
  gap: var(--_gap);
  width: 100%;
  min-width: var(--ui-control-h);
  min-height: var(--ui-control-h);
  padding: calc((var(--ui-control-h) - 1lh) / 2) 0;
  background: none;
  border: 0;
  color: var(--ui-ink);
  text-align: start;
}
.ui-switch__button[aria-busy] { cursor: progress; }
/* The switch fades, the words do not: why it cannot be changed has to be readable. */
.ui-switch__button:disabled { color: var(--ui-placeholder); cursor: not-allowed; }
.ui-switch__button:disabled > .ui-switch__track { opacity: var(--ui-disabled-opacity); }

/* A row of settings: the words fill it, one line between two of them. */
.ui-switch[data-side="start"] { width: 100%; }
.ui-switch[data-side="start"] > .ui-switch__button { flex-direction: row-reverse; justify-content: space-between; gap: var(--ui-space-4); }
.ui-switch[data-side="start"] + .ui-switch[data-side="start"] { border-block-start: var(--ui-border-width) solid var(--ui-divider); }

/* Off is a line around nothing, on is a filled shape: told apart without the colour, in every look.
   The thumb is the part that is pushed, so it is the light one: in the dark the ground gives way to it. */
.ui-switch__track {
  --_ground: var(--ui-surface);
  --_line: var(--ui-border-strong);
  --_mark: var(--ui-border-strong);
  --_ground-over: var(--ui-surface-2);
  --_line-over: color-mix(in srgb, var(--ui-border-strong) 55%, var(--ui-ink));
  --_ground-down: var(--ui-surface-3);
  --_mark-down: var(--_line-over);
  display: flex;
  align-items: center;
  flex: none;
  width: var(--_w);
  height: var(--_h);
  margin-block: calc((1lh - var(--_h)) / 2);
  padding-inline: calc(var(--ui-space-1) - var(--ui-border-width));
  background: var(--_ground);
  border: var(--ui-border-width) solid var(--_line);
  border-radius: var(--ui-radius-pill);
  print-color-adjust: exact;
}
.ui-switch__thumb {
  --_way: calc(var(--_w) - var(--_h));
  display: grid;
  width: calc(var(--_h) - var(--ui-space-2));
  height: calc(var(--_h) - var(--ui-space-2));
  background: var(--_mark);
  border-radius: var(--ui-radius-pill);
}
[dir="rtl"] .ui-switch__thumb { --_way: calc(var(--_h) - var(--_w)); }
.ui-switch__button[aria-checked="true"] > .ui-switch__track {
  --_ground: light-dark(var(--ui-accent), color-mix(in srgb, var(--ui-accent) 50%, var(--ui-bg)));
  --_line: var(--ui-accent);
  --_mark: light-dark(var(--ui-on-accent), var(--ui-ink));
  --_ground-over: light-dark(var(--ui-accent-hover), color-mix(in srgb, var(--ui-accent) 43%, var(--ui-bg)));
  --_line-over: var(--ui-accent-hover);
  --_ground-down: light-dark(var(--ui-accent-active), color-mix(in srgb, var(--ui-accent) 36%, var(--ui-bg)));
  --_mark-down: var(--_mark);
}
.ui-switch__button[aria-checked="true"] .ui-switch__thumb { translate: var(--_way) 0; }
.ui-switch[data-travels] .ui-switch__track { transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
.ui-switch[data-travels] .ui-switch__thumb { transition: translate calc(var(--ui-moves) * var(--ui-duration-spring)) var(--ui-ease-spring), scale calc(var(--ui-moves) * var(--ui-duration-spring)) var(--ui-ease-spring), background-color var(--ui-duration-fast) var(--ui-ease); }

@media (hover: hover) {
  .ui-switch__button:hover:enabled > .ui-switch__track { background: var(--_ground-over); border-color: var(--_line-over); }
}
/* Pressed: colour in the first frame, and the thumb gives under the finger. */
.ui-switch__button:active:enabled { background: none; }
.ui-switch__button:active:enabled > .ui-switch__track { background: var(--_ground-down); transition: none; }
.ui-switch__button:active:enabled .ui-switch__thumb { background: var(--_mark-down); scale: calc(1 + var(--ui-moves) * 0.2) 1; }

/* The ring goes around the track, not the whole row. */
.ui-switch__button:focus-visible { outline: 0; }
.ui-switch__button:focus-visible > .ui-switch__track { outline: 2px solid var(--ui-focus); outline-offset: 2px; box-shadow: var(--ui-focus-band); }

/* The answer takes long: a ring turns in the thumb. */
.ui-switch__wait {
  margin: 2px;
  border: 2px solid var(--_ground);
  border-inline-end-color: transparent;
  border-radius: var(--ui-radius-pill);
  animation: ui-switch-wait 0s var(--ui-loading-delay) backwards, ui-switch-turn 0.8s linear infinite;
}
@keyframes ui-switch-wait { from { visibility: hidden; } }
@keyframes ui-switch-turn { to { rotate: 360deg; } }

.ui-switch__text { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.ui-switch__description { color: var(--ui-muted); text-wrap: pretty; }
/* The word to the ring, for a small one is not seen by everybody and stands still under reduced motion. */
.ui-switch__saving { margin-inline-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-xs); white-space: nowrap; animation: ui-switch-wait 0s var(--ui-loading-delay) backwards; }
.ui-switch__error {
  display: flex;
  gap: var(--ui-space-1);
  align-items: flex-start;
  margin-block: calc(-1 * var(--ui-space-1)) var(--ui-space-2);
  padding-inline-start: calc(var(--_w) + var(--_gap));
  color: var(--ui-danger);
  overflow-wrap: anywhere;
}
.ui-switch[data-side="start"] > .ui-switch__error { padding-inline: 0 calc(var(--_w) + var(--ui-space-4)); }
/* Alone in a cell there are no words to stand under. */
.ui-switch:not(:has(.ui-switch__text)) > .ui-switch__error { padding-inline: 0; }
.ui-switch__error-icon { margin-top: calc((1lh - var(--ui-icon-sm)) / 2); }

/* Windows contrast themes replace every ground: the state is drawn in the system's own colours. */
@media (forced-colors: active) {
  .ui-switch__track { --_ground: Canvas; --_line: ButtonText; --_mark: ButtonText; --_ground-over: Canvas; --_line-over: Highlight; --_ground-down: Canvas; --_mark-down: ButtonText; forced-color-adjust: none; }
  .ui-switch__button[aria-checked="true"] > .ui-switch__track { --_ground: Highlight; --_line: Highlight; --_mark: HighlightText; --_ground-over: Highlight; --_line-over: Highlight; --_ground-down: Highlight; --_mark-down: HighlightText; }
  .ui-switch__button:focus-visible > .ui-switch__track { outline-color: CanvasText; }
  .ui-switch__button:disabled { color: GrayText; }
}
</style>

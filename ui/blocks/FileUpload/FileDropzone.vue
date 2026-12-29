<script setup lang="ts">
// FileDropzone: the place files are dropped on or chosen with. A <label> around the native file input,
// so a click, Enter and Space open the picker natively and the label's text names the input. Three
// shapes: `zone` where nothing else is yet, `line` above a list, `button` in a toolbar. On a touch
// screen nobody drops: there it is a button, and one beside it opens the camera. It checks nothing.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useControl } from '../../Field/field'
import { accepts } from '../../FileTile/file'
import Icon from '../../Icon/Icon.vue'
import { useFileDrop } from '../../fileDrop'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  name: string
  accept: readonly string[]
  multiple: boolean
  shape?: 'zone' | 'line' | 'button' | undefined
  /** What is taken, in words. */
  hint?: string | undefined
  /** In place of "Choose files". */
  label?: string | undefined
  /** Something is there already: the form needs no more. */
  filled?: boolean | undefined
  disabled?: boolean | undefined
  paste?: boolean | undefined
  /** `ids` of texts about the last choice. */
  describedBy?: string | undefined
}>(), { shape: 'zone' })
const emit = defineEmits<{ add: [files: File[], unread: readonly string[]] }>()

const { t } = useI18n()
const { native, box, field } = useControl(() => [props.describedBy])
const zone = ref<HTMLElement | null>(null)
const { near, over } = useFileDrop({
  take: (files, unread) => emit('add', files, unread), zone, paste: () => props.paste, disabled: () => props.disabled,
  fits: (types) => types.length === 0 || types.some((type) => type === '' || accepts({ name: '', type }, props.accept)),
}, () => zone.value?.closest<HTMLElement>('.ui-file-upload') ?? zone.value)

const words = computed(() => props.label ?? (props.multiple ? t('ui.chooseFiles') : t('ui.chooseFile')))
const camera = computed(() => props.shape !== 'button' && props.accept.some((type) => type.startsWith('image/')))

function onChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = '' // the same file can be chosen again
  // Emptied here and not by the person: a required Field around it would say that something is missing.
  event.stopPropagation()
  if (files.length > 0) emit('add', files, [])
}
</script>

<template>
  <div class="ui-file-dropzone" :data-shape="shape" v-bind="box">
    <label ref="zone" class="ui-file-dropzone__zone" :data-state="disabled ? 'disabled' : over ? 'over' : near ? 'near' : undefined">
      <input
        class="ui-file-dropzone__input"
        type="file"
        v-bind="native"
        :name="name"
        :accept="accept.join(',')"
        :multiple="multiple"
        :disabled="disabled"
        :required="(field?.required.value || !!native['required']) && !filled || undefined"
        @change="onChange"
      >
      <Icon name="upload" class="ui-file-dropzone__sign" :size="shape === 'zone' ? 'lg' : 'md'" />
      <span class="ui-file-dropzone__words">
        <span v-if="near && shape !== 'button'">{{ t('ui.dropHere') }}</span>
        <template v-else><span class="ui-file-dropzone__choose">{{ words }}</span><span v-if="shape !== 'button'" class="ui-file-dropzone__or">{{ t('ui.orDrop', multiple ? 2 : 1) }}</span></template>
      </span>
      <span v-if="hint && shape !== 'button'" class="ui-file-dropzone__hint">{{ hint }}</span>
    </label>
    <label v-if="camera && !disabled" class="ui-file-dropzone__camera">
      <input class="ui-file-dropzone__input" type="file" accept="image/*" capture="environment" :aria-label="t('ui.takePhoto')" @change="onChange">
      <Icon name="camera" />
    </label>
  </div>
</template>

<style scoped>
.ui-file-dropzone { container-type: inline-size; display: grid; gap: var(--ui-space-2); }
/* As wide as its words, also as the only thing in its line. */
.ui-file-dropzone[data-shape="button"] { display: inline-grid; justify-self: start; container-type: normal; }
.ui-file-dropzone__zone {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  column-gap: var(--ui-space-3);
  min-height: 3.5rem;
  padding: var(--ui-space-2) var(--ui-space-4);
  border: var(--ui-border-width) dashed var(--ui-border-strong);
  border-radius: var(--ui-radius-control);
  background: var(--ui-surface);
  color: var(--ui-ink-2);
  font-size: var(--ui-text-sm);
  line-height: var(--ui-leading-tight);
  cursor: pointer;
  transition: border-color var(--ui-duration-fast) var(--ui-ease), background-color var(--ui-duration-fast) var(--ui-ease);
}
.ui-file-dropzone__input { position: absolute; inset: 0; width: 1px; height: 1px; opacity: 0; }
/* Beside both lines, in their middle. */
.ui-file-dropzone__sign { grid-row: 1 / span 2; transition: translate var(--ui-duration-move) var(--ui-ease-out); }
.ui-file-dropzone__words { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.35em; }
.ui-file-dropzone__choose { color: var(--ui-link); font-weight: var(--ui-weight-medium); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
.ui-file-dropzone__words:last-child { grid-row: 1 / span 2; }
.ui-file-dropzone__hint { grid-column: 2; color: var(--ui-muted); font-size: var(--ui-text-xs); line-height: 1.4; }

/* Nothing is there yet: more of it, in the middle. */
.ui-file-dropzone[data-shape="zone"] > .ui-file-dropzone__zone { grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: center; gap: var(--ui-space-2); min-height: 9rem; padding: var(--ui-space-5); border-radius: var(--ui-radius-card); font-size: var(--ui-text-md); text-align: center; }
.ui-file-dropzone[data-shape="zone"] :is(.ui-file-dropzone__sign, .ui-file-dropzone__words) { grid-row: auto; justify-content: center; }
.ui-file-dropzone[data-shape="zone"] .ui-file-dropzone__hint { grid-column: 1; font-size: var(--ui-text-sm); }

/* A button among others. */
.ui-file-dropzone[data-shape="button"] > .ui-file-dropzone__zone {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-2);
  min-height: var(--ui-control-h);
  padding: 0 var(--ui-space-4);
  border: var(--ui-border-width) solid var(--ui-border-strong);
  border-radius: var(--ui-radius-button);
  background: var(--ui-surface);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  font-weight: var(--ui-weight-medium);
  line-height: var(--ui-leading-tight);
}
.ui-file-dropzone[data-shape="button"] :is(.ui-file-dropzone__choose) { color: inherit; text-decoration: none; }
.ui-file-dropzone[data-shape="button"] { --ui-icon-md: var(--ui-icon-sm); }
.ui-file-dropzone__camera { position: relative; display: none; place-items: center; inline-size: 3.5rem; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-control); background: var(--ui-surface); color: var(--ui-ink-2); cursor: pointer; }

.ui-file-dropzone__zone:has(:focus-visible), .ui-file-dropzone__camera:has(:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.ui-file-dropzone[data-invalid] > .ui-file-dropzone__zone { border-color: var(--ui-danger); }
@media (hover: hover) {
  .ui-file-dropzone__zone:hover:not([data-state]) { border-color: var(--ui-accent); }
  .ui-file-dropzone[data-shape="button"] > .ui-file-dropzone__zone:hover:not([data-state]) { border-color: var(--ui-border-strong); background: var(--ui-surface-2); }
  .ui-file-dropzone__zone:hover:not([data-state]) .ui-file-dropzone__choose { color: var(--ui-link-hover); }
  .ui-file-dropzone[data-shape="button"] > .ui-file-dropzone__zone:hover:not([data-state]) .ui-file-dropzone__choose { color: inherit; }
}
/* Files are over the window, and then over this. */
.ui-file-dropzone > :is(.ui-file-dropzone__zone:not([data-state]), .ui-file-dropzone__camera):active { background: var(--ui-surface-3); }
.ui-file-dropzone__zone:is([data-state="near"], [data-state="over"]) { border-color: var(--ui-accent); color: var(--ui-ink); }
.ui-file-dropzone__zone[data-state="over"] { background: var(--ui-selected); color: var(--ui-on-selected); outline: 1px dashed var(--ui-accent); outline-offset: 0; }
.ui-file-dropzone__zone:is([data-state="near"], [data-state="over"]) > .ui-file-dropzone__sign { color: var(--ui-accent); translate: 0 calc(-1 * var(--ui-travel-sm)); }
.ui-file-dropzone__zone[data-state="disabled"] { border-color: var(--ui-border); background: var(--ui-surface-2); cursor: not-allowed; opacity: var(--ui-disabled-opacity); }

/* A finger drops nothing: a button with what it takes, and beside it one for the camera. */
@media (pointer: coarse) {
  .ui-file-dropzone:has(> .ui-file-dropzone__camera) { grid-template-columns: minmax(0, 1fr) auto; }
  .ui-file-dropzone__or { display: none; }
  .ui-file-dropzone:not([data-shape="button"]) > .ui-file-dropzone__zone { grid-template-columns: auto minmax(0, 1fr); justify-items: start; min-height: 3.5rem; padding: var(--ui-space-3) var(--ui-space-4); border-style: solid; border-radius: var(--ui-radius-control); font-size: var(--ui-text-sm); text-align: start; }
  .ui-file-dropzone[data-shape="zone"] .ui-file-dropzone__sign { grid-row: 1 / span 2; }
  .ui-file-dropzone:not([data-shape="button"]) .ui-file-dropzone__choose { color: var(--ui-ink); text-decoration: none; }
  .ui-file-dropzone[data-shape="zone"] .ui-file-dropzone__hint { grid-column: 2; font-size: var(--ui-text-xs); }
  .ui-file-dropzone__camera { display: grid; }
}
</style>

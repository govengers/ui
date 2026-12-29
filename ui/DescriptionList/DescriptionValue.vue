<script setup lang="ts">
// One value of a DescriptionList: the text or what stands for it, the words when there is none, and the
// buttons that copy and change it. Their room is kept, so nothing moves under the pointer.
import { computed, inject, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../Button/Button.vue'
import { useChanged } from '../changed'
import CopyButton from '../CopyButton/CopyButton.vue'
import Icon from '../Icon/Icon.vue'
import DescriptionChoice from './DescriptionChoice.vue'
import DescriptionEditor from './DescriptionEditor.vue'
import type { Description, DescriptionEdit } from './DescriptionList.vue'
import { draftsKey, type Drafts, type Save } from './saving'

const props = defineProps<{ item: Description; save?: Save | undefined; record?: string | number | undefined; of?: string | undefined; /** It came with its name, by the person's own act. */ own?: boolean | undefined }>()
defineSlots<{
  value?: () => unknown
  edit?: (props: { value: string; update: (value: string) => void; busy: boolean }) => unknown
}>()

const { t } = useI18n()
const empty = computed(() => props.item.value == null || props.item.value === '')
const copied = computed(() => (props.item.copy && !empty.value ? (props.item.copy === true ? String(props.item.value) : props.item.copy) : undefined))
const edit = computed((): DescriptionEdit | undefined => (props.item.edit && props.save ? (props.item.edit === true ? {} : props.item.edit) : undefined))
/** One of a few is taken from a list; anything else is typed. */
const typed = computed(() => edit.value !== undefined && !edit.value.options)
const { changed } = useChanged(() => props.item.value ?? '')

/** An address that is too long for its line goes on after the @, and only where that is not enough before a dot: never inside a word. */
const address = computed(() => {
  const [, person = '', place = ''] = /^(.*@)?(.*)$/s.exec(String(props.item.value ?? '')) ?? []
  return { person, joints: place.split(/(?=\.)/) }
})

const box = ref<HTMLElement>()
/** Where a draft of this value is kept, when the list says what it is about. */
const kept = props.record === undefined ? undefined : `${props.record}/${props.item.key}`
const drafts = inject<Drafts>(draftsKey)!
// What was on its way when somebody left, and has arrived since, is no draft any more.
if (kept !== undefined && drafts.get(kept)?.text === String(edit.value?.value ?? props.item.value ?? '')) drafts.delete(kept)
const editing = ref(kept !== undefined && drafts.has(kept))

/** A press on the text means the pencil, unless it marked a piece of it or hit a link. */
function pick(event: MouseEvent): void {
  if (typed.value && !(event.target as Element).closest('a, button') && getSelection()?.isCollapsed !== false) editing.value = true
}
/** The focus goes back to the pencil, but only from the field: somebody who pressed elsewhere is there. */
async function close(focused: boolean): Promise<void> {
  editing.value = false
  await nextTick()
  if (focused) box.value?.querySelector<HTMLElement>('[data-part="edit"]')?.focus({ preventScroll: true })
}
</script>

<template>
  <DescriptionEditor v-if="editing && edit && save" :item="item" :edit="edit" :save="save" :of="of" :kept="kept" @close="close">
    <template v-if="$slots['edit']" #default="scope"><slot name="edit" v-bind="scope" /></template>
  </DescriptionEditor>
  <div v-else ref="box" class="ui-description" :data-typed="typed || undefined">
    <DescriptionChoice v-if="edit?.options && save" :item="item" :edit="edit" :save="save" :of="of"><template v-if="$slots['value'] && !empty" #default><slot name="value" /></template></DescriptionChoice>
    <span v-else class="ui-description__value" :class="{ 'ui-changed': changed || own }" :data-empty="empty || undefined" :data-own="(!empty && $slots['value'] !== undefined) || undefined" @click="pick">
      <template v-if="empty">{{ item.empty ?? t('ui.noValue') }}</template>
      <slot v-else name="value">
        <RouterLink v-if="item.to" :to="item.to">{{ item.value }}</RouterLink>
        <a v-else-if="item.href" :href="item.href"><span>{{ address.person }}<span class="ui-description__place"><template v-for="(part, nth) in address.joints" :key="nth"><wbr v-if="nth > 0">{{ part }}</template></span></span></a>
        <template v-else>{{ item.value }}</template>
      </slot>
    </span>
    <span v-if="copied !== undefined || typed" class="ui-description__actions">
      <CopyButton v-if="copied !== undefined" :value="copied" :label="t('ui.copyNamed', { name: item.label })" icon-only />
      <Button v-if="typed" size="sm" variant="ghost" data-part="edit" :label="t('ui.changeNamed', { name: item.label })" @click="editing = true"><template #icon><Icon name="pencil" /></template></Button>
    </span>
  </div>
</template>

<style scoped>
.ui-description { display: flex; align-items: flex-start; gap: var(--ui-space-2); min-height: 2rem; color: var(--ui-ink); }
/* A phone number and an IBAN keep the order of their groups in a page that is read from right to left. */
.ui-description__value { min-width: 0; max-width: var(--ui-measure); margin-block: calc((2rem - 1lh) / 2); overflow-wrap: anywhere; white-space: pre-line; }
.ui-description__value, .ui-description__value > a { unicode-bidi: plaintext; }
/* A box of its own has no line of the link by itself. */
.ui-description__place { display: inline-block; max-width: 100%; }
.ui-description__value > a > span, .ui-description__place { text-decoration: inherit; }
/* What is no text stands in the middle of the row and may fill it. */
.ui-description__value[data-own] { flex: 1; max-width: none; margin-block: 0; min-height: 2rem; display: flex; align-items: center; }
.ui-description__value[data-own] > :slotted(*) { max-width: 100%; }
.ui-description__value[data-empty] { color: var(--ui-muted); }
.ui-description[data-typed] > .ui-description__value { cursor: text; }
/* Said at rest where the pencil waits for the pointer; a link has a line of its own. */
@media (hover: hover) {
  .ui-description[data-typed] > .ui-description__value:not([data-own], :has(> a)) { text-decoration: underline dotted 1px var(--ui-border-strong); text-underline-offset: 0.3em; }
}

/* In the middle of the first line. The list says when they show. */
.ui-description__actions { flex: none; display: flex; margin-block: calc((2rem - var(--ui-control-h-sm)) / 2); color: var(--ui-muted); opacity: var(--ui-description-actions, 1); transition: opacity var(--ui-duration-fast) var(--ui-ease); }
.ui-description__actions:has([data-state="copied"], [data-state="failed"]) { opacity: 1; }
/* Who comes with the keyboard sees at once where they are. */
.ui-description__actions:focus-within { transition: none; }
/* At the end of the row, where the sign ends on the edge of the text. */
@media (hover: none) {
  .ui-description { justify-content: space-between; }
  .ui-description__actions { margin-inline-end: calc((var(--ui-icon-sm) - var(--ui-control-h-sm)) / 2); }
}
/* A finger gets a whole target; the row stays as high as it is. */
@media (pointer: coarse) {
  .ui-description__value > a { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); }
}
@media print { .ui-description__actions { display: none; } }
</style>

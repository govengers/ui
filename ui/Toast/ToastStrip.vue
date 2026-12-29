<script setup lang="ts">
// One toast: the mark of its tone, the words, one action and the X. It belongs to Toast.vue, which
// knows the others, the time and where the focus goes.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { aroundNumbers } from '../format'
import type { ToastItem } from './toast'

const props = defineProps<{ item: ToastItem; /** For the name of the group. */ id: string }>()
const emit = defineEmits<{ act: [event: MouseEvent]; close: [event: MouseEvent] }>()
const { t } = useI18n()

const marks = { neutral: undefined, success: 'circle-check', warning: 'triangle-exclamation-point', danger: 'circle-exclamation-point' } as const
const mark = computed(() => marks[props.item.variant])
/** The message, and in it the words that lead somewhere. */
const parts = computed(() => {
  const { message, link } = props.item
  const at = link === undefined ? -1 : message.lastIndexOf(link.text)
  return at < 0 ? { before: message, link: undefined, after: '' } : { before: message.slice(0, at), link, after: message.slice(at + link!.text.length) }
})
/** The second "Link copied" says nothing new; the second refusal does. */
const often = computed(() => props.item.times > 1 && (props.item.variant === 'danger' || props.item.variant === 'warning'))
</script>

<template>
  <div class="ui-toast__item" :data-toast="item.id" :data-variant="item.variant" role="group" :aria-labelledby="id" :aria-busy="item.busy || undefined">
    <span v-if="item.busy || mark" class="ui-toast__mark ui-swap">
      <Transition name="ui-swap">
        <Icon v-if="item.busy" key="busy" name="loader-circle" busy />
        <Icon v-else :key="item.variant" :name="mark!" class="ui-toast__sign" />
      </Transition>
    </span>
    <div class="ui-toast__body">
      <div :key="item.turn" class="ui-toast__text" :data-again="item.again || undefined">
        <p :id="id" class="ui-toast__message"><template v-for="(part, at) in aroundNumbers(parts.before)" :key="at"><span v-if="at % 2" class="ui-toast__number">{{ part }}</span><template v-else>{{ part }}</template></template><RouterLink v-if="parts.link" :to="parts.link.to">{{ parts.link.text }}</RouterLink>{{ parts.after }}</p>
        <p v-if="item.detail" class="ui-toast__detail">{{ item.detail }}</p>
        <p v-if="often" class="ui-toast__detail">{{ t('ui.toastTimes', { n: item.times }) }}</p>
      </div>
      <Button v-if="item.action" size="sm" @click="emit('act', $event)">{{ item.action.label }}</Button>
    </div>
    <Button variant="ghost" size="sm" class="ui-toast__close" :label="t('ui.close')" @click="emit('close', $event)">
      <template #icon><Icon name="x" /></template>
    </Button>
  </div>
</template>

<style scoped>
.ui-toast__item {
  display: flex;
  align-items: flex-start;
  gap: var(--ui-space-2);
  padding-block: var(--ui-space-2);
  padding-inline: var(--ui-space-4) var(--ui-space-2);
  touch-action: pan-y pinch-zoom;
  overflow-wrap: anywhere;
}
/* The number of a record is not torn apart at the end of a line. */
.ui-toast__number { white-space: nowrap; }
/* It fades as a finger pushes it out. */
.ui-toast__item[data-swiping] { opacity: calc(1 - 0.75 * var(--ui-swiped, 0)); }
.ui-toast__item[data-variant="success"] { --_tone: var(--ui-success); }
.ui-toast__item[data-variant="warning"] { --_tone: var(--ui-warning); }
.ui-toast__item[data-variant="danger"] { --_tone: var(--ui-danger); }
/* Mark, words and X stand on the first line, which is as high as a small Button. */
.ui-toast__mark { height: var(--ui-control-h-sm); margin-inline: calc(-1 * var(--ui-space-1)) var(--ui-space-1); color: var(--ui-muted); }
.ui-toast__sign { fill: var(--_tone); stroke: var(--_board); }
/* Large text on a phone: the words have the room of the mark, which says nothing they do not. */
@container (max-width: 14rem) { .ui-toast__mark { display: none; } }
/* The action stands beside the words as long as they keep 10rem of width: under them a toast is twice as high, and covers what one works at. */
.ui-toast__body { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--ui-space-1) var(--ui-space-3); }
.ui-toast__text { flex: 1 1 min(10rem, 100%); min-width: 0; padding-block: calc((var(--ui-control-h-sm) - 1lh) / 2); text-wrap: pretty; }
.ui-toast__text[data-again] { animation: ui-toast-said var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-toast-said { from { opacity: 0; } }
.ui-toast__message { font-weight: var(--ui-weight-medium); }
.ui-toast__message > a { color: inherit; }
.ui-toast__detail { color: var(--ui-muted); }
/* What can be pressed is no smaller than the words beside it. Longer than its line it takes a second one, before it runs under the X. */
.ui-toast__body > .ui-button { max-width: 100%; padding-block: calc(var(--ui-control-h-sm) * 0.14); white-space: normal; text-align: start; font-size: inherit; }
</style>

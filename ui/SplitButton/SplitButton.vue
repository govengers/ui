<script setup lang="ts">
// SplitButton: the usual way to do something, and the other ways to do the same thing behind the
// chevron beside it. Two Buttons that look like one, a tab stop each. It takes Button's props, and what
// is not a prop (`data-action`, `@click`) goes to the main one; class and style
// stay on the whole. While it runs, whichever way was taken, the main one says so and both wait.
import { computed, useAttrs, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { useKeptFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import { sectionsOf } from '../Menu/menu'
import Menu, { type MenuEntry } from '../Menu/Menu.vue'
import type { Keys } from '../shortcuts'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** The other ways, in Menu's own form. Without any it is a Button. */
  items: readonly MenuEntry[]
  variant?: 'primary' | 'secondary' | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  type?: 'button' | 'submit' | undefined
  disabled?: boolean | undefined
  /** Why it is disabled, as at Button. */
  reason?: string | undefined
  loading?: boolean | undefined
  done?: boolean | undefined
  block?: boolean | undefined
  /** The shortcut of the usual way, as at Button. */
  keys?: Keys | undefined
  /** The name of the chevron and its menu: "Other ways to issue" says more than the default. */
  menuLabel?: string | undefined
}>(), { variant: 'primary', size: 'md', type: 'button' })

const { t } = useI18n()
/** A group with nothing in it, or a line alone, is no other way. */
const others = computed(() => sectionsOf(props.items).length > 0)
const attrs = useAttrs()
/** Off while its menu is open (the shortcut of the main one, a push): what it offers cannot be done now. */
const menu = useTemplateRef<InstanceType<typeof Menu>>('menu')
watch(() => props.disabled || props.loading, (off) => { if (off) menu.value?.close() })
/** Its last other way went while the chevron had the focus: the main one takes it. */
const root = useTemplateRef<HTMLElement>('root')
useKeptFocus(root, () => root.value?.querySelector('button'))
const mainAttrs = computed(() => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')))
</script>

<template>
  <span ref="root" class="ui-split-button" :class="attrs['class']" :style="attrs['style'] as string | undefined" :data-variant="variant" :data-block="block || undefined" :data-waiting="loading || undefined">
    <Button v-bind="mainAttrs" :variant="variant" :size="size" :type="type" :disabled="disabled" :reason="reason" :loading="loading" :done="done" :block="block" :keys="keys" :class="{ 'ui-split-button__main': others }">
      <template v-if="$slots.icon" #icon><slot name="icon" /></template>
      <slot />
    </Button>
    <Menu v-if="others" ref="menu" :items="items" :label="menuLabel ?? t('ui.otherWays')" align="end">
      <template #trigger="{ toggle, expanded }">
        <Button :variant="variant" :size="size" :disabled="disabled || loading" :reason="loading ? undefined : reason" :label="menuLabel ?? t('ui.otherWays')" class="ui-split-button__more" v-bind="expanded" @click="toggle">
          <template #icon><Icon name="chevron-down" /></template>
        </Button>
      </template>
    </Menu>
  </span>
</template>

<style scoped>
.ui-split-button { display: inline-flex; flex-shrink: 0; }
.ui-split-button[data-block] { display: flex; width: 100%; }
/* One shape: the inner corners are square, one line stands between the two. */
.ui-split-button > .ui-split-button__main { border-inline-end-width: 0; border-start-end-radius: 0; border-end-end-radius: 0; }
.ui-split-button .ui-split-button__more { min-width: calc(var(--_h) * 0.85); border-start-start-radius: 0; border-end-start-radius: 0; }
.ui-split-button[data-variant="primary"] .ui-split-button__more { border-inline-start-color: color-mix(in srgb, currentColor 32%, transparent); }
/* The line of the Button; a look that draws none has one between the two all the same, or nobody sees that there are two. */
.ui-split-button[data-variant="secondary"] .ui-split-button__more { border-inline-start-color: color-mix(in srgb, var(--ui-ink) 24%, var(--ui-button-line)); }
/* The ring of the one that has the focus lies over the other, on a line of the ground: on a filled
   Button it has the colour of the Button, and one side of it could not be seen. */
.ui-split-button :is(.ui-split-button__main, .ui-split-button__more):focus-visible { z-index: 1; box-shadow: calc(var(--_side) * 2px) 0 var(--ui-surface); }
.ui-split-button .ui-split-button__main { --_side: 1; }
.ui-split-button .ui-split-button__more { --_side: -1; }
[dir="rtl"] .ui-split-button .ui-split-button__main { --_side: -1; }
[dir="rtl"] .ui-split-button .ui-split-button__more { --_side: 1; }
/* It waits for the other one and is not off by itself: no other look for a moment. */
.ui-split-button[data-waiting] .ui-split-button__more { --ui-disabled-opacity: 1; cursor: progress; }
@media (forced-colors: active) {
  .ui-split-button[data-waiting] .ui-split-button__more.ui-button { color: ButtonText; border-color: ButtonText; }
  .ui-split-button[data-waiting][data-variant="primary"] .ui-split-button__more.ui-button { background: ButtonText; color: ButtonFace; forced-color-adjust: none; }
}
.ui-split-button .ui-split-button__more :deep(.ui-icon) { transition: rotate var(--ui-duration-move) var(--ui-ease), translate var(--ui-duration-fast) var(--ui-ease-out); }
.ui-split-button .ui-split-button__more[aria-expanded="true"] :deep(.ui-icon) { rotate: 180deg; }
@media (pointer: coarse) {
  .ui-split-button .ui-split-button__more { min-width: var(--ui-touch-min); }
}
</style>

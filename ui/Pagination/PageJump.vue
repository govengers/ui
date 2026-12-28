<script setup lang="ts">
// PageJump: any page by its number, in a panel at the button that asks for it: a gap between the numbers,
// or on a phone the current page.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import { formatNumber } from '../format'
import Input from '../Input/Input.vue'
import Popover from '../Popover/Popover.vue'
import { pageOf } from './pages'

const props = defineProps<{
  /** The last page, or Infinity where nobody knows it. */
  pages: number
}>()
const emit = defineEmits<{ go: [page: number] }>()
defineSlots<{
  /** The button that opens it. */
  trigger?: (scope: { toggle: () => void; expanded: Record<string, unknown> }) => unknown
  /** What else is set in the panel. */
  default?: (scope: { close: () => void }) => unknown
}>()

const { t, locale } = useI18n()
const wanted = ref('')
const refused = ref('')

function jump(close: () => void): void {
  const page = pageOf(wanted.value, locale.value)
  if (!(page >= 1 && page <= props.pages)) {
    refused.value = props.pages === Infinity ? t('ui.pageFrom') : t('ui.pageBetween', { pages: formatNumber(props.pages, locale.value) })
    return
  }
  close()
  emit('go', page)
}
function fresh(): void {
  wanted.value = refused.value = ''
}
</script>

<template>
  <Popover align="center" :label="t('ui.goToPage')" @open="fresh">
    <template #trigger="scope"><slot name="trigger" v-bind="scope" /></template>
    <template #default="{ close }">
      <!-- Not for a form of the page around the list. -->
      <form class="ui-page-jump" novalidate @submit.prevent.stop="jump(close)">
        <Field :label="t('ui.goToPage')" :error="refused || undefined">
          <div class="ui-page-jump__wanted">
            <Input v-model="wanted" name="page" size="sm" inputmode="numeric" autocomplete="off" :placeholder="pages === Infinity ? undefined : `1–${formatNumber(pages, locale)}`" @update:model-value="refused = ''" />
            <Button type="submit" size="sm">{{ t('ui.go') }}</Button>
          </div>
        </Field>
        <slot :close="close" />
      </form>
    </template>
  </Popover>
</template>

<style scoped>
.ui-page-jump { display: grid; gap: var(--ui-space-2); width: 14rem; padding: var(--ui-space-3); }
.ui-page-jump__wanted { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2); }
</style>

<script setup lang="ts">
// PageSize: how many rows a page has. Under a wide list it stands in the pager, else in the panel of PageJump.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Select from '../Select/Select.vue'

const props = defineProps<{ sizes: readonly number[] }>()
const size = defineModel<number>({ required: true })

const { t } = useI18n()
const digits = computed(() => String(Math.max(...props.sizes)).length)
</script>

<template>
  <label class="ui-page-size" :style="{ '--_digits': digits }">
    {{ t('ui.rowsPerPage') }}
    <Select size="sm" class="ui-page-size__select" :model-value="size" :options="sizes.map((value) => ({ value, label: String(value) }))" @update:model-value="(value) => (size = Number(value))" />
  </label>
</template>

<style scoped>
.ui-page-size { display: flex; align-items: center; gap: var(--ui-space-1); white-space: nowrap; }
/* As wide as its longest number with its arrow, which stands beside the number and not somewhere. */
.ui-page-size__select { flex: none; width: calc((var(--_digits) + 1) * 1ch + 3 * var(--ui-control-px) + var(--ui-icon-sm)); }
/* Set once and then left alone: quieter than the arrows, which are used on every page. */
.ui-page-size__select :deep(select:not(:focus-visible)) { background-color: transparent; border-color: transparent; }
@media (hover: hover) { .ui-page-size__select :deep(select:hover:not(:focus-visible)) { background-color: var(--ui-surface); border-color: var(--ui-field-line-hover); } }
</style>

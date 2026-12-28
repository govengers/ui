<script lang="ts">
import type { MenuItem } from '../Menu/Menu.vue'

export interface PageAction extends MenuItem {
  /** The one the page is for: it stands at the end and folds last. One at most. */
  primary?: boolean | undefined
  loading?: boolean | undefined
  /** Always in the menu: seldom used. One with `danger` is there without it. */
  folded?: boolean | undefined
}
</script>

<script setup lang="ts">
// PageActions: the actions of a page in one row. The first ones as Buttons, as many as the header has
// room for, the rest and what is dangerous in one menu, the primary one at the end.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Menu from '../Menu/Menu.vue'

const props = defineProps<{
  actions: readonly PageAction[]
  /** How many of those beside the primary one have room. */
  count: number
  size?: 'sm' | 'md' | undefined
}>()
const { t } = useI18n()

const primary = computed(() => props.actions.find(action => action.primary))
const beside = computed(() => props.actions.filter(action => !action.primary && !action.folded && !action.danger))
const always = computed(() => props.actions.filter(action => !action.primary && action.folded && !action.danger))
const danger = computed(() => props.actions.filter(action => !action.primary && action.danger))
const menu = computed<MenuItem[]>(() => {
  const calm = [...beside.value.slice(props.count), ...always.value]
  return [...calm, ...(calm.length > 0 && danger.value.length > 0 ? [{ label: '-' }] : []), ...danger.value]
    .map(({ label, icon, danger, disabled, loading, action, to, run }: PageAction) => ({ label, icon, danger, action, to, run, disabled: disabled || loading }))
})
</script>

<template>
  <div class="ui-page-actions">
    <span v-for="(action, index) in beside" :key="action.label" data-fit="action" :data-away="index >= count || undefined">
      <Button :size="size" :to="action.to" :disabled="action.disabled" :loading="action.loading" :data-action="index < count ? action.action : undefined" @click="action.run?.()">
        <template v-if="action.icon" #icon><Icon :name="action.icon" /></template>{{ action.label }}
      </Button>
    </span>
    <span data-fit="more" :data-away="menu.length === 0 || undefined">
      <Menu :items="menu">
        <template #trigger="{ toggle, expanded }"><Button :size="size" :label="t('ui.actions')" v-bind="expanded" @click="toggle"><template #icon><Icon name="ellipsis" /></template></Button></template>
      </Menu>
    </span>
    <span v-if="primary" class="ui-page-actions__primary" data-fit="primary">
      <Button variant="primary" :size="size" :to="primary.to" :disabled="primary.disabled" :loading="primary.loading" :data-action="primary.action" @click="primary.run?.()">
        <template v-if="primary.icon" #icon><Icon :name="primary.icon" /></template>{{ primary.label }}
      </Button>
    </span>
  </div>
</template>

<style scoped>
.ui-page-actions { position: relative; flex: none; display: flex; align-items: center; gap: var(--ui-space-2); }
/* Out of the row, but still as wide as it is: fit.ts measures it. */
.ui-page-actions > [data-away] { position: absolute; inset-inline-end: 0; visibility: hidden; }
</style>

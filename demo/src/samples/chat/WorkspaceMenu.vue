<script setup lang="ts">
// The name of the workspace, which opens the choice of both with what waits in each. A change goes to
// the start: the place one was at belongs to the other one.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Icon from '../../../../ui/Icon/Icon.vue'
import Menu, { type MenuEntry } from '../../../../ui/Menu/Menu.vue'
import { openWorkspace } from './commands/settings'
import { state } from './state'
import { useWaiting } from './store'

const { t } = useI18n()
const router = useRouter()
const waiting = useWaiting()
const name = computed(() => state.workspaces[state.workspace]!.name)
const items = computed<MenuEntry[]>(() => [{
  single: true,
  items: Object.values(state.workspaces).map(({ id, name: label }) => ({
    label, detail: t('chat.workspace.waits', waiting.count(id)), checked: id === state.workspace, action: 'openWorkspace',
    run: async () => {
      if (id === state.workspace) return
      // First there, then the change: the place one was at stays with the workspace it belongs to, for the way back.
      await router.push({ name: 'catchUp' })
      openWorkspace({ id })
    },
  })),
}])
</script>

<template>
  <Menu :items="items" align="start" :label="t('chat.workspace.switch', { name })">
    <template #trigger="{ toggle, expanded }">
      <button type="button" class="workspace" :aria-label="t('chat.workspace.switch', { name })" v-bind="expanded" @click="toggle">
        <span class="name ui-display">{{ name }}</span><Icon name="chevron-down" size="sm" />
      </button>
    </template>
  </Menu>
</template>

<style scoped>
.workspace {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-1);
  min-width: 0;
  min-height: max(var(--ui-control-h-sm), var(--ui-touch-min, 0px));
  margin-inline-start: calc(var(--ui-space-2) * -1);
  padding-inline: var(--ui-space-2);
  border: 0;
  border-radius: var(--ui-radius-control);
  background: none;
  color: inherit;
  font: inherit;
}
/* Its last word tells it from the project of the same name: in a narrow column it has a second line. */
.name { display: -webkit-box; min-width: 0; overflow: hidden; line-height: var(--ui-leading-tight); text-align: start; white-space: normal; text-wrap: balance; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
@media (hover: hover) { .workspace:hover { background: var(--ui-nav-list-hover, var(--ui-surface-2)); } }
</style>

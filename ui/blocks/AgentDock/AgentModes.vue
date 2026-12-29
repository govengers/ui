<script setup lang="ts">
// AgentModes: what the agent does with the next question, in words, beside where it is written (D25).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import Menu from '../../Menu/Menu.vue'
import type { AgentMode } from './dock'

const mode = defineModel<AgentMode>({ required: true })
const { modes = ['chat', 'guide', 'drive'] } = defineProps<{ modes?: readonly AgentMode[] | undefined }>()
const { t } = useI18n()
const words = computed(() => ({
  chat: { label: t('ui.agentAnswers'), hint: t('ui.agentAnswersHint') },
  guide: { label: t('ui.agentShows'), hint: t('ui.agentShowsHint') },
  drive: { label: t('ui.agentDoes'), hint: t('ui.agentDoesHint') },
}))
const icons: Record<AgentMode, IconName> = { chat: 'message-square', guide: 'mouse-pointer', drive: 'play' }
const items = computed(() => [{
  single: true as const,
  items: modes.map((value) => ({ ...words.value[value], icon: icons[value], checked: mode.value === value, run: () => { mode.value = value } })),
}])
</script>

<template>
  <Menu :items="items" align="start" :label="t('ui.agentMode')">
    <template #trigger="{ toggle, expanded }">
      <Button size="sm" variant="ghost" class="ui-agent-modes" v-bind="expanded" :aria-label="`${t('ui.agentMode')}: ${words[mode].label}`" @click="toggle">{{ words[mode].label }}<template #trailing><Icon name="chevron-down" /></template></Button>
    </template>
  </Menu>
</template>

<style scoped>
/* Its words begin where those of the field do. */
.ui-agent-modes { padding-inline: var(--ui-space-2); }
</style>

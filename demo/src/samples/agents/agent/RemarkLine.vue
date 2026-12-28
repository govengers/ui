<script setup lang="ts">
// The text of an agent and its switches say two different things: which line, which tool, and the way to it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Id } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import type { Remark } from '../rules/remarks'

/** `to`: the side on which it can be put right from here. */
const props = withDefaults(defineProps<{ remark: Remark; agent: Id; to?: 'text' | 'tools' }>(), { to: 'text' })
const { t } = useI18n()
const { euro } = useWords()
const text = computed(() => {
  const { kind, line, tool, amount } = props.remark
  return t(`agents.agent.remark.${kind}`, { line, tool: tool.name, says: euro(amount ?? 0), upTo: tool.upTo === null ? t('agents.agent.tool.any') : euro(tool.upTo) })
})
</script>

<template>
  <p class="remark"><Icon name="triangle-exclamation-point" size="sm" /><span>{{ text }} <RouterLink :to="linkTo('agents.detail', { id: agent }, to === 'text' ? { tab: 'text' } : { tool: remark.tool.id })!">{{ t(`agents.agent.remark.to.${to}`) }}</RouterLink></span></p>
</template>

<style scoped>
.remark { margin: 0; display: flex; gap: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.remark > .ui-icon { color: var(--ui-warning-ink); margin-block-start: 0.15em; }
a { color: var(--ui-accent); text-underline-offset: 3px; }
</style>

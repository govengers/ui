<script setup lang="ts">
// What the agent may do, one switch per tool, and beside it what this month has shown: that is what one
// decides on. What people were asked about most stands first; that is what one comes to change.
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDateTime } from '../../../../../ui/format'
import { useAct } from '../act'
import type { Cents, Mode, ToolRule } from '../model'
import { useWords } from '../parts/words'
import ToolRow from './ToolRow.vue'
import { askedOf } from '../rules/changes'
import type { OpenAgent } from './useAgent'

/** `asked`: the tool the Desk has sent somebody here for. */
const props = defineProps<{ open: OpenAgent; asked: string }>()
const { t, locale } = useI18n()
const { act } = useAct()
const { now } = useWords()
const { agent, setup, live } = props.open
/** What was refused, with what was asked for: another try asks for the same. */
const error = ref<{ tool: ToolRule; mode: Mode; upTo: Cents | null; text: string } | null>(null)
const list = useTemplateRef<HTMLElement>('list')

async function change(tool: ToolRule, mode: Mode, upTo: Cents | null): Promise<void> {
  const refused = await act('setTool', { agent: agent.value!.id, tool: tool.id, mode, upTo })
  error.value = refused === null ? null : { tool, mode, upTo, text: refused.text }
}
onMounted(async () => {
  if (props.asked === '') return
  await nextTick()
  const row = list.value?.querySelector<HTMLElement>(`[data-tool="${CSS.escape(props.asked)}"]`)
  row?.scrollIntoView?.({ block: 'nearest' })
  row?.querySelector<HTMLElement>('input:checked')?.focus({ preventScroll: true })
})
/** By what was asked, not by the switch: a row does not jump away under the hand that has just set it. */
const tools = computed(() => [...setup.value.tools].sort((left, right) => askedOf(right) - askedOf(left)))
const month = (): string => formatDateTime(now.value, locale.value, { month: 'long' })
</script>

<template>
  <section class="tools">
    <p class="head"><span>{{ t('agents.agent.tool.what') }}</span><span class="month">{{ t('agents.agent.tool.month', { month: month() }) }}</span></p>
    <ul ref="list">
      <ToolRow
        v-for="tool in tools" :key="tool.id" :tool="tool" :live="live.tools.find((each) => each.id === tool.id)" :agent="agent!" :setup="setup" :looked="tool.id === asked"
        :error="error?.tool.id === tool.id ? error.text : undefined" @retry="change(error!.tool, error!.mode, error!.upTo)" @change="(mode, upTo) => change(tool, mode, upTo)"
      />
    </ul>
  </section>
</template>

<style scoped>
/* One set of columns for the head and every row. The evidence has the most room: one decides on it. */
.tools { --tool-columns: minmax(0, 13rem) minmax(0, 1fr) 13rem; }
.head { margin: 0; display: grid; grid-template-columns: var(--tool-columns); gap: var(--ui-space-6); color: var(--ui-muted); font-size: var(--ui-text-sm); }
ul { margin: 0; padding: 0; list-style: none; }
@container ui-pane (width >= 52rem) { .tools { --tool-columns: minmax(0, 15rem) minmax(0, 1fr) 15rem; } }
@container ui-pane (width < 44rem) { .head { display: none; } }
</style>

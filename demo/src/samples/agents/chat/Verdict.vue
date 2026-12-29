<script setup lang="ts">
// Whether an answer was of use. Who says no is asked what was wrong, in one line, which whoever looks
// after the agent reads.
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Popover from '../../../../../ui/Popover/Popover.vue'
import { useAct } from '../act'
import type { Message } from '../model'
import { useWords } from '../parts/words'
import { you } from '../rules/runs'
import { find } from '../rules/tables'
import { useStore } from '../store'

const props = defineProps<{ message: Message }>()
const { t } = useI18n()
const { state } = useStore()
const { name } = useWords()
/** Who looks after the agent, unless it is oneself. */
const owner = computed(() => { const by = find(state.value, 'agents', props.message.from)?.owner ?? null; return by === you(state.value) ? undefined : name(by) })
// One of these stands under every answer.
const id = useId()
const { act } = useAct()
const asking = ref(false)
const why = ref('')
const problem = ref<string>()
const field = useTemplateRef<InstanceType<typeof Input>>('field')

async function rate(liked: boolean): Promise<void> {
  const same = props.message.liked === liked
  // Nothing was said about it yet: the question comes back, with what was typed.
  const unsaid = same && !liked && props.message.why === null
  if (!unsaid) await act('rateAnswer', { message: props.message.id, liked: same ? null : liked })
  asking.value = !liked && (!same || unsaid)
  if (!asking.value) return
  problem.value = undefined
  await nextTick()
  field.value?.focus()
}
async function tell(): Promise<void> {
  problem.value = (await act('rateAnswer', { message: props.message.id, liked: false, why: why.value }))?.text
  if (problem.value !== undefined) return field.value?.focus()
  asking.value = false
  why.value = ''
}
async function takeBack(): Promise<void> {
  await act('rateAnswer', { message: props.message.id, liked: null })
  asking.value = false
  why.value = ''
}
</script>

<template>
  <span class="verdict">
    <Button size="sm" variant="ghost" data-action="rateAnswer" :label="t('agents.chat.rate.good')" :aria-pressed="message.liked === true" @click="rate(true)"><template #icon><Icon name="thumbs-up" /></template></Button>
    <Popover v-model="asking" :title="t('agents.chat.rate.what')" placement="auto">
      <template #trigger><Button size="sm" variant="ghost" data-action="rateAnswer" :label="t('agents.chat.rate.bad')" :aria-pressed="message.liked === false" @click="rate(false)"><template #icon><Icon name="thumbs-down" /></template></Button></template>
      <form :id="id" novalidate @submit.prevent="tell"><Field :label="t('agents.chat.rate.what')" hide-label :hint="owner === undefined ? t('agents.chat.rate.yours') : t('agents.chat.rate.reads', { name: owner })" :error="problem"><Input ref="field" v-model="why" name="why" :placeholder="t('agents.chat.rate.example')" autocomplete="off" /></Field></form>
      <template #actions><Button size="sm" variant="ghost" data-action="rateAnswer" @click="takeBack">{{ t('agents.chat.rate.none') }}</Button><Button size="sm" type="submit" :form="id" variant="primary" data-action="rateAnswer">{{ t('agents.chat.rate.tell') }}</Button></template>
    </Popover>
  </span>
</template>

<style scoped>
.verdict { display: inline-flex; }
[aria-pressed="true"] { color: var(--ui-accent); }
form { inline-size: 18rem; max-inline-size: 100%; }
</style>

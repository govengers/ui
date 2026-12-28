<script setup lang="ts">
// Whether an answer was of use. Who says no is asked what was wrong, in one line, which whoever looks
// after the agent reads.
import { nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Popover from '../../../../../ui/Popover/Popover.vue'
import { useAct } from '../act'
import type { Message } from '../model'

const props = defineProps<{ message: Message; /** Who looks after the agent, unless it is oneself. */ owner: string | undefined }>()
const { t } = useI18n()
const { act } = useAct()
const asking = ref(false)
const why = ref('')
const field = useTemplateRef<InstanceType<typeof Input>>('field')

async function rate(liked: boolean): Promise<void> {
  const same = props.message.liked === liked
  await act('rateAnswer', { message: props.message.id, liked: same ? null : liked })
  asking.value = !liked && !same
  if (!asking.value) return
  why.value = ''
  await nextTick()
  field.value?.focus()
}
async function tell(): Promise<void> {
  if (await act('rateAnswer', { message: props.message.id, liked: false, why: why.value }) === null) asking.value = false
}
</script>

<template>
  <span class="verdict">
    <Button size="sm" variant="ghost" data-action="rateAnswer" :label="t('agents.chat.rate.good')" :aria-pressed="message.liked === true" @click="rate(true)"><template #icon><Icon name="thumbs-up" /></template></Button>
    <Popover v-model="asking" :title="t('agents.chat.rate.what')" placement="auto">
      <template #trigger><Button size="sm" variant="ghost" data-action="rateAnswer" :label="t('agents.chat.rate.bad')" :aria-pressed="message.liked === false" @click="rate(false)"><template #icon><Icon name="thumbs-down" /></template></Button></template>
      <form id="why" @submit.prevent="tell"><Input ref="field" v-model="why" name="why" :aria-label="t('agents.chat.rate.what')" :placeholder="t('agents.chat.rate.example')" autocomplete="off" /><p>{{ owner === undefined ? t('agents.chat.rate.yours') : t('agents.chat.rate.reads', { name: owner }) }}</p></form>
      <template #actions><Button size="sm" type="submit" form="why" variant="primary" data-action="rateAnswer" :disabled="why.trim() === ''">{{ t('agents.chat.rate.tell') }}</Button></template>
    </Popover>
  </span>
</template>

<style scoped>
.verdict { display: inline-flex; }
[aria-pressed="true"] { color: var(--ui-accent); }
form { display: grid; gap: var(--ui-space-2); inline-size: 18rem; max-inline-size: 100%; }
p { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>

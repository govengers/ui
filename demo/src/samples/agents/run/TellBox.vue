<script setup lang="ts">
// A word to a running agent: it reads it after its present step, or at once. Until it is read it stands
// here and can be taken back.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useAct, type Refused } from '../act'
import type { Run } from '../model'

const props = defineProps<{ run: Run }>()
const { t } = useI18n()
const { act, busy } = useAct()
const text = ref('')
const error = ref<Refused | null>(null)
watch(text, () => { error.value = null })

async function tell(now: boolean): Promise<void> {
  error.value = await act('steerRun', { run: props.run.id, text: text.value, now })
  if (error.value === null) text.value = ''
}
/** Enter sends, Shift and Enter breaks the line; not while a word is being composed. */
function onEnter(event: KeyboardEvent): void {
  if (event.shiftKey || event.isComposing) return
  event.preventDefault()
  void tell(false)
}
</script>

<template>
  <div class="tell">
    <Transition name="ui-swap" mode="out-in">
      <div v-if="run.told" class="told" role="status">
        <p><span>{{ t('agents.run.tell.waits') }}</span>{{ run.told.text }}</p>
        <Button size="sm" data-action="takeBackMessage" :loading="busy" @click="act('takeBackMessage', { run: run.id })">{{ t('agents.run.tell.takeBack') }}</Button>
      </div>
      <form v-else novalidate @submit.prevent="tell(false)">
        <Field :label="t('agents.run.tell.label')" :error="error?.text"><Textarea v-model="text" name="message" :rows="2" :placeholder="t('agents.run.tell.placeholder')" @keydown.enter="onEnter" /></Field>
        <div class="buttons">
          <Button type="submit" data-action="steerRun" :loading="busy">{{ t('agents.run.tell.after') }}</Button>
          <Button variant="ghost" data-action="steerRun" @click="tell(true)">{{ t('agents.run.tell.now') }}</Button>
        </div>
      </form>
    </Transition>
  </div>
</template>

<style scoped>
.tell { margin-block-start: var(--ui-space-6); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); max-inline-size: 44rem; }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-2); }
.told { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3); }
.told p { margin: 0; flex: 1 1 16rem; overflow-wrap: anywhere; }
.told span { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>

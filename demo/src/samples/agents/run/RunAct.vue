<script setup lang="ts">
// The one thing to do about a run, where the header of its page is out of sight: decide, stop it, let it go on.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useSteady } from '../../../../../ui/steady'
import { useAct } from '../act'
import type { Run } from '../model'
import { linkTo } from '../routes'
import { toDecide } from '../rules/desk'
import { canContinue, isWorking } from '../rules/runs'
import { useStore } from '../store'

const props = defineProps<{ run: Run }>()
const emit = defineEmits<{ refused: [why: string] }>()
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const request = computed(() => toDecide(state.value, props.run.id))
const turns = computed(() => (isWorking(props.run) ? 'stop' as const : canContinue(state.value, props.run) ? 'continue' as const : undefined))
const press = async (): Promise<void> => { emit('refused', (await act(turns.value === 'stop' ? 'stopRun' : 'continueRun', { run: props.run.id }))?.text ?? '') }
/** Continue comes to where Stop was: a second press on Stop does not press it. */
const steady = useSteady(() => props.run.state)
</script>

<template>
  <Button v-if="request" size="sm" variant="primary" :to="linkTo('desk', {}, { item: request.id })!">{{ t('agents.run.decide') }}</Button>
  <Button v-else-if="turns" size="sm" :data-action="`${turns}Run`" :loading="busy" v-bind="steady" @click="press">{{ t(`agents.desk.act.${turns}`) }}</Button>
</template>

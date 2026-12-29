<script setup lang="ts">
// What a run was told and has not read yet, with the way to take it back. It is there as long as it is unread,
// also while the run stands still.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useAct } from '../act'
import type { Run } from '../model'
import { canContinue, isWorking } from '../rules/runs'
import { useStore } from '../store'

const props = defineProps<{ run: Run }>()
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const error = ref('')
async function takeBack(): Promise<void> { error.value = (await act('takeBackMessage', { run: props.run.id }))?.text ?? '' }
const when = computed(() => t(`agents.run.tell.${isWorking(props.run) ? 'waits' : canContinue(state.value, props.run) ? 'waitsOn' : 'unread'}`))
</script>

<template>
  <p v-if="error" class="error" role="alert">{{ error }}</p>
  <div v-if="run.told" class="told" role="status">
    <p><span>{{ when }}</span>{{ run.told.text }}</p>
    <Button size="sm" data-action="takeBackMessage" :loading="busy" @click="takeBack">{{ t('agents.run.tell.takeBack') }}</Button>
  </div>
</template>

<style scoped>
.told { flex: 1 1 100%; max-inline-size: var(--ui-content-max); display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); }
p { margin: 0; min-inline-size: 0; overflow-wrap: anywhere; white-space: pre-line; }
.told span { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>

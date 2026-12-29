<script setup lang="ts">
// What a person gets by mail: one switch per event, each saved by its press. The switch waits, and goes
// back with the reason when the server says no.
import { onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveConnection } from '@/api/vue'
// In a project: import { calls, live } from '@/api/api'
import { calls, live } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import Switch from '../../ui/Switch/Switch.vue'
import { toast } from '../../ui/Toast/toast'
import { errorText } from '../../ui/submit'
const { t } = useI18n()
const connection = useLiveConnection()
const me = useLive(live.me)
// REPLACE: what happens in your application that somebody may want to hear of.
const events = ['mailOrders', 'mailPaid', 'mailLate', 'mailWeekly'] as const

let gone = false
onBeforeUnmount(() => { gone = true })
/** Whoever has gone on to another part does not see the switch go back: a toast says it there. */
async function save(event: typeof events[number], value: boolean): Promise<void> {
  try {
    await connection.value.call(calls.updateMe, {}, { [event]: value })
  } catch (failure) {
    if (!gone) throw failure
    toast({ message: t('settings.mails.notSaved', { what: t(`settings.mails.${event}`), why: errorText(failure, t) }), variant: 'danger' })
  }
}
</script>

<template>
  <Card class="mails" as="section" :title="t('settings.mails.title')" :description="me.data.value && t('settings.mails.what', { email: me.data.value.email })">
    <EmptyState v-if="me.error.value && !me.data.value" kind="failed">
      <template #action><Button @click="me.retry()">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <Skeleton v-else :loading="!me.data.value">
      <template #shape><Skeleton shape="row" lead="none" :count="events.length" /></template>
      <Switch
        v-for="event in events" :key="event" label-side="start" :name="event" data-action="updateMe"
        :label="t(`settings.mails.${event}`)" :description="t(`settings.mails.${event}What`)"
        :model-value="me.data.value?.[event]" :save="value => save(event, value)"
      />
    </Skeleton>
  </Card>
</template>

<style scoped>
.mails { max-width: var(--ui-content-max); }
/* The rows bring the height of a control: the last one stands as far from the edge as any content does. */
.mails :deep(.ui-switch:last-child) { margin-block-end: calc((1lh - var(--ui-control-h)) / 2); }
</style>

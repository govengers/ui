<script setup lang="ts">
// Later: when something comes back. The usual times, no time at all, or one you pick; what has a deadline comes
// back before it.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { useNow } from '../../../../../ui/now'
import type { Keys } from '../../../../../ui/shortcuts'
import { laterTimes } from '../derive/later'
import { momentOf } from '../time'
import type { Moment } from '../types'
import { useWords } from '../words'
import PickTime from './PickTime.vue'

/** `short`: only the icon, where there is no room for the word. `keys`: what opens it on this page. `due`: until when it wants an answer. */
const props = defineProps<{ short?: boolean; size?: 'sm' | 'md'; keys?: Keys; due?: Moment | undefined }>()
const emit = defineEmits<{ choose: [until: Moment | undefined] }>()

const { t } = useI18n()
const words = useWords()
const minute = useNow('minute')
const menu = ref<InstanceType<typeof Menu>>()
const time = useTemplateRef<InstanceType<typeof PickTime>>('time')
defineExpose({ open: () => menu.value?.open() })

/** In the last minutes before an answer is due nothing can be put off any more. */
const times = computed(() => laterTimes(momentOf(minute.value), props.due))
const items = computed<MenuItem[]>(() => [
  ...times.value.map(({ kind, at }) => ({ label: t(`chat.item.${kind}`, { time: kind === 'before' ? words.by(at) : words.clock(at) }), action: 'snoozeItem', run: () => emit('choose', at) })),
  ...(props.due === undefined ? [{ label: t('chat.item.open'), action: 'snoozeItem', run: () => emit('choose', undefined) }] : []),
  { label: '-' },
  { label: t('chat.item.pick'), icon: 'calendar', run: () => time.value?.open() },
])
</script>

<template>
  <Menu v-if="times.length > 0" ref="menu" :items="items" :label="t('chat.item.later')">
    <template #trigger="{ toggle, expanded }">
      <Button v-bind="expanded" :size="size" :variant="short ? 'ghost' : 'secondary'" :label="short ? t('chat.item.later') : undefined" :keys="keys" @click="toggle">
        <template #icon><Icon name="clock" /></template><template v-if="!short" #default>{{ t('chat.item.later') }}</template>
      </Button>
    </template>
  </Menu>
  <PickTime ref="time" :title="t('chat.item.pickTitle')" :go="t('chat.item.pickAction')" action="snoozeItem" :due="due" @choose="emit('choose', $event)" />
</template>

<script setup lang="ts">
// Later: when something comes back. The usual times, no time at all, or one you pick.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { useNow } from '../../../../../ui/now'
import { ariaKeys } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import { laterTimes } from '../derive/later'
import { dayAt, momentOf } from '../time'
import type { Moment } from '../types'
import { useWords } from '../words'

/** `short`: only the icon, where there is no room for the word. */
defineProps<{ short?: boolean }>()
const emit = defineEmits<{ choose: [until: Moment | undefined] }>()

const { t } = useI18n()
const words = useWords()
const minute = useNow('minute')
const menu = ref<InstanceType<typeof Menu>>()
defineExpose({ open: () => menu.value?.toggle() })

const items = computed<MenuItem[]>(() => [
  ...laterTimes(momentOf(minute.value)).map(({ kind, at }) => ({ label: t(`chat.item.${kind}`, { time: words.clock(at) }), action: 'snoozeItem', run: () => emit('choose', at) })),
  { label: t('chat.item.open'), action: 'snoozeItem', run: () => emit('choose', undefined) },
  { label: '-' },
  { label: t('chat.item.pick'), icon: 'calendar', run: pick },
])

/** As the field writes it: "2027-01-20T08:00". */
const time = ref('')
const earliest = ref('')
const picking = ref(false)
function pick(): void {
  const now = words.now()
  earliest.value = now.slice(0, 16)
  time.value = dayAt(now, 1, '08:00').slice(0, 16)
  picking.value = true
}
const { form, errors } = useSubmit(async () => {
  picking.value = false
  emit('choose', `${time.value}:00.000`)
})
</script>

<template>
  <Menu ref="menu" :items="items" :label="t('chat.item.later')">
    <template #trigger="{ toggle, expanded }">
      <Button v-bind="expanded" :variant="short ? 'ghost' : 'secondary'" :label="short ? t('chat.item.later') : undefined" :aria-keyshortcuts="ariaKeys('h')" @click="toggle">
        <template #icon><Icon name="clock" /></template><template v-if="!short">{{ t('chat.item.later') }}</template>
      </Button>
    </template>
  </Menu>
  <Dialog v-model="picking" :title="t('chat.item.pickTitle')" size="sm">
    <form id="chat-later" v-bind="form">
      <Field :label="t('chat.item.pickLabel')" :error="errors['until']" required><Input v-model="time" type="datetime-local" name="until" :min="earliest" /></Field>
    </form>
    <template #actions>
      <Button @click="picking = false">{{ t('ui.cancel') }}</Button>
      <Button type="submit" form="chat-later" variant="primary" data-action="snoozeItem">{{ t('chat.item.pickAction') }}</Button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
// A short form in the place of a line's details: what to choose, one button that says what happens,
// the reason when it did not, and the way back without having done anything.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import { useSubmit } from '../../../../../../ui/submit'

const props = defineProps<{ title: string; submitLabel: string; action: string; send: () => Promise<unknown> }>()
const emit = defineEmits<{ done: []; back: [] }>()
const { t } = useI18n()
const { form, busy, error } = useSubmit(async () => {
  await props.send()
  emit('done')
})
</script>

<template>
  <form class="pane-form" v-bind="form" :aria-label="title" @keydown.escape.stop.prevent="emit('back')">
    <h3>{{ title }}</h3>
    <slot />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="buttons">
      <Button type="submit" variant="primary" :data-action="action" :loading="busy">{{ submitLabel }}</Button>
      <Button variant="ghost" @click="emit('back')">{{ t('accounting.bank.find.back') }}</Button>
    </div>
  </form>
</template>

<style scoped>
.pane-form { display: grid; gap: var(--ui-space-4); }
.pane-form h3 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.error { margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>

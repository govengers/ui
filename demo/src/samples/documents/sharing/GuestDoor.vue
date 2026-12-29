<script setup lang="ts">
// The password of a link. It says who shares something, and not what.
import { nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { company } from '../model/people'

const props = defineProps<{ person: string; /** True when it was the right one. */ enter: (password: string) => Promise<boolean> }>()
const { t } = useI18n()
const password = ref('')
const wrong = ref(0)
const field = useTemplateRef<HTMLElement>('field')
const { form, busy, error, errors } = useSubmit(async () => {
  if (await props.enter(password.value.trim())) return
  wrong.value += 1
  await nextTick()
  field.value?.querySelector('input')?.select()
})
</script>

<template>
  <form v-bind="form" class="door">
    <h1>{{ t('documents.sharing.guest.locked', { person, company: company.name }) }}</h1>
    <div ref="field">
      <Field :label="t('documents.sharing.guest.password')" :hint="t('documents.sharing.guest.ask', { person })" :error="errors['password'] ?? (wrong === 0 ? undefined : wrong < 3 ? t('documents.sharing.guest.wrong') : t('documents.sharing.guest.wrongAgain', { person }))" required>
        <Input v-model="password" type="password" name="password" autocomplete="off" autofocus />
      </Field>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="ways">
      <Button type="submit" variant="primary" data-action="openShare" :loading="busy">{{ t('documents.sharing.guest.open') }}</Button>
      <Button variant="ghost" :href="`mailto:${company.email}?subject=${encodeURIComponent(t('documents.sharing.guest.askSubject'))}`">{{ t('documents.sharing.guest.write', { company: company.short }) }}</Button>
    </div>
  </form>
</template>

<style scoped>
.door { display: grid; justify-items: start; gap: var(--ui-space-5); max-inline-size: 26rem; }
.door > div { inline-size: 100%; }
h1 { margin: 0; font-size: var(--ui-text-xl); text-wrap: balance; }
p { margin: 0; color: var(--ui-danger); }
</style>

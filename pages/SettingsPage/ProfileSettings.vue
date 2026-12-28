<script setup lang="ts">
// Who the person is to the others: the picture, which counts from the moment it is chosen, and the name
// with a Save. The address is what one signs in with; it is shown, not asked for.
import { useI18n } from 'vue-i18n'
// In a project: import { type UpdateMe, type User } from '@/api/api'
import { type UpdateMe, type User } from '@/fake/api'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import DetailForm from '../../ui/blocks/DetailForm/DetailForm.vue'
import type { LiveFormState } from '../../ui/blocks/LiveForm/liveForm'
import PictureField from './PictureField.vue'

defineProps<{ form: LiveFormState<User, UpdateMe> }>()
const { t } = useI18n()
</script>

<template>
  <DetailForm class="profile" :form="form" :title="t('settings.profile.title')" :description="t('settings.profile.what')" :rows="3" action="updateMe">
    <template #default="{ fields, errors }">
      <Field row group :label="t('settings.profile.picture')" :hint="t('settings.profile.pictureHint')">
        <PictureField v-if="form.item.value" :name="form.item.value.name" :src="form.item.value.avatar" />
      </Field>
      <Field row :label="t('settings.profile.name')" :error="errors.name" required>
        <Input v-model="fields.name" name="name" autocomplete="name" />
      </Field>
      <Field row :label="t('settings.profile.email')" :hint="t('settings.profile.emailHint')">
        <Input :model-value="form.item.value?.email" type="email" name="email" readonly />
      </Field>
    </template>
  </DetailForm>
</template>

<style scoped>
.profile { max-width: var(--ui-content-max); }
</style>

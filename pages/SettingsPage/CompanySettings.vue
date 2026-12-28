<script setup lang="ts">
// What counts for everybody in the workspace: a form with its own Save, and beside it what customers get
// to read, which follows every key and marks what the field under the cursor changes. The way to delete
// all of it stands last, with what goes by name and number.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
// In a project: import { live, type Settings, type UpdateSettings } from '@/api/api'
import { live, type Settings, type UpdateSettings } from '@/fake/api'
import Combobox from '../../ui/Combobox/Combobox.vue'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import Select from '../../ui/Select/Select.vue'
import DetailForm from '../../ui/blocks/DetailForm/DetailForm.vue'
import type { LiveFormState } from '../../ui/blocks/LiveForm/liveForm'
import { useNow } from '../../ui/now'
import DeleteWorkspace from './DeleteWorkspace.vue'
import MailPreview from './MailPreview.vue'
import { languages, timeThere, timezones } from './choices'

defineProps<{ form: LiveFormState<Settings, UpdateSettings> }>()
const emit = defineEmits<{ deleted: [] }>()

const { t, locale } = useI18n()
const now = useNow('minute')
/** The newest one: a preview of something real. */
const orders = useLive(live.orders, { limit: 1 })
const order = computed(() => orders.data.value?.items[0])

const about = ref<string>()
function follow(event: FocusEvent): void {
  const field = event.type === 'focusin' ? (event.target as HTMLElement).closest('.ui-field') : null
  about.value = field?.querySelector('[name]')?.getAttribute('name') ?? undefined
}
</script>

<template>
  <div class="company"><div class="company__parts" data-panes>
    <DetailForm class="company__form" :form="form" :title="t('settings.company.title')" :description="t('settings.company.what')" action="updateSettings" @focusin="follow" @focusout="follow">
      <template #default="{ fields, errors }">
        <Field row :label="t('settings.company.companyName')" :hint="t('settings.company.companyNameHint')" :error="errors.companyName" required>
          <Input v-model="fields.companyName" name="companyName" autocomplete="off" />
        </Field>
        <Field row :label="t('settings.company.supportEmail')" :hint="t('settings.company.supportEmailHint')" :error="errors.supportEmail" required>
          <Input v-model="fields.supportEmail" type="email" name="supportEmail" autocomplete="off" />
        </Field>
        <Field row :label="t('settings.company.timezone')" :hint="t('settings.company.timezoneHint', { time: timeThere(fields.timezone, now, locale) })" :error="errors.timezone" required>
          <Combobox v-model="fields.timezone" name="timezone" :options="timezones(t('settings.company.here'))" />
        </Field>
        <Field row :label="t('settings.company.language')" :hint="t('settings.company.languageHint')" :error="errors.language">
          <Select v-model="fields.language" name="language" :options="languages" />
        </Field>
      </template>
    </DetailForm>
    <MailPreview v-if="order && form.item.value" class="company__mail" :fields="form.fields" :order="order" :about="about" />
    <DeleteWorkspace v-if="form.item.value" class="company__delete" :name="form.item.value.companyName" @deleted="emit('deleted')" />
  </div></div>
</template>

<style scoped>
.company { container-type: inline-size; min-width: 0; }
.company__parts { display: grid; grid-template-columns: minmax(0, var(--ui-content-max)); gap: var(--ui-space-6); align-items: start; }
/* What the form changes is seen beside it. */
@container (min-width: 54rem) {
  .company__parts { grid-template-columns: minmax(0, 1fr) minmax(17rem, 21rem); column-gap: var(--ui-space-8); }
  .company__mail { grid-row: 1 / span 2; grid-column: 2; position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-page-p)); }
  .company__delete { grid-column: 1; }
}
</style>

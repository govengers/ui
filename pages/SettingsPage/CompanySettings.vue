<script setup lang="ts">
// What counts for everybody in the workspace: a form with its own Save, and beside it what customers get
// to read, which follows every key and marks what the field under the cursor changes. The way to delete
// all of it stands last, with what goes by name and number.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
// In a project: import { live, type Settings, type UpdateSettings } from '@/api/api'
import { live, type Settings, type UpdateSettings } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Disclosure from '../../ui/Disclosure/Disclosure.vue'
import Combobox from '../../ui/Combobox/Combobox.vue'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import Select from '../../ui/Select/Select.vue'
import DetailForm from '../../ui/blocks/DetailForm/DetailForm.vue'
import type { LiveFormState } from '../../ui/blocks/LiveForm/liveForm'
import { useNow } from '../../ui/now'
import DeleteWorkspace from './DeleteWorkspace.vue'
import MailPreview, { type MailOrder } from './MailPreview.vue'
import { languages, timeThere, timezones, zoneName } from './choices'

defineProps<{ form: LiveFormState<Settings, UpdateSettings> }>()
const emit = defineEmits<{ deleted: [] }>()

const { t, locale } = useI18n()
const now = useNow('minute')
/** The newest one that was confirmed: a preview of something real, and nobody gets this mail for a draft. On the first day there is none yet. */
const orders = useLive(live.orders, { filter: { where: { field: 'status', op: 'in', value: ['open', 'paid', 'shipped'] } }, limit: 1 })
const newest = computed(() => orders.data.value?.items[0])
const order = computed(() => newest.value ?? (orders.data.value ? example.value : undefined))
const caption = computed(() => t(newest.value ? 'settings.mail.caption' : 'settings.mail.captionExample'))
/** REPLACE: an order as your customers place it. */
const example = computed((): MailOrder => ({ number: 'SO-10001', customerName: t('settings.mail.example'), total: 128.4, vat: 8.99, currency: 'EUR', createdAt: now.value.toISOString() }))

/** The field somebody was in last: the mark stays while they go down to look at the mail. */
const about = ref<string>()
function follow(event: FocusEvent): void {
  const field = (event.target as HTMLElement).closest('.ui-field')
  if (field) about.value = field.querySelector('[name]')?.getAttribute('name') ?? undefined
}
</script>

<template>
  <div class="company"><div class="company__parts" data-panes>
    <DetailForm class="company__form" :form="form" :title="t('settings.company.title')" action="updateSettings" row :show="{ timezone: zoneName }" @focusin="follow">
      <template #default="{ fields, errors }">
        <Field row :label="t('settings.company.companyName')" :hint="t('settings.company.companyNameHint')" :error="errors.companyName" required>
          <Input v-model="fields.companyName" name="companyName" autocomplete="off" />
        </Field>
        <Field row :label="t('settings.company.supportEmail')" :hint="t('settings.company.supportEmailHint')" :error="errors.supportEmail" required>
          <Input v-model="fields.supportEmail" type="email" name="supportEmail" autocomplete="off" />
        </Field>
        <Field row :label="t('settings.company.timezone')" :hint="fields.timezone ? t('settings.company.timezoneHint', { time: timeThere(fields.timezone, now, locale) }) : undefined" :error="errors.timezone" required>
          <Combobox v-model="fields.timezone" name="timezone" :options="timezones(t('settings.company.here'))" />
        </Field>
        <Field row :label="t('settings.company.language')" :hint="t('settings.company.languageHint')" :error="errors.language">
          <Select v-model="fields.language" name="language" :options="languages" />
        </Field>
        <!-- Where it has no room beside the form it stands before Save: what one changes is read before it counts. -->
        <Disclosure v-if="order" v-slot="{ shown }" class="company__look" quiet :label="caption"><MailPreview v-if="shown" :fields="fields" :order="order" :about="about" /></Disclosure>
      </template>
    </DetailForm>
    <MailPreview v-if="order && form.item.value" class="company__mail" :fields="form.fields" :order="order" :caption="caption" :about="about" />
    <p v-else-if="orders.error.value" class="company__failed" role="status">{{ t('settings.mail.failed') }} <Button size="sm" @click="orders.retry">{{ t('ui.retry') }}</Button></p>
    <DeleteWorkspace v-if="form.item.value" class="company__delete" :name="form.item.value.companyName" @deleted="emit('deleted')" />
  </div></div>
</template>

<style scoped>
/* By its name: the form in it is a container of its own. */
.company { container: company / inline-size; min-width: 0; }
.company__failed { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.company__parts { display: grid; grid-template-columns: minmax(0, var(--ui-content-max)); gap: var(--ui-space-6); align-items: start; }
.company__mail { display: none; }
/* What the form changes is seen beside it. */
@container company (min-width: 54rem) {
  .company__look { display: none; }
  .company__parts { grid-template-columns: minmax(0, 1fr) minmax(17rem, 21rem); column-gap: var(--ui-space-8); }
  .company__mail, .company__failed { display: flex; grid-row: 1 / span 2; grid-column: 2; position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-page-p)); }
  .company__delete { grid-column: 1; }
}
</style>

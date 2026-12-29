<script setup lang="ts">
// CustomerDetails: who they are and where, to read and to copy. Edit turns the same place into the form.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
// In a project: import type { Customer, User } from '@/api/api'
import type { Customer, User } from '@/fake/api'
import Avatar from '../../ui/Avatar/Avatar.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import DescriptionList, { type Description } from '../../ui/DescriptionList/DescriptionList.vue'
import Icon from '../../ui/Icon/Icon.vue'
import { formatCountry, phoneHref } from '../../ui/format'
import CustomerForm from './CustomerForm.vue'

const props = defineProps<{ id: string; customer: Customer | undefined; users: readonly User[]; pictures?: boolean | undefined }>()
/** The form in place of the facts. */
const editing = defineModel<boolean>('editing', { default: false })
/** The form stands there, or no longer. */
const emit = defineEmits<{ form: [stands: boolean] }>()
const { t, locale } = useI18n({ useScope: 'global' })

const facts = computed((): Description[] => {
  const { contact, phone, email, street, postalCode, city, country, owner, tags, note } = props.customer ?? {}
  const address = [street, [postalCode, city].filter(Boolean).join(' '), country && formatCountry(country, locale.value)].filter(Boolean).join('\n')
  return [
    { key: 'contact', label: t('customers.detail.details.contact'), value: contact },
    { key: 'phone', label: t('customers.detail.details.phone'), value: phone, empty: t('customers.detail.details.noPhone'), href: phone && phoneHref(phone), copy: Boolean(phone) },
    { key: 'email', label: t('customers.detail.details.email'), value: email, href: `mailto:${email}`, copy: true },
    { key: 'address', label: t('customers.detail.details.address'), value: props.customer && address, copy: `${props.customer?.name}\n${address}` },
    { key: 'owner', label: t('customers.detail.details.owner'), value: owner && (props.users.find(({ id }) => id === owner)?.name ?? owner) },
    { key: 'tags', label: t('customers.detail.details.tags'), value: tags?.join(', ') },
    ...(note ? [{ key: 'note', label: t('customers.detail.details.note'), value: note }] : []),
  ]
})

/** The facts stay until the form has read what it changes: an empty card between the two would move all that stands under it twice. */
const form = useTemplateRef<InstanceType<typeof CustomerForm>>('form')
const there = computed(() => editing.value && form.value?.ready === true)
watch(there, (stands) => emit('form', stands), { flush: 'sync' })
// Whoever ends the form goes on where they began it, and sees what they changed: the form is twice as high as the facts, and
// from its last field they are out of sight.
const button = useTemplateRef<InstanceType<typeof Button>>('button')
const saved = ref(false)
async function done(changed: boolean): Promise<void> {
  editing.value = false
  saved.value = changed
  await nextTick()
  const place = button.value?.$el as HTMLElement | undefined
  place?.focus({ preventScroll: true })
  place?.closest('.ui-card')?.scrollIntoView({ block: 'nearest' })
}
// The next customer is read first, then changed.
watch(() => props.customer?.id, (_, before) => { if (before !== undefined) editing.value = false })
</script>

<template>
  <Card :title="t('customers.detail.details.title')" as="section">
    <template v-if="customer && !there" #actions><Button ref="button" size="sm" variant="ghost" :loading="editing" @click="editing = true"><template #icon><Icon name="pencil" /></template>{{ t('customers.detail.details.edit') }}</Button></template>
    <p class="ui-visually-hidden" role="status">{{ saved && !editing ? t('customers.detail.details.saved') : '' }}</p>
    <CustomerForm v-if="editing" :id="customer?.id ?? id" ref="form" :users="users" :pictures="pictures" @done="done" />
    <!-- Out of sight, not gone: what is saved shows as changed, whether the record or the answer to the call comes first. -->
    <DescriptionList v-show="!there" :items="facts" :columns="1" :loading="!customer">
      <template #value-contact><span class="contact"><Avatar :name="customer!.contact" :src="customer!.contactPicture ?? undefined" size="sm" aria-hidden="true" />{{ customer!.contact }}</span></template>
      <template #value-tags><span class="tags"><RouterLink v-for="tag in customer!.tags" :key="tag" :to="{ name: 'customers.list', query: { tags: tag } }">{{ tag }}</RouterLink></span></template>
    </DescriptionList>
  </Card>
</template>

<style scoped>
.contact { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.tags { display: inline-flex; flex-wrap: wrap; gap: 0 var(--ui-space-3); }
/* A finger gets a whole target; the row stays as high as it is. */
@media (pointer: coarse) { .tags > a { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }
</style>

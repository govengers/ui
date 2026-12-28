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
import { formatCountry } from '../../ui/format'
import CustomerForm from './CustomerForm.vue'

/** `noted`: the note stands elsewhere on the page already. */
const props = defineProps<{ customer: Customer | undefined; users: readonly User[]; noted: boolean }>()
/** The form in place of the facts. */
const editing = defineModel<boolean>('editing', { default: false })
const { t, locale } = useI18n({ useScope: 'global' })

const facts = computed((): Description[] => {
  const { contact, email, street, postalCode, city, country, owner, tags, note } = props.customer ?? {}
  const address = [street, [postalCode, city].filter(Boolean).join(' '), country && formatCountry(country, locale.value)].filter(Boolean).join('\n')
  return [
    { key: 'contact', label: t('customers.detail.details.contact'), value: contact },
    { key: 'email', label: t('customers.detail.details.email'), value: email, copy: true },
    { key: 'address', label: t('customers.detail.details.address'), value: props.customer && address, copy: `${props.customer?.name}\n${address}` },
    { key: 'owner', label: t('customers.detail.details.owner'), value: owner && (props.users.find(({ id }) => id === owner)?.name ?? owner) },
    { key: 'tags', label: t('customers.detail.details.tags'), value: tags?.join(', ') },
    ...(note && !props.noted ? [{ key: 'note', label: t('customers.detail.details.note'), value: note }] : []),
  ]
})

// Whoever ends the form goes on where they began it.
const button = useTemplateRef<InstanceType<typeof Button>>('button')
const saved = ref(false)
async function done(changed: boolean): Promise<void> {
  editing.value = false
  saved.value = changed
  await nextTick()
  ;(button.value?.$el as HTMLElement | undefined)?.focus({ preventScroll: true })
}
// The next customer is read first, then changed.
watch(() => props.customer?.id, (_, before) => { if (before !== undefined) editing.value = false })
</script>

<template>
  <Card :title="t('customers.detail.details.title')" as="section">
    <template v-if="customer && !editing" #actions><Button ref="button" size="sm" variant="ghost" @click="editing = true"><template #icon><Icon name="pencil" /></template>{{ t('customers.detail.details.edit') }}</Button></template>
    <p class="ui-visually-hidden" role="status">{{ saved && !editing ? t('customers.detail.details.saved') : '' }}</p>
    <CustomerForm v-if="customer && editing" :id="customer.id" :users="users" @done="done" />
    <DescriptionList v-else :items="facts" :columns="1" :loading="!customer">
      <template #value-contact><span class="contact"><Avatar :name="customer!.contact" :src="customer!.contactPicture ?? undefined" size="sm" aria-hidden="true" />{{ customer!.contact }}</span></template>
      <!-- Too long for its line, an address breaks before the @ or a dot. -->
      <template #value-email><a :href="`mailto:${customer!.email}`"><template v-for="(part, index) in customer!.email.split(/(?=[@.])/)" :key="index"><wbr>{{ part }}</template></a></template>
      <template #value-tags><span class="tags"><RouterLink v-for="tag in customer!.tags" :key="tag" :to="{ name: 'customers.list', query: { tags: tag } }">{{ tag }}</RouterLink></span></template>
    </DescriptionList>
  </Card>
</template>

<style scoped>
.contact { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.tags { display: inline-flex; flex-wrap: wrap; gap: 0 var(--ui-space-3); }
.tags > a { color: inherit; }
/* Room for a finger, without room between the lines. */
@media (pointer: coarse) { .tags > a, a[href^="mailto:"] { display: inline-block; min-width: var(--ui-touch-min); padding-block: calc((var(--ui-touch-min) - 1lh) / 2); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }
</style>

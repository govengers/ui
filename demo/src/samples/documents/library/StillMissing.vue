<script setup lang="ts">
// What a folder that gets the same papers every month does not have yet: the question of whoever closes a
// year. One that has come already is one press away.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { Missing } from '../rules/complete'

const props = defineProps<{ missing: readonly Missing[] }>()
const { t, locale } = useI18n()
/** As many as a sentence holds; of more it says how many. */
const most = 2
const titles = computed(() => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(props.missing.map(({ title }) => title)))
const words = computed(() => (props.missing.length > most ? t('documents.library.missing.many', { n: props.missing.length, title: props.missing[0]!.title }) : t('documents.library.missing.these', { titles: titles.value }, props.missing.length)))
const waiting = computed(() => props.missing.find((each) => each.waiting !== null)?.waiting)
</script>

<template><span>{{ words }}<template v-if="waiting">{{ ' ' }}<RouterLink :to="{ name: 'desk', query: { doc: waiting } }">{{ t('documents.library.missing.onDesk') }}</RouterLink>.</template></span></template>

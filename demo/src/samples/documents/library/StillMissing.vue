<script setup lang="ts">
// What a folder that gets the same papers every month does not have: the question of whoever closes a
// year. One that has come already, or lies in another folder, is one press away.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { pathText } from '../model/folders'
import type { Missing } from '../rules/complete'
import type { FolderRow } from '../world'
import { folderPlace } from './address'

const props = defineProps<{ missing: readonly Missing[]; folders: readonly FolderRow[] }>()
const { t, locale } = useI18n()
/** As many as a sentence holds; of more it says how many. */
const most = 2
const none = computed(() => props.missing.filter(({ lies }) => lies === undefined))
/** One at a time: the next is said when this one is back. */
const strayed = computed(() => props.missing.find(({ lies }) => lies !== undefined))
const titles = computed(() => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(none.value.map(({ title }) => title)))
const words = computed(() => (none.value.length > most ? t('documents.library.missing.many', { n: none.value.length, title: none.value[0]!.title }) : t('documents.library.missing.these', { titles: titles.value }, none.value.length)))
/** The oldest that has come. Where more than one is missing it is called by its name, for the sentence before was about another. */
const waiting = computed(() => none.value.find((each) => each.waiting !== null))
</script>

<template>
  <span>
    <template v-if="none.length > 0">{{ words }}{{ ' ' }}</template>
    <template v-if="waiting"><RouterLink :to="{ name: 'desk', query: { doc: waiting.waiting } }">{{ none.length === 1 ? t('documents.library.missing.onDesk') : t('documents.library.missing.namedOnDesk', { title: waiting.title }) }}</RouterLink>.{{ ' ' }}</template>
    <template v-if="strayed">{{ t('documents.library.missing.elsewhere', { title: strayed.title }) }} <RouterLink :to="folderPlace(strayed.lies!.folder, {}, strayed.lies!.document)">{{ pathText(folders, strayed.lies!.folder) }}</RouterLink>.</template>
  </span>
</template>

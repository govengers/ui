<script setup lang="ts">
// Which version counts while a newer one waits to be agreed: the first thing to know of a contract or an
// instruction, and the way to its page.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useWords } from '../words'
import type { ShownDocument } from '../world'
import { documentAt, type DocumentPlace } from './address'

const props = defineProps<{ document: ShownDocument; /** The older version that counts. */ version: number; /** The one the sentence leads to: that one, where the other is read. */ leads?: number | undefined; /** Where to begin in it. */ place?: Pick<DocumentPlace, 'find' | 'block'> | undefined }>()
const { t } = useI18n()
const words = useWords()

const leads = computed(() => props.leads ?? props.version)
const name = computed(() => t('documents.words.version', { n: leads.value }))
/** The sentence around the name, which leads there. */
const parts = computed((): [string, string, string] => {
  const { endsOn, version: now } = props.document
  const sentence = t(`documents.document.inForce.${endsOn === null ? 'pending' : 'until'}`, { n: props.version, now, day: endsOn && words.value.day(endsOn) })
  // In the middle of a sentence it is "version 4".
  const at = sentence.toLowerCase().indexOf(name.value.toLowerCase())
  const end = at + name.value.length
  return [sentence.slice(0, at), sentence.slice(at, end), sentence.slice(end)]
})
</script>

<template><span>{{ parts[0] }}<RouterLink :to="documentAt(document.id, { tab: 'versions', version: leads === document.version ? undefined : leads, ...place })">{{ parts[1] }}</RouterLink>{{ parts[2] }}</span></template>

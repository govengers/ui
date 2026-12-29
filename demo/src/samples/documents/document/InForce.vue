<script setup lang="ts">
// Which version counts while a newer one waits to be agreed: the first thing to know of a contract or an
// instruction, and the way to its page.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useWords } from '../words'
import type { ShownDocument } from '../world'
import { documentAt, type DocumentPlace } from './address'

const props = defineProps<{ document: ShownDocument; /** The older version that counts. */ version: number; /** Where to begin in it. */ place?: Pick<DocumentPlace, 'find' | 'block'> | undefined }>()
const { t } = useI18n()
const words = useWords()

const name = computed(() => t('documents.words.version', { n: props.version }))
/** The sentence around the name, which leads there. */
const parts = computed((): [string, string] => {
  const { endsOn, version: now } = props.document
  const sentence = t(`documents.document.inForce.${endsOn === null ? 'pending' : 'until'}`, { n: props.version, now, day: endsOn && words.value.day(endsOn) })
  const at = sentence.indexOf(name.value)
  return [sentence.slice(0, at), sentence.slice(at + name.value.length)]
})
</script>

<template><span>{{ parts[0] }}<RouterLink :to="documentAt(document.id, { tab: 'versions', version, ...place })">{{ name }}</RouterLink>{{ parts[1] }}</span></template>

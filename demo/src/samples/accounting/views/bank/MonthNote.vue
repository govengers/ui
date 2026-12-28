<script setup lang="ts">
// Why these lines matter today: the month whose return is due, when, and what it still misses. The
// same place says that it is complete, and later that it is filed.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import { useWords } from '../../parts/words'
import { addMonths, monthOf } from '../../rules/money'
import { vatDueOf } from '../../rules/vat'
import { linkTo } from '../../routes'
import { books, today } from '../../state/books'
import { missingIn } from '../../state/derived'

const { t, locale } = useI18n()
const { month: nameOf, due } = useWords()

/** The month before this one: the return for it is the next that is due. */
const month = computed(() => addMonths(monthOf(today()), -1))
const period = computed(() => books.periods[month.value])
const missing = computed(() => {
  const { lines, bills } = missingIn(month.value)
  const parts = [...(lines > 0 ? [t('accounting.bank.note.lines', { n: lines }, lines)] : []), ...(bills > 0 ? [t('accounting.bank.note.bills', { n: bills }, bills)] : [])]
  return parts.length === 0 ? undefined : t('accounting.bank.note.missing', { what: new Intl.ListFormat(locale.value).format(parts) }, lines + bills)
})
</script>

<template>
  <div v-if="period" class="note">
    <p v-if="period.state === 'filed'" class="what"><Icon name="lock" size="sm" />{{ t('accounting.filed', { month: nameOf(month) }) }}</p>
    <template v-else>
      <p class="what">{{ t('accounting.bank.note.due', { month: nameOf(month), day: due(vatDueOf(month)) }) }}</p>
      <p class="missing">
        <template v-if="missing">{{ missing }}</template>
        <component :is="linkTo('vat') ? RouterLink : 'span'" v-else :to="linkTo('vat', { month })">{{ t('accounting.bank.note.complete') }}</component>
      </p>
    </template>
  </div>
</template>

<style scoped>
.note { display: grid; gap: var(--ui-space-1); }
.note p { margin: 0; }
.what { display: flex; align-items: center; gap: var(--ui-space-2); font-weight: var(--ui-weight-medium); }
.missing { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>

// amount: numbers the way people write them, read without a mistake. "1.234,5", "1234.5", "1 234,50 €",
// "(120.00)" and "2380-2%" all mean something to the person who types them. What comes out is a whole
// number of the smallest unit (cents, grams), so nothing is lost to binary fractions on the way.
// Idea of the reading rules: adobe/react-spectrum, packages/@internationalized/number/src/NumberParser.ts
// (Apache-2.0, https://github.com/adobe/react-spectrum); written anew, no code taken.
import { computed, nextTick, ref, watch, type ComputedRef } from 'vue'

/** How many decimals a currency has: 2 for EUR, 0 for JPY, 3 for KWD. */
export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
}

/** 123450 with 2 digits as "1,234.50"; `plain` without the marks between thousands, as one types it; `least` decimals where zeros at the end say nothing. */
export function formatAmount(units: number, locale: string, digits = 2, plain = false, least = digits): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: least, maximumFractionDigits: digits, useGrouping: !plain }).format(units / 10 ** digits)
}

/** An exact fraction; `percent` as long as it is a bare "2%". */
interface Ratio { top: bigint; bottom: bigint; percent?: boolean }

/** One written number. `decimal` is the mark of the reader's language, the other one is read by where it stands. */
function readNumber(raw: string, decimal: string): Ratio | undefined {
  const other = decimal === ',' ? '.' : ','
  const count = (mark: string): number => raw.split(mark).length - 1
  let mark = decimal
  if (count('.') > 0 && count(',') > 0) mark = raw.lastIndexOf('.') > raw.lastIndexOf(',') ? '.' : ','
  else if (count(decimal) > 1) mark = '' // 1,234,567 in German: only thousands can come twice.
  else if (count(other) === 1) {
    // 1234.5 in German: no thousands, so the mark of the number block. 1.234 stays a thousand.
    const [before = '', after = ''] = raw.split(other)
    if (after.length !== 3 || /^0*$/.test(before) || before.length > 3) mark = other
  }
  const [whole = '', fraction = '', ...rest] = mark === '' ? [raw] : raw.split(mark)
  if (rest.length > 0 || !/^\d*$/.test(fraction) || !/\d/.test(raw)) return undefined
  // Thousands in threes with the same mark all through, or as in India: 12,34,567. 28.12.2026 is no amount.
  if (/\D/.test(whole) && !/^\d{1,3}([.,'’ ])(\d{3}\1)*\d{3}$|^\d{1,2}(,\d{2})+,\d{3}$/.test(whole)) return undefined
  return { top: BigInt(whole.replace(/\D/g, '') + fraction || '0'), bottom: 10n ** BigInt(fraction.length) }
}

/** Plus, minus, times, divided by, brackets, and a percentage of what stands before it. */
function readSum(text: string, decimal: string): Ratio | undefined {
  let at = 0
  const take = (sign: string): boolean => text[at] === sign && ++at > 0
  function factor(): Ratio | undefined {
    if (take('-')) {
      const value = factor()
      return value && { ...value, top: -value.top }
    }
    if (take('+')) return factor()
    if (take('(')) {
      const value = sum()
      return take(')') && value ? { top: value.top, bottom: value.bottom } : undefined
    }
    const raw = /^[\d.,'’ ]+/.exec(text.slice(at))?.[0] ?? ''
    at += raw.length
    const value = readNumber(raw, decimal)
    return value && take('%') ? { top: value.top, bottom: value.bottom * 100n, percent: true } : value
  }
  function term(): Ratio | undefined {
    let value = factor()
    let divided = false
    while (value && (text[at] === '*' || text[at] === '/')) {
      const by = text[at++]
      const next = factor()
      // 12/28/2026 is a date, not a sum.
      if (!next || (by === '/' && (divided || next.top === 0n))) return undefined
      divided = by === '/'
      value = by === '*' ? { top: value.top * next.top, bottom: value.bottom * next.bottom } : { top: value.top * next.bottom, bottom: value.bottom * next.top }
    }
    return value
  }
  function sum(): Ratio | undefined {
    let value = term()
    while (value && (text[at] === '+' || text[at] === '-')) {
      const sign = text[at++] === '+' ? 1n : -1n
      const next = term()
      if (!next) return undefined
      const { top, bottom } = next.percent ? { top: value.top * next.top, bottom: value.bottom * next.bottom } : next
      value = { top: value.top * bottom + sign * top * value.bottom, bottom: value.bottom * bottom }
    }
    return value
  }
  const value = sum()
  return at === text.length && !value?.percent ? value : undefined
}

function tidy(text: string): string {
  return text
    .replace(/\p{Cf}/gu, '')
    .replace(/[\u2212\u2013]/g, '-').replace(/[×x]/g, '*').replace(/÷/g, '/')
    .replace(/\p{Sc}|^\s*[A-Z]{3}(?=[\s\d(-])|[A-Z]{3}\s*$/gu, '')
    .trim()
    // A space between two digits may part thousands, any other means nothing.
    .replace(/(\d)\s(?=\d)/g, '$1_').replace(/\s/g, '').replace(/_/g, ' ')
}

/**
 * What a text says, as a whole number of 10^-digits, rounded half up: "1.234,5" in German with 2 digits is
 * 123450. null: nothing stands there; undefined: it is no number, and nobody should guess one.
 */
export function parseAmount(text: string, locale: string, digits = 2): number | null | undefined {
  let raw = tidy(text)
  if (raw === '') return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined // A date from another cell, not a sum.
  const decimal = new Intl.NumberFormat(locale).formatToParts(0.5).find((part) => part.type === 'decimal')?.value ?? '.'
  // The two ways of bookkeeping to write a negative number: (120.00) and 120.00-.
  const negative = /^\(([\d.,'’ ]+)\)$|^([\d.,'’ ]+)-$/.exec(raw)
  if (negative) raw = `-${negative[1] ?? negative[2]}`
  const value = readSum(raw, decimal)
  if (!value) return undefined
  const below = value.top < 0n !== value.bottom < 0n
  const [top, bottom] = [value.top, value.bottom].map((part) => (part < 0n ? -part : part)) as [bigint, bigint]
  const units = Number((top * 10n ** BigInt(digits) * 2n + bottom) / (2n * bottom))
  if (!Number.isSafeInteger(units)) return undefined
  return below && units !== 0 ? -units : units
}

/** Whether a text is worked out, not only read: "45+44,25". */
export function isSum(text: string): boolean {
  return /[\d%)][+*/-]+[\d(.,]/.test(tidy(text))
}

export interface TypedAmount {
  /** What stands in the field. */
  text: ComputedRef<string>
  /** What the text means now: null for nothing, undefined for no number. */
  read: ComputedRef<number | null | undefined>
  /** The result, while the text is a sum. */
  result: ComputedRef<number | undefined>
  /** The text has more decimals than there is room for: "2.5" pieces. */
  finer: ComputedRef<boolean>
  type(text: string): void
  /** Takes the text as it stands and writes it the way the page writes numbers: on leaving, and with Enter before the form is sent. */
  commit(): void
  /** A value by a button or a key. */
  put(units: number): void
  /** For the native element. */
  on: { focus: () => void; blur: () => void; click: (event: MouseEvent) => void }
}

/**
 * The text of a field that holds a number: as typed while somebody types, written out else. The value
 * follows every keystroke that makes sense; what makes none stays where it is, and the value is null.
 */
export function useTypedAmount(options: {
  units: () => number | null
  digits: () => number
  /** Decimals that always stand there; default all of them. */
  least?: (() => number) | undefined
  locale: () => string
  take: (units: number | null) => void
  /** What becomes of a typed value on leaving: whole packs. */
  settle?: ((units: number) => number) | undefined
  element: () => HTMLInputElement | null | undefined
}): TypedAmount {
  const { digits, locale } = options
  /** The value of the page, and before it has drawn our last one, that: who asks right after leaving gets the new one. */
  const units = ref(options.units())
  function take(next: number | null): void {
    units.value = next
    options.take(next)
    // The page may keep its value.
    void nextTick(() => (units.value = options.units()))
  }
  const typed = ref<string | null>(null)
  const inside = ref(false)
  const text = computed(() => typed.value ?? (units.value === null ? '' : formatAmount(units.value, locale(), digits(), inside.value, options.least?.())))
  const read = computed(() => (typed.value === null ? units.value : parseAmount(typed.value, locale(), digits())))
  // From outside: another record, "take the rest". What was typed is over, unless this is our own answer to it.
  watch(options.units, (now) => {
    units.value = now
    if (typed.value !== null && now !== read.value && !(now === null && read.value === undefined)) typed.value = null
  }, { flush: 'sync' })

  function commit(): void {
    if (typed.value === null) return
    const value = read.value
    if (value === undefined) return void (units.value !== null && take(null))
    const settled = value === null ? null : options.settle?.(value) ?? value
    typed.value = null
    if (settled !== units.value) take(settled)
  }
  let fresh = false
  return {
    text, read, commit,
    result: computed(() => (typed.value !== null && typeof read.value === 'number' && isSum(typed.value) ? read.value : undefined)),
    finer: computed(() => typed.value !== null && typeof read.value === 'number' && parseAmount(typed.value, locale(), digits() + 3) !== read.value * 1000),
    type(next) {
      typed.value = next
      if (read.value !== undefined && read.value !== units.value) take(read.value)
    },
    put(next) {
      typed.value = null
      if (next !== units.value) take(next)
    },
    on: {
      // An amount is replaced far more often than corrected: all of it is selected, a second press sets the cursor.
      focus: () => {
        inside.value = true
        fresh = true
        void nextTick(() => options.element()?.select())
      },
      blur: () => {
        commit()
        inside.value = false
      },
      click: (event) => {
        const { selectionStart, selectionEnd } = event.target as HTMLInputElement
        if (fresh && selectionStart === selectionEnd) options.element()?.select()
        fresh = false
      },
    },
  }
}

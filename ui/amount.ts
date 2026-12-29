// amount: numbers the way people write them, read without a mistake. "1.234,5", "1234.5", "1 234,50 €",
// "(120.00)" and "2380-2%" all mean something to the person who types them. What comes out is a whole
// number of the smallest unit (cents, grams), so nothing is lost to binary fractions on the way.
// Idea of the reading rules: adobe/react-spectrum, packages/@internationalized/number/src/NumberParser.ts
// (Apache-2.0, https://github.com/adobe/react-spectrum); written anew, no code taken.
// In a field every language has the figures 0 to 9: the ones that every keyboard can type.
import { computed, nextTick, onBeforeUnmount, onMounted, readonly, ref, watch, type ComputedRef, type Ref } from 'vue'
import { afterPress } from './Field/validity'

/** How many decimals a currency has: 2 for EUR, 0 for JPY, 3 for KWD. */
export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
}

/** 123450 with 2 digits as "1,234.50"; `plain` without the marks between thousands, as one types it; `least` decimals where zeros at the end say nothing. */
export function formatAmount(units: number, locale: string, digits = 2, plain = false, least = digits): string {
  // Given as a text it is exact: divided, 90,071,992,547,409.91 is a cent less. Every browser of the collection reads
  // one; the types of a project whose `lib` ends at ES2022 do not know it yet.
  const value = Number.isSafeInteger(units) ? `${units}e-${digits}` as unknown as number : units / 10 ** digits
  return new Intl.NumberFormat(locale, { minimumFractionDigits: least, maximumFractionDigits: digits, useGrouping: !plain, numberingSystem: 'latn' }).format(value)
}

/** Stands where a text says itself which mark is the decimal one, whatever the language of the page. */
const point = '\ue000'

/** An exact fraction; `percent` as long as it is a bare "2%". */
interface Ratio { top: bigint; bottom: bigint; percent?: boolean }

/** One written number. `decimal` is the mark of the reader's language, the other one is read by where it stands. */
function readNumber(raw: string, decimal: string): Ratio | undefined {
  const other = decimal === ',' ? '.' : ','
  const count = (mark: string): number => raw.split(mark).length - 1
  let mark = decimal
  if (raw.includes(point)) mark = point
  else if (count('.') > 0 && count(',') > 0) mark = raw.lastIndexOf('.') > raw.lastIndexOf(',') ? '.' : ','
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
      const from = at
      const value = sum()
      // Brackets around one number do nothing in a sum, and mean less than nothing to a bookkeeper: 100+(47.60) is not guessed.
      return take(')') && value && !/^[\d.,'’ \ue000]+$/.test(text.slice(from, at - 1)) ? value : undefined
    }
    const raw = /^[\d.,'’ \ue000]+/.exec(text.slice(at))?.[0] ?? ''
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
      value = next.percent
        ? { top: value.top * (next.bottom + sign * next.top), bottom: value.bottom * next.bottom }
        : { top: value.top * next.bottom + sign * next.top * value.bottom, bottom: value.bottom * next.bottom }
    }
    return value
  }
  const value = sum()
  return at === text.length && !value?.percent ? value : undefined
}

/** The names of money in a text: a sign, or three capitals that are no part of a word. */
const names = /\p{Sc}|(?<!\p{L})[A-Z]{3}(?!\p{L})/gu

/** Without what a copied cell hides, and with the figures and signs that every keyboard has. */
function plain(text: string): string {
  return text
    .replace(/\p{Cf}/gu, '')
    // What a Japanese and an Arabic keyboard write: full-width signs, other figures, marks of their own.
    .replace(/[\uff01-\uff5e]/g, (sign) => String.fromCharCode(sign.charCodeAt(0) - 0xfee0))
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) & 0xf)).replace(/\u066b/g, point).replace(/\u066c/g, '’')
    .replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[×x]/g, '*').replace(/÷/g, '/')
}

/** A plain text without its money and its spaces. */
function tidy(text: string): string {
  return text
    // 12€50, as prices are written in French: the sign stands where the mark would, and is the only one of its number. Any other between digits stays, and is refused.
    .replace(/[^-+*/()]+/g, (number) => (number.match(names)?.length === 1 ? number.replace(/(?<=\d)\p{Sc}(?=\d{2}(?!\d))/gu, point) : number))
    // Between two figures a sign parts two amounts, however many signs and spaces stand there: it stays, and is refused.
    .replace(/(?<!\d[\s\p{Sc}]*)\p{Sc}|\p{Sc}(?![\s\p{Sc}]*\d)|^\s*[A-Z]{3}(?=[\s\d(-])|[A-Z]{3}\s*$/gu, '')
    .trim()
    // A space between two digits may part thousands, any other means nothing.
    .replace(/(\d)\s(?=\d)/g, '$1_').replace(/\s/g, '').replace(/_/g, ' ')
    // A price without cents: 120,- and 120.--, in a sum as well. The dash stands for the zeros, it is no minus.
    .replace(/([.,\ue000])-{1,2}(?=$|[-+*/)])/g, '$100')
}

/**
 * What a text says, as a whole number of 10^-digits, rounded half up: "1.234,5" in German with 2 digits is
 * 123450. `up`: to the next one, however little is over: 12.001 pieces need 13. null: nothing stands there;
 * undefined: it is no number (a currency alone is none), and nobody should guess one.
 */
export function parseAmount(text: string, locale: string, digits = 2, up = false): number | null | undefined {
  const bare = plain(text)
  if (cells.test(bare)) return undefined
  const raw = tidy(bare)
  if (raw === '') return bare.trim() === '' ? null : undefined
  if (isDate(raw, /\d\s*-\s*\d/.test(bare) && !/\s-|-\s/.test(bare))) return undefined
  const decimal = new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(0.5).find((part) => part.type === 'decimal')?.value ?? '.'
  // The two ways of bookkeeping to write a negative number: (120.00) and 120.00-.
  const negative = /^\(([\d.,'’ \ue000]+)\)$|^([\d.,'’ \ue000]+)-$/.exec(raw)
  const value = readSum(negative ? `-${negative[1] ?? negative[2]}` : raw, decimal)
  if (!value) return undefined
  const below = value.top < 0n !== value.bottom < 0n
  const [top, bottom] = [value.top, value.bottom].map((part) => (part < 0n ? -part : part)) as [bigint, bigint]
  const scaled = top * 10n ** BigInt(digits)
  const units = Number(up ? (below ? scaled : scaled + bottom - 1n) / bottom : (scaled * 2n + bottom) / (2n * bottom))
  if (!Number.isSafeInteger(units)) return undefined
  return below && units !== 0 ? -units : units
}

/**
 * A date from another cell, not a sum: 2026-12-28, 28-12-2026, 12-28-2026, and with its year in two figures 28-12-26. What
 * can be none is worked out, 1000-50-25; and so is what is written like a sum, `20 - 5 - 10` and `2000 - 5 - 10`. With its year
 * at the end it stays a date: nobody takes a year away from a day.
 */
function isDate(raw: string, tight: boolean): boolean {
  const parts = /^(\d{1,4})-(\d{1,2})-(\d{1,4})$/.exec(raw)?.slice(1) ?? []
  if (parts.length === 0) return false
  const isYear = (part: string): boolean => /^(19|20)\d{2}$/.test(part)
  const isDay = (one: string, other: string): boolean => [one, other].every((part) => Number(part) >= 1 && Number(part) <= 31) && Math.min(Number(one), Number(other)) <= 12
  const [first, middle, last] = parts as [string, string, string]
  if (isYear(first)) return tight && last.length <= 2 && isDay(middle, last)
  if (isYear(last)) return first.length <= 2 && isDay(first, middle)
  return tight && parts.every((part) => part.length <= 2) && last.length === 2 && (isDay(first, middle) || isDay(middle, last))
}

/** More than one cell of a table or of a text in columns: "45" and "125.00" side by side are not 45,125.00. */
const cells = /\S\s*[\t\r\n]\s*\S|\d\s{2,}\d/

/** The currencies a text names, by sign or code; for a quantity every one is a stranger, and so is "15 MIN". */
export function currenciesIn(text: string): string[] {
  // Full-width letters and signs, and what a copied cell hides between them, are read like plain ones.
  return text.normalize('NFKC').replace(/\p{Cf}/gu, '').match(names) ?? []
}

/** Whether a text names another currency: "USD 120" or "$120" where euros are counted. Such an amount is not this many euros. */
export function isForeign(text: string, currency: string): boolean {
  const own = new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((part) => part.type === 'currency')!.value
  return currenciesIn(text).some((name) => name !== currency && name !== own.normalize('NFKC'))
}

/** Whether a text is worked out, not only read: "45+44,25". */
export function isSum(text: string): boolean {
  return /[\d%)][+*/-]+[\d(.,]/.test(tidy(plain(text)))
}

export interface TypedAmount {
  /** What stands in the field. */
  text: ComputedRef<string>
  /** What the text means now: null for nothing, undefined for no number. */
  read: ComputedRef<number | null | undefined>
  /** The value for this moment, also before the page has drawn it: a held button is faster than that. */
  value: Readonly<Ref<number | null>>
  /** What the text comes to, while that is not what it says at a glance: a sum, more decimals than there is
      room for, or 1,250 where three decimals would fit as well. */
  result: ComputedRef<number | undefined>
  type(text: string): void
  /** A value by a button or a key. */
  put(units: number): void
  /** Somebody is done: takes the text as it stands and writes it the way the page writes numbers. On leaving, and with Enter before the form is sent. */
  finish(): void
  /** For the native element. */
  on: { focus: () => void; blur: () => void; mousedown: (event: MouseEvent) => void; paste: (event: ClipboardEvent) => void }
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
  /** What stands behind the number: "24 pcs" is typed as well. */
  unit?: (() => string | undefined) | undefined
  /** A text that is no number here, whatever it says: an amount in another currency. */
  refuse?: ((text: string) => boolean) | undefined
  take: (units: number | null) => void
  /** What a typed value comes to: whole packs. It gets it rounded up. undefined: nothing, and it is refused as it was typed. */
  settle?: ((units: number) => number | undefined) | undefined
  /** Whether a part of the last decimal counts as a whole one: of 12.001 pieces in packs of 12 one needs two packs. */
  up?: (() => boolean) | undefined
  /** Somebody is done with a new value, and nothing speaks against it: to be saved. */
  done: (units: number | null) => void
  /** What the field made of the text on its own, for the person: it was rounded to this, or read as this and not as `other`, which it would be in another language. Nothing: that is over. */
  say: (made?: number, other?: number) => void
  element: () => HTMLInputElement | null | undefined
}): TypedAmount {
  const { digits, locale } = options
  /** The value of the page, and before it has drawn our last one, that: who asks right after leaving gets the new one. */
  const units = ref(options.units())
  /** The last one that was given to the page, and the last one that was told as done. */
  let given = units.value
  let told = units.value
  function take(next: number | null): void {
    units.value = given = next
    options.take(next)
    // The page may keep its value.
    void nextTick(() => (units.value = options.units()))
  }
  function parse(text: string, places = digits(), up = false): number | null | undefined {
    const unit = options.unit?.()?.toLowerCase()
    const end = text.trimEnd()
    const own = unit && end.toLowerCase().endsWith(unit)
    const bare = own ? end.slice(0, -unit.length) : text
    // A unit alone is no number. 20-2% in a field for percent: 18, or 19.6? Nobody guesses.
    if (options.refuse?.(bare) || (own && (bare.trim() === '' || (unit === '%' && isSum(bare))))) return undefined
    return parseAmount(bare, locale(), places, up)
  }
  /** Something was typed or put here since the last time it was told as done. */
  let edited = false
  const typed = ref<string | null>(null)
  const inside = ref(false)
  const text = computed(() => typed.value ?? (units.value === null ? '' : formatAmount(units.value, locale(), digits(), inside.value, options.least?.())))
  const read = computed(() => (typed.value === null ? units.value : parse(typed.value, digits(), options.up?.())))
  /** The text to three decimals more, in units: 12.4 pieces are 12.4 here. */
  const exact = computed(() => {
    const finer = typed.value === null ? undefined : parse(typed.value, digits() + 3)
    // An amount too large to be counted that finely was not rounded.
    return typeof finer === 'number' ? finer / 1000 : undefined
  })
  /** What it comes to; undefined where nothing does. */
  const settled = computed(() => (typeof read.value === 'number' && typed.value !== null && options.settle ? options.settle(read.value) : read.value))
  /** What the page gets for it. */
  const meant = computed(() => settled.value ?? read.value)
  /** A thousand on one page and a one with three decimals on another. 1,250 with room for three decimals may
      be either; 1.000 without room for them was hardly meant as 1. */
  const unclear = computed(() => /^\D*[1-9]\d{0,2}[.,]\d{3}\D*$/.test(typed.value ?? '') && (digits() >= 3) === (Math.abs(read.value ?? 0) >= 1000 * 10 ** digits()))
  const changed = computed(() => typeof settled.value === 'number' && exact.value !== undefined && (meant.value !== exact.value || (unclear.value && digits() < 3)))
  // From outside: another record, "take the rest". What was typed is over, unless this is our own answer to it.
  watch(options.units, (now) => {
    units.value = now
    if (now !== given && !(inside.value && edited)) {
      told = given = now
      edited = false
    }
    if (typed.value !== null && now !== meant.value && !(now === null && read.value === undefined)) typed.value = null
  }, { flush: 'sync' })

  let pause: ReturnType<typeof setTimeout> | undefined
  function say(): void {
    clearTimeout(pause)
    if (!changed.value) return
    const made = meant.value!
    const other = unclear.value && digits() < 3 && made === read.value ? Math.sign(made) * Number(typed.value!.replace(/\D/g, '')) * 10 ** digits() : undefined
    // A line under the field: the press that left it, on Save, lands first.
    afterPress(() => options.say(made, other))
  }
  function quiet(): void {
    clearTimeout(pause)
    options.say()
  }
  onBeforeUnmount(() => clearTimeout(pause))

  function commit(): void {
    if (typed.value === null) return
    const value = meant.value
    if (value === undefined) return void (units.value !== null && take(null))
    // What nothing covers stays as it was typed, for the sentence about it.
    if (settled.value !== undefined) typed.value = null
    if (value !== units.value) take(value)
  }
  function finish(): void {
    say()
    commit()
    const control = options.element()
    // Refused, or no number: nobody saves that. What was told before holds until something right stands there.
    if (read.value === undefined || control?.validity.customError || (units.value === null && control?.required)) return
    edited = false
    if (units.value === told) return
    told = units.value
    options.done(told)
  }
  /** The changes of the form were discarded: the value may be the same as before, the text is not. */
  function forget(event: Event): void {
    if (event.target !== options.element()?.form) return
    typed.value = null
    quiet()
    // The browser empties its fields after this, and the number of the page is still there.
    setTimeout(() => {
      const input = options.element()
      if (input) input.value = text.value
    })
  }
  onMounted(() => document.addEventListener('reset', forget))
  onBeforeUnmount(() => document.removeEventListener('reset', forget))
  /** A number is replaced far more often than corrected: all of it is selected, the next digit replaces it. */
  function select(): void {
    void nextTick(() => options.element()?.select())
  }
  return {
    text, read, value: readonly(units), finish,
    result: computed(() => (typed.value !== null && typeof read.value === 'number' && (changed.value || unclear.value || isSum(typed.value)) ? read.value : undefined)),
    type(next) {
      quiet()
      edited = true
      typed.value = next
      // 25 stands there and 36 are counted: said as soon as the typing pauses, every figure would be another one.
      if (options.up?.()) pause = setTimeout(say, 500)
      if (meant.value !== undefined && meant.value !== units.value) take(meant.value)
    },
    put(next) {
      quiet()
      edited = true
      typed.value = null
      if (next !== units.value) take(next)
      if (inside.value) select()
    },
    on: {
      focus: () => {
        inside.value = true
        select()
      },
      blur: () => {
        finish()
        inside.value = false
      },
      // The first press only means the field, the second one sets the cursor. The browser's own way would
      // set it at once, and Safari gives the selection up even after the click.
      mousedown: (event) => {
        const input = event.target as HTMLInputElement
        if (event.button !== 0 || document.activeElement === input) return
        event.preventDefault()
        input.focus()
      },
      // Two cells of a spreadsheet are two amounts. The browser makes a space of the line between them, or
      // nothing, and 45 and 125.00 were 45,125.00: the gap stays, and the field refuses them.
      paste: (event) => {
        const copied = event.clipboardData?.getData('text/plain') ?? ''
        // A page that takes tables has it already.
        if (event.defaultPrevented || !cells.test(plain(copied))) return
        event.preventDefault()
        const input = event.target as HTMLInputElement
        const gap = copied.trim().replace(/[\t\r\n]+/g, '\t')
        if (document.execCommand?.('insertText', false, gap)) return
        input.setRangeText(gap, input.selectionStart ?? 0, input.selectionEnd ?? 0, 'end')
        input.dispatchEvent(new Event('input', { bubbles: true }))
      },
    },
  }
}

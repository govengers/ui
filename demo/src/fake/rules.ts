// What a call accepts in its body, field by field. A rule says what is wrong with a value, and it
// carries the value's type, so the body a handler gets is typed by the very rules that check it:
// `{ title: nonEmpty, days: optional(amount) }` is a string and maybe a number. (An object, not a bare
// function: TypeScript infers nothing from a call that returns a function beside a handler.)

import { Refusal } from './query'

export interface Rule<Value> {
  /** What is wrong with the value, for the field's error text; undefined when it is fine. */
  problem(value: unknown): string | undefined
  /** Carries the type only; never set. */
  readonly type?: Value
}
export interface OptionalRule<Value> extends Rule<Value> {
  readonly optional: true
}
export type Rules = Record<string, Rule<unknown>>

type ValueOf<Given> = Given extends Rule<infer Value> ? Value : never
type OptionalNames<Given> = { [Name in keyof Given]: Given[Name] extends OptionalRule<unknown> ? Name : never }[keyof Given]
/** The body its rules describe. */
export type Body<Given> = { [Name in Exclude<keyof Given, OptionalNames<Given>>]: ValueOf<Given[Name]> } & { [Name in OptionalNames<Given>]?: ValueOf<Given[Name]> }

const rule = <Value>(problem: (value: unknown) => string | undefined): Rule<Value> => ({ problem })

export const nonEmpty = rule<string>((value) => (typeof value === 'string' && value.trim() !== '' ? undefined : 'must not be empty'))
export const text = rule<string>((value) => (typeof value === 'string' ? undefined : 'must be text'))
export const email = rule<string>((value) => (typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? undefined : 'must be an email address'))
/** A number of at least 0: a price, a quantity, days. */
export const amount = rule<number>((value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? undefined : 'must be a number of at least 0'))
export const count = rule<number>((value) => (Number.isInteger(value) && (value as number) >= 1 ? undefined : 'must be a whole number of at least 1'))
export const finite = rule<number>((value) => (typeof value === 'number' && Number.isFinite(value) ? undefined : 'must be a finite number'))
export const flag = rule<boolean>((value) => (typeof value === 'boolean' ? undefined : 'must be true or false'))
export const time = rule<string>((value) => (typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? undefined : 'must be a time'))
export const stringList = rule<string[]>((value) => (Array.isArray(value) && value.every((item) => typeof item === 'string') ? undefined : 'must be a list of strings'))
/** Anything at all; the handler looks itself. */
export const anything = <Value>(): Rule<Value> => rule<Value>(() => undefined)
export const oneOf = <const Value extends string>(values: readonly Value[]): Rule<Value> =>
  rule<Value>((value) => (typeof value === 'string' && (values as readonly string[]).includes(value) ? undefined : `must be one of ${values.join(', ')}`))
export const nullable = <Value>(inner: Rule<Value>): Rule<NoInfer<Value> | null> =>
  rule<Value | null>((value) => (value === null ? undefined : inner.problem(value)?.replace(/$/, ' or null')))
/** One object that follows the rules. */
export const objectOf = <Given extends Rules>(rules: Given): Rule<NoInfer<Body<Given>>> => rule<Body<Given>>((value) => {
  const [first] = Object.entries(problemsOf(value, rules))
  return first && `${first[0]}: ${first[1]}`
})
/** Every item follows the rules, and there is at least one. */
export const listOf = <Given extends Rules>(rules: Given): Rule<NoInfer<Body<Given>>[]> => rule<Body<Given>[]>((value) => {
  if (!Array.isArray(value) || value.length === 0) return 'must be a list with at least one entry'
  for (const [index, item] of value.entries()) {
    const [first] = Object.entries(problemsOf(item, rules))
    if (first !== undefined) return `entry ${index + 1}, ${first[0]}: ${first[1]}`
  }
  return undefined
})
export const optional = <Value>(inner: Rule<Value>): OptionalRule<NoInfer<Value>> => ({ problem: (value) => inner.problem(value), optional: true })
/** The same rules, none of them required: the body of an update. */
export function partial<Given extends Rules>(rules: Given): { [Name in keyof Given]: OptionalRule<ValueOf<Given[Name]>> } {
  return Object.fromEntries(Object.entries(rules).map(([name, inner]) => [name, optional(inner)])) as { [Name in keyof Given]: OptionalRule<ValueOf<Given[Name]>> }
}

function problemsOf(body: unknown, rules: Rules): Record<string, string> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { body: 'must be an object' }
  const problems: Record<string, string> = {}
  for (const [name, inner] of Object.entries(rules)) if (!('optional' in inner) && (body as Record<string, unknown>)[name] === undefined) problems[name] = 'required'
  for (const [name, value] of Object.entries(body)) {
    if (value === undefined || problems[name] !== undefined) continue
    const problem = Object.hasOwn(rules, name) ? rules[name]?.problem(value) : 'unknown field'
    if (problem !== undefined) problems[name] = problem
  }
  return problems
}

/** The body, checked: refused with every field that is missing, unknown (livewire D40) or breaks its rule. */
export function checked<Given extends Rules>(body: unknown, rules: Given): Body<Given> {
  const problems = problemsOf(body, rules)
  if (Object.keys(problems).length > 0) throw new Refusal('invalid_request', problems)
  return body as Body<Given>
}

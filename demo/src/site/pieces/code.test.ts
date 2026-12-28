import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'
import { parse } from 'vue/compiler-sfc'
import { collect } from '../../../../scripts/pieces/data'
import { rewrite, textOf, wholeOf } from './code'

const all = collect(join(import.meta.dir, '..', '..', '..', '..'))
const button = all.piece('ui/Button')
const written = (set: Record<string, unknown>, last?: string): string => rewrite(button.target!, set, button.props, last)

describe('the code beside the stage', () => {
  test('is the example, letter by letter, until something is set, for every piece with controls', () => {
    for (const { path } of all.entries) {
      const { target, examples, props } = all.piece(path)
      if (target) expect({ path, code: textOf(rewrite(target, {}, props)).replace(/\s+/g, '') }).toEqual({ path, code: textOf(examples[0]!.template).replace(/\s+/g, '') })
    }
  }, 30_000)
  test('says what was set as somebody writes it: a word, a flag, a bound number', () => {
    const code = textOf(written({ variant: 'ghost', disabled: true, size: 'lg' }))
    expect(code).toContain('variant="ghost"')
    expect(code).toMatch(/\sdisabled[\s>]/)
    expect(code).toContain('size="lg"')
    expect(textOf(rewrite({ ...button.target!, attributes: [] }, { rows: 5 }, []))).toContain(':rows="5"')
  })
  test('leaves out what is true without it', () => {
    expect(textOf(written({ size: 'md', disabled: false }))).toBe(textOf(written({})))
    expect(textOf(written({ variant: 'secondary' }))).not.toContain('variant="secondary"')
  })
  test('a quotation mark in a text does not end the attribute', () => {
    const code = textOf(written({ label: 'Say "yes" & go' }))
    expect(code).toContain('label="Say &quot;yes&quot; & go"')
    expect(parse(`<template>\n${code}\n</template>`).errors).toEqual([])
  })
  test('the prop changed last is marked, and only that', () => {
    expect(written({ size: 'lg', block: true }, 'block').match(/class="new"/g)).toHaveLength(1)
  })
  test('a whole file compiles with the props that were set', () => {
    const [example] = button.examples
    const { descriptor, errors } = parse(textOf(wholeOf(example!, written({ size: 'lg' }))))
    expect(errors).toEqual([])
    expect(descriptor.template?.content).toContain('size="lg"')
  })
})

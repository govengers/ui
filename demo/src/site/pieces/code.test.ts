import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'
import { parse } from 'vue/compiler-sfc'
import { collect } from '../../../../scripts/pieces/data'
import { chosenIn, inLines, partsOf, pastedOf, rewrite, textOf, wholeOf } from './code'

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
  test('every line stands for itself and knows how far it is set in; the text is the same', () => {
    for (const html of [written({ variant: 'ghost', block: true, label: 'x'.repeat(80) }), wholeOf(button.examples[0]!), all.piece('ui/Table').examples[0]!.template]) {
      const box = document.createElement('pre')
      box.innerHTML = inLines(html)
      expect(box.textContent).toBe(`${textOf(html)}\n`)
      const lines = textOf(html).split('\n')
      expect([...box.children].map(line => (line as HTMLElement).style.getPropertyValue('--in'))).toEqual(lines.map(line => String(line.length - line.trimStart().length)))
    }
  })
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
  test('what goes on the clipboard says what it needs, and is still a component', () => {
    const [table] = all.piece('ui/Table').examples
    const text = textOf(pastedOf('Table', table!))
    expect(text).toMatch(/^<!-- Its imports come with: node copy\.mjs Table EmptyState Input undo\n +Toasts need <Toast \/> once/)
    expect(parse(text).errors).toEqual([])
    expect(textOf(pastedOf('Button', button.examples[0]!))).toStartWith('<script')
  })
  test('an agent is told what was chosen: no words of the example, no state, nothing that is no value of the prop', () => {
    expect(chosenIn({ variant: 'ghost', block: true, size: 'md', loading: true, label: 'Forget all of this' }, button.props)).toBe('variant="ghost" block')
    expect(chosenIn({ variant: 'huge', block: 'yes', nobody: true }, button.props)).toBe('')
  })
  test('a whole file compiles with the props that were set', () => {
    const [example] = button.examples
    const { descriptor, errors } = parse(textOf(wholeOf(example!, written({ size: 'lg' }))))
    expect(errors).toEqual([])
    expect(descriptor.template?.content).toContain('size="lg"')
  })
})

test('a cell of a card is code as a whole, or a sentence with code in it: no mark is left', () => {
  expect(partsOf('string | null')).toEqual([{ text: 'string | null', code: true }])
  expect(partsOf('those of `step`')).toEqual([{ text: 'those of ', code: false }, { text: 'step', code: true }])
  expect(partsOf('`none`, else `ui.notSet`').map(({ text, code }) => [text, code])).toEqual([['none', true], [', else ', false], ['ui.notSet', true]])
})

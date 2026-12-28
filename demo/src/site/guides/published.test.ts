import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { flowing } from './published'

test('a sentence runs on, everything whose line means something keeps it', () => {
  expect(flowing('# Name\n\n> What it is.\n\nA place for files,\nand the list of them.\n\n- one that\n  goes on\n- two\n1. first\n2. second\n\n| a | b |\n|---|---|\n| 1 | 2 |')).toBe('# Name\n\n> What it is.\n\nA place for files, and the list of them.\n\n- one that goes on\n- two\n1. first\n2. second\n\n| a | b |\n|---|---|\n| 1 | 2 |')
  expect(flowing('Text\n\n```vue\n<Button>\n  Save\n</Button>\n```\nAfter\nit')).toBe('Text\n\n```vue\n<Button>\n  Save\n</Button>\n```\nAfter it')
})

test('no word of a card is lost', () => {
  const card = readFileSync(join(import.meta.dir, '../../../../ui/Table/Table.md'), 'utf8')
  expect(flowing(card).split(/\s+/)).toEqual(card.split(/\s+/))
})

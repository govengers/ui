// The names in a message: a colleague and a channel become links, your own name is marked. Done on the
// rendered text, so that nothing somebody wrote can turn into markup.
import { channelNamed } from '../derive/places'
import { mentioned } from '../derive/text'
import { state } from '../state'
import type { Id } from '../types'

const pattern = /(?<![\p{L}\d])(@\p{L}+(?: \p{Lu}\p{L}+)?|#[\p{L}\p{N}\p{M}]+(?:-[\p{L}\p{N}\p{M}]+)*)/gu

/** What a piece of text names: you, somebody else, or a channel you can open. */
export type Name = { kind: 'you' } | { kind: 'person'; id: Id } | { kind: 'channel'; id: Id }
export function nameIn(word: string): Name | undefined {
  if (word.startsWith('#')) {
    const channel = channelNamed(state, word.slice(1))
    return channel && { kind: 'channel', id: channel.id }
  }
  const [id] = mentioned(word, Object.values(state.people))
  return id === undefined ? undefined : id === state.me ? { kind: 'you' } : { kind: 'person', id }
}

/** Replaces the names below `root` by elements of `make`; code and links stay as they are. */
export function markNames(root: HTMLElement, make: (name: Name, word: string) => HTMLElement): void {
  const texts: Text[] = []
  const walker = document.createTreeWalker(root, window.NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) if (!walker.currentNode.parentElement?.closest('a, code, pre, mark')) texts.push(walker.currentNode as Text)
  for (const node of texts) {
    const parts: (string | HTMLElement)[] = []
    let from = 0
    for (const { 0: word, index } of node.data.matchAll(pattern)) {
      const found = nameIn(word)
      if (found === undefined) continue
      // "@Ines Varga" is one name, "@Ines Kofi" is a name and a word.
      const length = word.startsWith('@') && !Object.values(state.people).some(({ name }) => name.toLowerCase() === word.slice(1).toLowerCase()) ? word.split(' ')[0]!.length : word.length
      parts.push(node.data.slice(from, index), make(found, word.slice(0, length)))
      from = index + length
    }
    if (parts.length > 0) node.replaceWith(...parts, node.data.slice(from))
  }
}

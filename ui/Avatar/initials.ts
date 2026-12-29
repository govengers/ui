// What a name becomes in a small disc: one or two letters, and one of six grounds that stays the
// same wherever the name shows up.

const letter = /[\p{L}\p{N}]/u
/** "Dr.", "Prof.", "Dipl.-Ing.", "med.", "Fa.", also without the full stop where nobody is called that. */
const title = /^(\p{L}{2,}\.\S*|h\.c\.|dr|prof|mr|mrs|ms|herr|frau)$/iu
const legalWord = /^(&|\+|und|and|co\.?|gmbh|mbh|kg|kgaa|ohg|gbr|e\.\s?k\.?|e\.v\.?|ltd\.?|llc|inc\.?|plc|corp\.?|b\.?v\.?|n\.?v\.?|s\.a\.?|sarl|s\.?r\.?l\.?|s\.?p\.?a\.?|a\/s|aps)$/iu
/** Two letters that are a family name as well ("Jan van As", "Sven Ek"): a form of company only as companies write them. */
const legalSign = /^(AG|SE|UG|eG|eK|eV|SA|AB|AS|OY|Oy)$/u
const legalForm = { test: (word: string): boolean => legalWord.test(word) || legalSign.test(word) }
/** Before a family name, and no name of its own: "van Beethoven" is a B. */
const particle = /^(van|von|vom|zu|zur|zum|der|den|de|di|da|do|dos|das|del|della|du|la|le|les|ten|ter|af|av|al|el|bin|ibn|y)$/u

/** First and last word that is a name: no title, no "van" at the front, no "GmbH & Co. KG", nothing in brackets. */
export function initialsOf(name: string): string {
  const [address, domain] = name.trim().split('@')
  // An address instead of a name, and "Demir, Aylin" as a directory writes it.
  let words = (domain ? address!.split(/[._-]/) : name.normalize('NFC').replace(/\([^)]*\)/g, ' ').split(/\s+/)).filter(word => letter.test(word) || word === '&')
  const comma = words.findIndex(word => word.endsWith(','))
  if (comma >= 0 && comma < words.length - 1 && !legalForm.test(words[comma + 1]!)) words = [...words.slice(comma + 1), ...words.slice(0, comma + 1)]
  words = words.map(word => word.replace(/,$/, ''))
  while (words.length > 1 && legalForm.test(words.at(-1)!)) words.pop()
  while (words.length > 1 && (title.test(words[0]!) || particle.test(words[0]!))) words.shift()
  const picked = words.length > 1 ? [words[0]!, words.at(-1)!] : words
  // One letter each: "ß" would become two. Arabic ones would join into the beginning of a word: a joint that is none keeps them apart.
  const letters = picked.map(word => [...(letter.exec(word)?.[0] ?? '').toUpperCase()][0] ?? '')
  return letters.join(/\p{Script=Arabic}/u.test(letters[0] ?? '') ? '\u200c' : '')
}

/** 1 to 6, from the name alone (FNV-1a): the same person has the same ground in every list, today and tomorrow. */
export function toneOf(name: string): number {
  let hash = 0x811c9dc5
  for (const char of name.trim().normalize('NFC').toLowerCase()) hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193) >>> 0
  return hash % 6 + 1
}

// All texts of the application, below one key. One file for each view, English and German side by side.
import { approvals } from './approvals'
import { compare } from './compare'
import { desk } from './desk'
import { document } from './document'
import { library } from './library'
import { parts } from './parts'
import { refused } from './refused'
import { retention } from './retention'
import { search } from './search'
import { sharing } from './sharing'
import { shell } from './shell'
import { words } from './words'

const files = { shell, words, parts, refused, desk, library, search, document, compare, approvals, retention, sharing }
const of = (language: 'en' | 'de'): Record<string, unknown> => ({ documents: Object.fromEntries(Object.entries(files).map(([name, texts]) => [name, texts[language]])) })
export const messages = { en: of('en'), de: of('de') }

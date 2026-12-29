// All texts of the application, below one key. One file for each view, English and German side by side.
// And the one word of a piece that this application has its own for.
import { messages as pieces } from '../../../../../ui/messages'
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
/** A paper is released here, "freigegeben", from the Button to the history; a route of the piece says "genehmigt", as for money. */
const ui = { ...pieces.de.ui, approved: words.de.state.approved }
export const messages: Record<'en' | 'de', Record<string, unknown>> = { en: of('en'), de: { ...of('de'), ui } }

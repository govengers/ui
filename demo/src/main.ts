import '../../ui/tokens.css'
import '../../ui/base.css'
import '../../ui/motion.css'
import './look-change.css'
import { offerCommentary } from './commentary'
import { looks } from './looks'
import { place, presets } from './presets'
import { overview, sampleOf, samples } from './samples'
import { moved } from './samples/address'

// Four kinds of documents from one entry: the site with a page per piece, one demo alone (?bare=1), a
// sample application, and the bar around a sample, which shows the application in a frame. Each loads
// only its own code.
const base = import.meta.env.BASE_URL
const entry = sampleOf(place.id)
// A slash too many is a slip of the hand; the router would take what follows two of them for a host.
const tidy = location.pathname.replace(/\/{2,}/g, '/')
const newPlace = moved(place, samples, [...presets, ...looks.map(look => look.preset)])

if (tidy !== location.pathname) location.replace(`${tidy}${location.search}${location.hash}`)
else if (newPlace !== undefined) location.replace(`${base}${newPlace}`)
else if (place.kind === 'site' && place.settings.bare === '1') void import('./site/pieces/stage').then(({ start }) => start())
else if (place.kind === 'site') void import('./site/start').then(({ start }) => start())
// No sample of this name: the list of all of them.
else if (entry === undefined) location.replace(`${base}${overview}`)
else if (place.kind === 'sample') void import('./samples/start').then(({ start }) => start(entry, place))
else void import('./samples/frame').then(({ start }) => start(entry, place))

void offerCommentary()

// The voice becomes words, each with the moment it was said. ElevenLabs' Scribe through OpenRouter: of ten
// models that were tried with German speech full of English words of the interface, the one without a mistake, and
// its words lie within a tenth of a second (about 0.20 dollars an hour). Or a server of your own that
// speaks like OpenAI's: then no word leaves the house.
import { readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import type { Part, Recording } from '../../ui/blocks/Commentary/types.ts'

/** `at` and `until` in ms on the clock of the commentary. */
export interface Word { word: string; at: number; until: number }
export interface Transcript { language: string; model: string; words: Word[] }

export interface Service { url: string; key: string | undefined; model: string; json: boolean }

/** `CLAUDE_OPENROUTER_API_KEY`: a key that only agents use. */
const keys = ['COMMENTARY_KEY', 'OPENROUTER_API_KEY', 'CLAUDE_OPENROUTER_API_KEY']

/** Who writes it down, by the environment; undefined: nobody, there is no key. */
export function serviceOf(env: Record<string, string | undefined>): Service | undefined {
  const key = keys.map((name) => env[name]).find(Boolean)
  if (env['COMMENTARY_URL']) return { url: env['COMMENTARY_URL'], key: env['COMMENTARY_KEY'], model: env['COMMENTARY_MODEL'] ?? 'whisper-1', json: false }
  return key ? { url: 'https://openrouter.ai/api/v1/audio/transcriptions', key, model: env['COMMENTARY_MODEL'] ?? 'elevenlabs/scribe-v3', json: true } : undefined
}

interface Answer { text?: string; language?: string; words?: { word: string; start: number; end: number }[]; segments?: { text: string; start: number; end: number }[]; error?: { message?: string } | string }

export async function transcribe(folder: string, recording: Recording, service: Service, ask: typeof fetch = fetch): Promise<Transcript> {
  // Side by side: a page that was loaded anew ten times makes eleven parts.
  // A stretch of no length and of no size was ended before anybody spoke, and services refuse it.
  const parts = recording.parts.filter(({ from, until, file }) => until - from > 300 || statSync(join(folder, file)).size > 4000)
  const answers = await Promise.all(parts.map(async (part) => ({ part, answer: await say(folder, part, service, ask) })))
  return { language: answers.find(({ answer }) => answer.language)?.answer.language ?? '', model: service.model, words: answers.flatMap(({ part, answer }) => wordsOf(part, answer)) }
}

async function say(folder: string, part: Part, service: Service, ask: typeof fetch): Promise<Answer> {
  const audio = readFileSync(join(folder, part.file))
  const headers: Record<string, string> = service.key ? { authorization: `Bearer ${service.key}` } : {}
  const answer = await ask(service.url, { method: 'POST', signal: AbortSignal.timeout(10 * 60_000), ...(service.json
    ? { headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ model: service.model, input_audio: { data: audio.toString('base64'), format: extname(part.file).slice(1) }, response_format: 'verbose_json', timestamp_granularities: ['segment', 'word'] }) }
    : { headers, body: form(audio, part, service.model) }) })
  const text = await answer.text()
  let said: Answer
  try { said = JSON.parse(text) as Answer } catch { said = { error: text.slice(0, 200) } }
  if (!answer.ok || said.error) throw new Error(`${new URL(service.url).host} answered ${answer.status}: ${typeof said.error === 'string' ? said.error : (said.error?.message ?? 'no reason')}`)
  return said
}

function form(audio: Uint8Array<ArrayBuffer>, part: Part, model: string): FormData {
  const body = new FormData()
  body.set('file', new Blob([audio], { type: part.type }), part.file)
  body.set('model', model)
  body.set('response_format', 'verbose_json')
  for (const each of ['word', 'segment']) body.append('timestamp_granularities[]', each)
  return body
}

/** Words with their moment; a server that only knows sentences has their words spread over the time they took. */
export function wordsOf(part: Pick<Part, 'from' | 'until'>, { words, segments, text }: Answer): Word[] {
  const whole = text?.trim() ? [{ text, start: 0, end: (part.until - part.from) / 1000 }] : []
  const found = words?.length ? words : (segments?.length ? segments : whole).flatMap(({ text: line, start, end }) => {
    const each = line.trim().split(/\s+/)
    return each.map((word, at) => ({ word, start: start + ((end - start) * at) / each.length, end: start + ((end - start) * (at + 1)) / each.length }))
  })
  return found.map(({ word, start, end }) => ({ word: word.trim(), at: part.from + Math.round(start * 1000), until: part.from + Math.round(end * 1000) })).filter(({ word }) => word)
}

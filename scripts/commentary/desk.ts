// From a folder with a recording to one an agent can read: words, then `commentary.md`.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { recordingIn } from './save.ts'
import { serviceOf, transcribe, type Transcript } from './transcribe.ts'
import { timeline } from './timeline.ts'

export interface Written { /** What was said, as one text. */ text?: string; /** What kept it from being written down. */ why?: 'no-key' | string }

/** Asks once: with the words there it only lays them beside what was done, anew. */
export async function writeDown(root: string, folder: string, env: Record<string, string | undefined> = process.env, ask: typeof fetch = fetch): Promise<Written> {
  const recording = recordingIn(folder)
  const path = join(folder, 'transcript.json')
  let transcript = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Transcript) : undefined
  let why: string | undefined
  const service = serviceOf(env)
  if (!transcript && !service) why = 'no-key'
  else if (!transcript) {
    try {
      transcript = await transcribe(folder, recording, service!, ask)
      writeFileSync(path, `${JSON.stringify(transcript, null, 1)}\n`)
    } catch (failure) { why = failure instanceof Error ? failure.message : String(failure) }
  }
  // Without the words it is not finished, and whoever waits for it goes on waiting.
  if (!transcript) return { why: why ?? 'no words' }
  writeFileSync(join(folder, 'commentary.md'), timeline(recording, transcript, root))
  return { text: transcript.words.map(({ word }) => word).join(' ') }
}

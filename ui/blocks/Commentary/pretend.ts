// For demo and tests: a recorder with a voice, a desk and a store of its own. No microphone is asked for.
import { memoryKeep } from './keep'
import { createRecorder, type Recorder, type Tools } from './recorder'

export function pretend(tools: Partial<Tools> = {}): Recorder {
  // It says that it lasts: the warning of a browser that keeps nothing would stand in every picture.
  const keep = { ...memoryKeep(), fleeting: () => false }
  const memory = new Map<string, string>()
  return createRecorder({
    keep: async () => keep,
    hear: async ({ started, heard, level }) => {
      started('audio/webm')
      let beat = 0
      const speaking = setInterval(() => level(0.45 + 0.35 * Math.sin((beat += 0.7)) * Math.sin(beat / 3), false), 120)
      return { stop: async () => { clearInterval(speaking); heard(new Blob(['voice'], { type: 'audio/webm' })) } }
    },
    pictures: async () => ({ take: async () => undefined, stop: () => undefined }),
    deliver: async ({ id }) => ({ to: 'desk', folder: `.feedback/${id}`, text: 'This button up here is much too small for me. And the table there: when I press a row it jumps, that should be smooth.' }),
    memory: { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => { memory.set(key, value) }, removeItem: (key) => { memory.delete(key) } },
    mine: async () => true,
    owned: async () => new Set(),
    ...tools,
  })
}

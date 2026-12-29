// The microphone: records in pieces of a second, and says how loud it is, so that somebody who speaks into
// a muted one hears of it after four seconds, not after ten minutes.

export interface HearOptions {
  microphone?: string | undefined
  /** The recorder runs from now on, and writes this type. */
  started: (type: string) => void
  heard: (data: Blob) => void
  /** `silent`: not a sound since it began. */
  level: (level: number, silent: boolean) => void
  /** Pulled out, or taken away by the system. */
  gone: () => void
}

export interface Ear { stop(): Promise<void> }

/** Chromium and Firefox write the first, Safari the last. */
const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4']
const patience = 4000
/** A headset over Bluetooth needs three seconds to become a microphone. One that has sent nothing by then never does. */
const longest = 8000
/** Quieter than any room: the microphone is muted. */
const nothing = 0.004

export async function hear({ microphone, started, heard, level, gone }: HearOptions, wait = longest): Promise<Ear> {
  const type = typeof MediaRecorder === 'undefined' ? undefined : types.find((each) => MediaRecorder.isTypeSupported(each))
  if (!type || !navigator.mediaDevices?.getUserMedia) throw new DOMException('This browser records no sound', 'NotSupportedError')
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { ...(microphone ? { deviceId: { exact: microphone } } : {}), echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  const letGo = (): void => { for (const each of stream.getTracks()) each.stop() }
  // Speech needs no more: twenty minutes are five megabytes.
  let recorder: MediaRecorder
  /** It ends because somebody wants it to; else the microphone was pulled out, or the recorder broke. */
  let wanted = false
  let runs = false
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32_000 })
    recorder.addEventListener('dataavailable', ({ data }) => { if (data.size > 0) heard(new Blob([data], { type: type.split(';')[0]! })) })
    await new Promise<void>((done, fail) => {
      recorder.addEventListener('start', () => { runs = true; started(type.split(';')[0]!); done() }, { once: true })
      recorder.addEventListener('error', (event) => fail((event as ErrorEvent).error ?? new Error('The recorder stopped')), { once: true })
      // It starts with the first sound that arrives, and a microphone that another application holds sends none, not even silence.
      timer = setTimeout(() => fail(new DOMException('The microphone sends nothing', 'NotReadableError')), wait)
      recorder.start(1000)
    })
  } catch (failure) {
    letGo()
    throw failure
  } finally {
    clearTimeout(timer)
  }
  const broke = (): void => { if (runs && !wanted) { runs = false; gone() } }
  // An error is followed by its last piece and by `stop`.
  recorder.addEventListener('stop', broke)
  stream.getAudioTracks()[0]?.addEventListener('ended', broke)
  const quiet = listen(stream, level)

  return {
    stop: async () => {
      wanted = true
      quiet()
      if (recorder.state !== 'inactive') {
        const over = new Promise((done) => recorder.addEventListener('stop', done, { once: true }))
        recorder.stop()
        await over
      }
      letGo()
    },
  }
}

function listen(stream: MediaStream, level: HearOptions['level']): () => void {
  if (typeof AudioContext === 'undefined') return () => undefined
  const context = new AudioContext()
  const analyser = Object.assign(context.createAnalyser(), { fftSize: 512 })
  context.createMediaStreamSource(stream).connect(analyser)
  const wave = new Float32Array(analyser.fftSize)
  const began = performance.now()
  let loudest = 0
  const timer = setInterval(() => {
    // A page that nobody has pressed yet gets no sound to measure; the recorder has it all the same.
    if (context.state !== 'running') return
    analyser.getFloatTimeDomainData(wave)
    const loud = Math.sqrt(wave.reduce((sum, each) => sum + each * each, 0) / wave.length)
    loudest = Math.max(loudest, loud)
    // The ear hears by powers: what is a tenth as loud still moves the bar.
    level(Math.min(1, Math.max(0, 1 + Math.log10(Math.max(loud, 1e-4) * 4) / 2)), loudest < nothing && performance.now() - began > patience)
  }, 100)
  return () => {
    clearInterval(timer)
    void context.close()
  }
}

export interface Microphone { id: string; name: string }

/** Without a yes to the microphone the browser gives no names, and this is empty. */
export async function microphones(): Promise<Microphone[]> {
  const devices = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []) ?? []
  return devices.filter(({ kind, label, deviceId }) => kind === 'audioinput' && label && deviceId !== 'default' && deviceId !== 'communications').map(({ deviceId, label }) => ({ id: deviceId, name: label }))
}

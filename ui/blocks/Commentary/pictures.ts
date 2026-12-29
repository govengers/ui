// Pictures of the tab while somebody speaks: single frames of a screen capture, taken when something is
// pressed, pointed at, marked or opened, with a ring where the pointer was. The browser asks first;
// without a yes the commentary goes on without them.

export interface Pictures {
  /** A picture of now, or undefined: too soon after the last one, or the capture has ended. */
  take(spot?: { x: number; y: number }, atOnce?: boolean): Promise<Blob | undefined>
  stop(): void
}

/** Between two pictures, in ms: a double click is one moment. */
const gap = 700
/** Wide enough to read what stands on a button, small enough for twenty of them in one conversation. */
const widest = 1280

export const picturable = (): boolean => typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function'

/** Has to be called while a press is fresh, or the browser refuses. `ended`: somebody stopped sharing the tab. */
export async function startPictures(ended: () => void): Promise<Pictures> {
  // Not all of these are in TypeScript's list yet; a browser leaves out what it does not know.
  const wishes = { video: { displaySurface: 'browser', frameRate: 10 }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', monitorTypeSurfaces: 'exclude' }
  const stream = await navigator.mediaDevices.getDisplayMedia(wishes as DisplayMediaStreamOptions)
  const [track] = stream.getVideoTracks()
  const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true })
  video.srcObject = stream
  // It runs as soon as the first picture is there; what never comes holds nothing up.
  void video.play().catch(() => undefined)
  track?.addEventListener('ended', ended)
  /** Another window or a whole screen: nobody knows where in it the page lies. */
  const tab = track?.getSettings().displaySurface === 'browser'
  const canvas = document.createElement('canvas')
  let last = -Infinity

  return {
    take: async (spot, atOnce = false) => {
      const now = performance.now()
      if (track?.readyState !== 'live' || video.videoWidth === 0 || (!atOnce && now - last < gap)) return undefined
      last = now
      const scale = Math.min(1, widest / video.videoWidth)
      canvas.width = Math.round(video.videoWidth * scale)
      canvas.height = Math.round(video.videoHeight * scale)
      const pen = canvas.getContext('2d')
      if (!pen) return undefined
      pen.drawImage(video, 0, 0, canvas.width, canvas.height)
      if (spot && tab) ring(pen, spot.x * (canvas.width / innerWidth), spot.y * (canvas.height / innerHeight))
      return await new Promise((done) => canvas.toBlob((blob) => done(blob ?? undefined), 'image/webp', 0.8))
    },
    stop: () => {
      track?.removeEventListener('ended', ended)
      for (const each of stream.getTracks()) each.stop()
      video.srcObject = null
    },
  }
}

/** To be seen on every page: a dark line in a light one. */
function ring(pen: CanvasRenderingContext2D, x: number, y: number): void {
  for (const [width, colour] of [[6, 'white'], [3, 'crimson']] as const) {
    pen.beginPath()
    pen.arc(x, y, 18, 0, Math.PI * 2)
    pen.lineWidth = width
    pen.strokeStyle = colour
    pen.stroke()
  }
}

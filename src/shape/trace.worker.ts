import { trace, type Pixels } from './trace'

/** Tracing takes a second or so. Here it does that without anything on screen having to wait. */
addEventListener('message', ({ data }: MessageEvent<{ pixels: Pixels; anyway: boolean }>) => {
  try {
    postMessage(trace(data.pixels, data.anyway))
  } catch {
    postMessage(null) // there was nothing on the picture
  }
})

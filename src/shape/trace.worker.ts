import { trace, type Pixels } from './trace'

/** Tracing takes a second or so. Here it does that without anything on screen having to wait. */
addEventListener('message', ({ data }: MessageEvent<Pixels>) => {
  try {
    postMessage(trace(data))
  } catch {
    postMessage(null) // there was nothing on the picture
  }
})

import type { Answer, Ask, Detail } from './shapes.worker'

export const SIZES: Record<Detail, number> = { simple: 700, medium: 900, fine: 1100 } // px, for a photo
const PATIENCE = 14_000 // ms

/** Turns pixels into shapes, without anything on screen having to wait. */
export function ask(question: Ask): Promise<Answer> {
  const worker = new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module' })
  return new Promise<Answer>((done, fail) => {
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data && data.shapes.length === 0) fail(new Error('There is nothing on this picture'))
      else done(data)
    }
    worker.onerror = () => fail(new Error('Could not trace this picture'))
    setTimeout(() => fail(new Error('This takes too long')), PATIENCE)
    worker.postMessage(question, [...new Set([question.large?.data.buffer, question.small.data.buffer])].filter((one) => one !== undefined))
  }).finally(() => worker.terminate())
}

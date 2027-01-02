import { createStore, del, get, keys, set } from 'idb-keyval'
import { useEffect, useState } from 'react'

/**
 * Pictures are kept apart from the website, which only remembers their names. So saving
 * after every stroke stays quick, however many photos there are.
 */
const store = () => (opened ??= createStore('doodle2code-pictures', 'pictures'))
let opened: ReturnType<typeof createStore> | undefined

const LARGEST = 2048 // px; sharp on any iPad, and still quick to load
const LIGHT = 1_500_000 // bytes; a drawing or logo smaller than this is kept exactly as it is
const MOST_PIXELS = 12_000_000 // more than this, and an iPad cannot redraw it
const DAY = 86_400_000

const shown = new Map<string, Promise<string | null>>()
const ready = new Map<string, string>() // the same addresses, for slides that are made ahead

/** The address of a picture, for as long as the app is open. */
function open(name: string) {
  const known = shown.get(name)
  if (known) return known
  const kept = visiting ? Promise.resolve(undefined) : getPicture(name)
  const address = kept
    .then((file) => file ?? source?.(name) ?? null)
    .then(
      (file) => (file ? URL.createObjectURL(file) : null),
      () => null,
    )
  shown.set(name, address)
  // It may still come, from your account.
  void address.then((found) => (found === null ? shown.delete(name) : ready.set(name, found)))
  return address
}

/** Where pictures from your other devices come from, while you are logged in. */
let source: ((name: string) => Promise<Blob | null>) | null = null
export const setPictureSource = (next: typeof source) => {
  source = next
  if (next) watchers.forEach((watcher) => watcher())
}
const watchers = new Set<() => void>()

/** For someone who only looks at a shared website: nothing is kept on their device. */
export function visitPictures(from: NonNullable<typeof source>) {
  visiting = true
  setPictureSource(from)
}
let visiting = false

/** For a guest: pictures live only while the page is open, and none from this device are shown. */
export function pictureAsGuest() {
  visiting = true
  guest = true
}
let guest = false

export const getPicture = (name: string) => get<Blob>(name, store()).catch(() => undefined)
export const keepPicture = (name: string, file: Blob) => set(name, file, store()).catch(() => {})

/** The picture itself, from this device or from your account. */
export async function pictureFile(name: string): Promise<Blob | null> {
  const kept = visiting ? undefined : await getPicture(name)
  if (kept) return kept
  const address = await open(name)
  return address ? (await fetch(address)).blob() : null
}

/** undefined while it is opening, and null when it is gone. */
export function usePicture(name: string): string | null | undefined {
  const [found, setFound] = useState<{ name: string; address: string | null }>()
  useEffect(() => {
    let here = true
    const look = () => void open(name).then((address) => here && setFound({ name, address }))
    look()
    watchers.add(look)
    return () => {
      here = false
      watchers.delete(look)
    }
  }, [name])
  return found?.name === name ? found.address : ready.get(name)
}

export type Added = { file: string; width: number; height: number; saved: boolean }

/** Gets a picture ready for the web and keeps it on this device. Fails if it is not a picture. */
export async function addPicture(file: Blob, use: 'photo' | 'page' = 'photo'): Promise<Added> {
  const original = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = original
    await image.decode()
    // Some drawings have no size of their own.
    const [width, height] = [image.naturalWidth || 600, image.naturalHeight || 600]
    return keepNew(keepsAsIs(file, width, height) ? file : await redraw(image, file.type, width, height, use), width, height)
  } finally {
    URL.revokeObjectURL(original)
  }
}

/** Keeps a picture that is ready as it is, under a new name. */
export async function keepNew(ready: Blob, width: number, height: number): Promise<Added> {
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  shown.set(name, Promise.resolve(URL.createObjectURL(ready)))
  // A guest knows nothing is kept, so there is no need to warn that this is not.
  if (guest) return { file: name, width, height, saved: true }
  const saved = await set(name, ready, store()).then(
    () => true,
    () => false,
  )
  return { file: name, width, height, saved }
}

/** Photos are always redrawn, because the original can hold the place where it was taken. */
export function keepsAsIs({ type, size }: Blob, width: number, height: number) {
  if (size > LIGHT) return false
  if (type === 'image/svg+xml' || type === 'image/gif') return true
  return type === 'image/png' && Math.max(width, height) <= LARGEST
}

/** How much smaller a picture is kept. A whole page can be very tall, and its words have to stay readable. */
export function shrinkBy(width: number, height: number, use: 'photo' | 'page') {
  if (use === 'photo') return Math.min(1, LARGEST / Math.max(width, height))
  return Math.min(1, LARGEST / width, Math.sqrt(MOST_PIXELS / (width * height)))
}

function redraw(image: HTMLImageElement, type: string, width: number, height: number, use: 'photo' | 'page'): Promise<Blob> {
  const scale = shrinkBy(width, height, use)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const pen = canvas.getContext('2d')!
  if (use === 'page') {
    pen.fillStyle = '#fff'
    pen.fillRect(0, 0, canvas.width, canvas.height)
  }
  pen.drawImage(image, 0, 0, canvas.width, canvas.height)
  // A photo has no see-through parts, so it can be a much smaller file.
  const photo = use === 'page' || /jpe?g|hei[cf]/.test(type)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not redraw this picture'))),
      photo ? 'image/jpeg' : 'image/png',
      use === 'page' ? 0.92 : 0.86,
    ),
  )
}

/** Throws out pictures nothing uses. Recent ones stay, for another tab that may still undo. */
export async function tidyPictures(used: Set<string>) {
  const names = (await keys<string>(store())).filter((name) => isStale(name, used, Date.now()))
  await Promise.all(names.map((name) => del(name, store())))
}

/** Throws out every picture except these. */
export async function forgetPictures(kept: Set<string>) {
  const names = await keys<string>(store())
  await Promise.all(names.filter((name) => !kept.has(name)).map((name) => del(name, store())))
}

export const isStale = (name: string, used: Set<string>, now: number) =>
  !used.has(name) && now - Number(name.split('-')[0]) > DAY

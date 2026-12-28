import { usePicture } from './pictures'

/** One of your own pictures. `about` is read aloud to people who cannot see it. */
export function Photo({ file, about, className }: { file: string; about: string; className?: string }) {
  const address = usePicture(file)
  if (address === null) return <span className="photo-gone">This picture is not on this device</span>
  return <img className={className ?? 'photo'} src={address} alt={about} draggable={false} />
}

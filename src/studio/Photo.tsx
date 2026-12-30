import { useContext } from 'react'
import { ForFiles } from './forFiles'
import { usePicture } from './pictures'

type Props = { file: string; about: string; className?: string; width?: string }

/** One of your own pictures. `about` is read aloud to people who cannot see it. */
export function Photo(props: Props) {
  const place = useContext(ForFiles)
  return place ? <img className={props.className ?? 'photo'} src={place(props.file)} alt={props.about} style={props.width ? { width: props.width } : undefined} /> : <Kept {...props} />
}

function Kept({ file, about, className, width }: Props) {
  const address = usePicture(file)
  if (address === null) return <span className="photo-gone">This picture is not on this device</span>
  return <img className={className ?? 'photo'} src={address} alt={about} draggable={false} style={width ? { width } : undefined} />
}

import { useEffect, useMemo, useState } from 'react'
import { headerFor, stripOn, type Edge, type Screen } from './dock'

/** The size of the window, kept up to date when the iPad turns. */
export function useScreen() {
  const [screen, setScreen] = useState({ width: innerWidth, height: innerHeight })
  useEffect(() => {
    const measure = () => setScreen({ width: innerWidth, height: innerHeight })
    addEventListener('resize', measure)
    return () => removeEventListener('resize', measure)
  }, [])
  return screen
}

/** The same, and how much of the top is taken. */
export function useStage(strip: Edge): Screen {
  const screen = useScreen()
  return useMemo(() => ({ ...screen, header: headerFor(screen.width, stripOn(strip, screen.width) === 'top') }), [screen, strip])
}

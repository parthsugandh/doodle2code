import { useEffect, useState } from 'react'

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

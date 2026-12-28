import { useEffect, useState } from 'react'
import { openCurtain } from './mosaic/curtain'
import { openSite, type Opened } from './studio/save'
import { Studio } from './studio/Studio'

export default function App() {
  const [opened, setOpened] = useState<Opened | null>(null)

  useEffect(() => {
    openSite().then(setOpened)
  }, [])

  useEffect(() => {
    if (opened) openCurtain()
  }, [opened])

  // Opening takes a moment too short to need a message.
  return opened && <Studio opened={opened} />
}

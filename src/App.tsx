import { useEffect, useState } from 'react'
import { openSite, type Opened } from './studio/save'
import { Studio } from './studio/Studio'

export default function App() {
  const [opened, setOpened] = useState<Opened | null>(null)

  useEffect(() => {
    openSite().then(setOpened)
  }, [])

  // Opening takes a moment too short to need a message.
  return opened && <Studio opened={opened} />
}

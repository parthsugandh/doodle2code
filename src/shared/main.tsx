import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/host-grotesk/wght.css'
import '@fontsource/caveat/600.css'
import '@fontsource/marcellus'
import '../index.css'
import { Closed } from './Closed'
import { linkIn, openShared } from './open'
import { Visit } from './Visit'

const root = createRoot(document.getElementById('root')!)

openShared(linkIn(location)).then(
  (shared) => {
    if (!shared) {
      document.title = 'Not shared: Doodle2Code'
      root.render(
        <Closed
          title="Nothing is shared here"
          more="The link was turned off or changed, or a part of it is missing. Ask whoever sent it to you."
        >
          <a href="/">Go to doodle2code</a>
        </Closed>,
      )
      return
    }
    document.title = shared.name
    root.render(
      <StrictMode>
        <Visit site={shared.site} name={shared.name} />
      </StrictMode>,
    )
  },
  () =>
    root.render(
      <Closed title="This website did not open" more="Check your internet, and try again.">
        <button type="button" onClick={() => location.reload()}>
          Try again
        </button>
      </Closed>,
    ),
)

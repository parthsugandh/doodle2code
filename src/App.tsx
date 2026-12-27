import { useState } from 'react'
import './App.css'
import logo from './assets/logo.svg'
import { InkLayer, type Stroke } from './ink/InkLayer'
import { PageFrame } from './page/PageFrame'
import { SamplePage } from './page/SamplePage'

function App() {
  const [strokes, setStrokes] = useState<Stroke[]>([])

  return (
    <div className="app">
      <header className="top-bar">
        <img className="logo" src={logo} alt="Doodle2Code" />
        <button
          type="button"
          className="clear-ink"
          disabled={strokes.length === 0}
          onClick={() => setStrokes([])}
        >
          Clear ink
        </button>
      </header>
      <div className="page-scroll">
        {/* The page and the ink share one frame, so they scroll and scale together. */}
        <PageFrame>
          <SamplePage />
          <InkLayer
            strokes={strokes}
            onStroke={(stroke) => setStrokes((all) => [...all, stroke])}
          />
        </PageFrame>
      </div>
    </div>
  )
}

export default App

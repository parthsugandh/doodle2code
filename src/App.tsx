import { useState } from 'react'
import './App.css'
import { InkLayer, type Stroke } from './ink/InkLayer'
import { SamplePage } from './page/SamplePage'

function App() {
  const [strokes, setStrokes] = useState<Stroke[]>([])

  return (
    <>
      {/* The layer is as tall as the page and moves with it, so ink stays put. */}
      <main className="sheet">
        <SamplePage />
        <InkLayer
          strokes={strokes}
          onStroke={(stroke) => setStrokes((all) => [...all, stroke])}
          onScroll={(by) => window.scrollBy(0, by)}
        />
      </main>
      <button
        type="button"
        className="clear-ink"
        disabled={strokes.length === 0}
        onClick={() => setStrokes([])}
      >
        Clear ink
      </button>
    </>
  )
}

export default App

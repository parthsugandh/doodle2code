import { useState } from 'react'
import './App.css'
import { InkLayer, type Stroke } from './ink/InkLayer'
import { PageFrame } from './page/PageFrame'
import { SamplePage } from './page/SamplePage'

function App() {
  const [strokes, setStrokes] = useState<Stroke[]>([])

  return (
    <div className="app">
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
      <button
        type="button"
        className="clear-ink"
        disabled={strokes.length === 0}
        onClick={() => setStrokes([])}
      >
        Clear ink
      </button>
    </div>
  )
}

export default App

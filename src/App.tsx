import { useState } from 'react'
import './App.css'
import logo from './assets/logo.svg'
import { ThicknessSlider } from './controls/Slider'
import type { DrawnStroke } from './draw/drawing'
import { DrawScreen } from './draw/DrawScreen'
import { emptyHistory } from './draw/history'
import { InkLayer, type Stroke } from './ink/InkLayer'
import { DEFAULT_THICKNESS } from './ink/stroke'
import { PageFrame } from './page/PageFrame'
import { SamplePage } from './page/SamplePage'
import type { DrawnShape } from './shapes/drawnShape'
import { ShapesScreen } from './shapes/ShapesScreen'

function App() {
  // Everything you make lives here, above both screens, so switching loses nothing.
  const [screen, setScreen] = useState<'page' | 'draw' | 'shapes'>('page')
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [drawing, setDrawing] = useState(emptyHistory<DrawnStroke>)
  const [shapes, setShapes] = useState<DrawnShape[]>([])
  const [smoothness, setSmoothness] = useState(0.4)
  const [thickness, setThickness] = useState(DEFAULT_THICKNESS)

  if (screen === 'draw') {
    return (
      <div className="app">
        <DrawScreen drawing={drawing} setDrawing={setDrawing} onBack={() => setScreen('page')} />
      </div>
    )
  }

  if (screen === 'shapes') {
    return (
      <div className="app">
        <ShapesScreen
          shapes={shapes}
          setShapes={setShapes}
          smoothness={smoothness}
          setSmoothness={setSmoothness}
          thickness={thickness}
          setThickness={setThickness}
          onBack={() => setScreen('page')}
        />
      </div>
    )
  }

  return (
    <div className="app">
      <header className="top-bar">
        <img className="logo" src={logo} alt="Doodle2Code" />
        <ThicknessSlider value={thickness} onChange={setThickness} />
        <button type="button" className="bar-button quiet" onClick={() => setScreen('draw')}>
          Draw
        </button>
        <button type="button" className="bar-button quiet" onClick={() => setScreen('shapes')}>
          Shapes
        </button>
        <button
          type="button"
          className="bar-button"
          disabled={strokes.length === 0}
          onClick={() => setStrokes([])}
        >
          Clear ink
        </button>
      </header>
      <main className="page-scroll">
        {/* The page and the ink share one frame, so they scroll and scale together. */}
        <PageFrame>
          <SamplePage />
          <InkLayer
            strokes={strokes}
            thickness={thickness}
            onStroke={(stroke) => setStrokes((all) => [...all, stroke])}
          />
        </PageFrame>
      </main>
    </div>
  )
}

export default App

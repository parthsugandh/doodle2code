import { useState } from 'react'
import { Slider, ThicknessSlider } from '../controls/Slider'
import { InkLayer, type Stroke } from '../ink/InkLayer'
import { PageFrame } from '../page/PageFrame'
import { createDrawnShape, type DrawnShape } from './drawnShape'
import { ShapeCard } from './ShapeCard'
import './ShapesScreen.css'

const GOAL = 20
const NO_STROKES: Stroke[] = []

type Props = {
  shapes: DrawnShape[]
  setShapes: (update: (shapes: DrawnShape[]) => DrawnShape[]) => void
  smoothness: number
  setSmoothness: (smoothness: number) => void
  thickness: number
  setThickness: (thickness: number) => void
  onBack: () => void
}

/** Draw shapes and compare each one with its cleaned-up version. */
export function ShapesScreen(props: Props) {
  const { shapes, setShapes, smoothness, setSmoothness, thickness, setThickness, onBack } = props
  const [wasTooSmall, setWasTooSmall] = useState(false)

  function addShape({ points }: Stroke) {
    const nextId = shapes.length > 0 ? shapes[0].id + 1 : 1
    const drawn = createDrawnShape(nextId, points)
    setWasTooSmall(!drawn)
    if (drawn) setShapes((all) => [drawn, ...all]) // newest first, right under the pad
  }

  // Stable between redraws, so that memo in ShapeCard can do its job.
  const [choose] = useState(() => (id: number, usePerfect: boolean) =>
    setShapes((all) => all.map((s) => (s.id === id ? { ...s, usePerfect } : s))),
  )

  return (
    <>
      <header className="top-bar">
        <button type="button" className="bar-button quiet" onClick={onBack}>
          Back to page
        </button>
        <Slider
          label="Smoothness"
          min={0}
          max={1}
          step={0.01}
          value={smoothness}
          onChange={setSmoothness}
        />
        <ThicknessSlider value={thickness} onChange={setThickness} />
        <button
          type="button"
          className="bar-button"
          disabled={shapes.length === 0}
          onClick={() => setShapes(() => [])}
        >
          Clear
        </button>
      </header>
      <main className="page-scroll shapes-screen">
        <PageFrame>
          <div className="pad">
            <p>
              {wasTooSmall
                ? 'That mark was too small to be a shape. Try drawing it bigger.'
                : 'Draw one shape here, in one stroke. It appears below when you lift the Pencil.'}
            </p>
          </div>
          <InkLayer strokes={NO_STROKES} thickness={thickness} onStroke={addShape} />
        </PageFrame>
        <h1>
          {shapes.length <= GOAL ? `${shapes.length} of ${GOAL} shapes` : `${shapes.length} shapes`}
        </h1>
        <ul className="shape-list">
          {shapes.map((drawn) => (
            <ShapeCard
              key={drawn.id}
              drawn={drawn}
              smoothness={smoothness}
              thickness={thickness}
              onChoose={choose}
            />
          ))}
        </ul>
      </main>
    </>
  )
}

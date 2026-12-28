import type { ReactNode } from 'react'
import './Slider.css'

type Props = {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
  children?: ReactNode // an optional preview after the slider
}

export function Slider({ label, min, max, step, value, onChange, children }: Props) {
  return (
    <label className="slider">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {children}
    </label>
  )
}

const THINNEST = 2
const THICKEST = 20

export function ThicknessSlider(props: { value: number; onChange: (value: number) => void }) {
  return (
    <Slider label="Thickness" min={THINNEST} max={THICKEST} step={1} {...props}>
      <span className="thickness-preview" aria-hidden="true">
        <span style={{ width: props.value, height: props.value }} />
      </span>
    </Slider>
  )
}

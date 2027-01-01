import { Fragment, useId } from 'react'
import { chipOf, partsOf, type Folds } from './folds'
import './folds.css'

/** While you make it, every answer is there to read and change. */
export function AllOpen({ text }: { text: string }) {
  return partsOf(text).map(({ question, answer }, i) => (
    <Fragment key={i}>
      {i > 0 && '\n\n'}
      <b>{question}</b>
      {answer && '\n'}
      <span className="answer">{answer}</span>
    </Fragment>
  ))
}

/** On the finished website they open and close. The browser does that itself, also with the keyboard. */
export function FoldList({ text, folds }: { text: string; folds: Folds }) {
  const name = useId()
  return partsOf(text).map(({ question, answer }, i) => (
    <details key={i} name={name} open={i === 0}>
      <summary>
        {folds.chips && <i style={{ background: chipOf(folds, i) }}>{i + 1}</i>}
        <span>{question}</span>
      </summary>
      <p>{answer}</p>
    </details>
  ))
}

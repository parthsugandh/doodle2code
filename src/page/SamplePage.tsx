import './SamplePage.css'

const pieces = [
  { name: 'Tide mug', note: 'Speckled stoneware, holds 300 ml' },
  { name: 'Dune bowl', note: 'Wide and shallow, for soup or fruit' },
  { name: 'Reed vase', note: 'Tall, narrow and a little crooked' },
]

/** A made-up page to draw on. Step 3 replaces it with a real page in a frame. */
export function SamplePage() {
  return (
    <div className="sample">
      <header className="sample-hero">
        <p className="sample-brand">Saltmarsh Pottery</p>
        <h1>Pots with the thumbprints left in</h1>
        <p>Thrown, glazed and fired by two people in a shed by the sea.</p>
      </header>

      <section>
        <h2>From the last firing</h2>
        <ul className="sample-pieces">
          {pieces.map((piece) => (
            <li key={piece.name}>
              <h3>{piece.name}</h3>
              <p>{piece.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>How we work</h2>
        <p>
          We dig some of our clay ourselves, mix our own glazes and fire the
          kiln once a month. No two pieces match, and we like it that way.
        </p>
      </section>

      <section>
        <h2>Visit the shed</h2>
        <p>Open Saturdays, ten until four. The kettle is usually on.</p>
      </section>
    </div>
  )
}

import arrive from '../motion/arrive.css?raw'
import folds from '../studio/folds.css?raw'

/** The part of styles.css that does not depend on what you made. Each block only comes along when something uses it. */
export const BASE = `/* Every slide was drawn 1024 wide, or 390 on a phone. One --px is one step of that drawing,
   so all sizes below are the numbers of your design, and the page grows along with the screen. */
* {
  box-sizing: border-box;
}

html {
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}

body {
  margin: 0;
  font-family: 'Hanken Grotesk', system-ui, sans-serif;
}

main {
  container-type: inline-size;
}

.slide {
  --px: calc(100cqw / 1024);
  position: relative;
  min-height: calc(var(--height) * var(--px));
  overflow: clip;
  isolation: isolate;
}

/* So that no thin line shows between two slides. */
.slide + .slide {
  margin-top: -1px;
}

/* Everything you put on a slide: --x and --y are its place, --w and --h its size. */
.thing {
  position: absolute;
  top: calc(var(--y) * var(--px));
  left: calc(var(--x) * var(--px));
  z-index: 2;
  display: block;
  width: calc(var(--w) * var(--px));
  height: calc(var(--h) * var(--px));
  margin: 0;
}

@media (prefers-reduced-motion: no-preference) {
  html {
    scroll-behavior: smooth;
  }
}
`

export const PHONE_BASE = `.slide {
  --px: calc(100cqw / 390);
}
`

export const BLOCKS = {
  arrive: arrive,
  art: `/* The shapes behind everything. They are in the HTML, so that they can move. */
.art {
  position: absolute;
  top: 0;
  left: 0;
  z-index: -1;
  width: 100%;
  height: auto;
}
`,
  stays: `/* Keeps its place while the next slide slides over it. You always see all of it first. */
@media (prefers-reduced-motion: no-preference) {
  .stays {
    position: sticky;
    top: min(0px, 100vh - var(--height) * var(--px));
  }
}

/* They stay until the last one of them is there. */
.stack,
.stack + .slide {
  margin-top: -1px;
}
`,
  over: `/* A card that slides over the one before: only the card itself covers it. */
@media (width >= 600px) and (prefers-reduced-motion: no-preference) {
  .over {
    background: none !important;
  }

  .over > .art {
    display: none;
  }

  .over > .behind:nth-child(1 of .behind) {
    filter: drop-shadow(0 calc(-4 * var(--px)) calc(14 * var(--px)) #14161c26);
  }
}
`,
  behind: `/* Lies behind the words and everything else. */
.behind {
  z-index: 0;
}
`,
  text: `.text,
.heading {
  height: auto;
  color: var(--words);
  font: 400 calc(var(--size) * var(--px)) / 1.5 'Hanken Grotesk', system-ui, sans-serif;
  text-align: left;
  text-decoration-thickness: 0.06em;
  text-underline-offset: 0.14em;
  overflow-wrap: anywhere;
}

.heading {
  font-family: Marcellus, Georgia, serif;
  line-height: 1.08;
  letter-spacing: -0.02em;
}
`,
  folds,
  photo: `.thing img {
  display: block;
  width: 100%;
  height: 100%;
}
`,
  drawing: `.thing svg,
svg.thing {
  display: block;
  overflow: visible;
}

.thing svg {
  width: 100%;
  height: 100%;
}

.line {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
`,
  words: `/* The words on a button, in the middle of it. */
.words {
  position: absolute;
  top: var(--top, 50%);
  left: var(--left, 50%);
  color: var(--words);
  font: 600 calc(var(--size, 10) * var(--px)) / 1 'Hanken Grotesk', system-ui, sans-serif;
  text-shadow: var(--shine, none);
  white-space: nowrap;
  translate: -50% -50%;
}
`,
  press: `/* What you can press answers with a shade of its color, and by moving a little. */
.press {
  padding: 0;
  border: 0;
  background: none;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.press a {
  color: inherit;
}

.press,
.press :is(path, .words, a) {
  transition: 0.24s ease-out;
  transition-property: fill, stroke, color, opacity;
}

.press :focus-visible,
.press:focus-visible {
  outline: 3px solid #0f2ef1;
  outline-offset: 4px;
}

.press img {
  transition: filter 0.24s ease-out;
}

@media (hover: hover) {
  .press:hover {
    --see: 0.54;
  }

  .press:hover img {
    filter: brightness(1.06);
  }
}

.press:active {
  --see: 0.72;
}

.press:active img {
  filter: brightness(0.86);
}

@media (prefers-reduced-motion: no-preference) {
  .press {
    transition:
      color 0.24s ease-out,
      scale 0.4s cubic-bezier(0.3, 1.6, 0.5, 1),
      translate 0.4s cubic-bezier(0.3, 1.6, 0.5, 1),
      filter 0.3s ease-out;
  }

  .shrink:active {
    scale: 0.96;
  }

  .lift:hover {
    filter: drop-shadow(0 calc(10 * var(--px)) calc(12 * var(--px)) #14161c38);
    translate: 0 calc(-5 * var(--px));
  }

  /* A shadow would stop glass from blurring what is behind it. */
  .lift:has(.glass):hover {
    filter: none;
  }

  .lift:active {
    filter: none;
    translate: 0 calc(3 * var(--px));
    transition-duration: 0.09s;
  }
}
`,
  glass: `/* Glass blurs what is behind it. */
.glass {
  position: absolute;
  inset: 0;
  -webkit-backdrop-filter: blur(calc(9 * var(--px))) saturate(1.7);
  backdrop-filter: blur(calc(9 * var(--px))) saturate(1.7);
}

.see-through {
  opacity: var(--see, 0.38);
}
`,
  ripple: `/* The ring that spreads from your finger. script.js moves it. */
.ripple {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
`,
  motion: `.motion {
  display: block;
  width: 100%;
  height: 100%;
}

/* For a moment, when script.js starts a motion over. */
.again * {
  animation: none !important;
}
`,
  wobble: `@media (prefers-reduced-motion: no-preference) {
  .wobble {
    animation: wobble 0.7s ease-in-out;
  }
}

@keyframes wobble {
  20% { transform: rotate(-5deg); }
  45% { transform: rotate(4deg); }
  70% { transform: rotate(-2.5deg); }
}
`,
  bounce: `@media (prefers-reduced-motion: no-preference) {
  .bounce {
    animation: bounce 0.8s;
  }
}

@keyframes bounce {
  0%, 60%, 100% { transform: none; animation-timing-function: ease-out; }
  30% { transform: translateY(-16%) scale(0.98, 1.03); animation-timing-function: ease-in; }
  80% { transform: translateY(-5%); animation-timing-function: ease-in; }
}
`,
  float: `@media (prefers-reduced-motion: no-preference) {
  .float {
    animation: float 3.6s ease-in-out infinite;
  }
}

@keyframes float {
  50% { transform: translateY(calc(-9 * var(--px))); }
}
`,
  turn: `@media (prefers-reduced-motion: no-preference) {
  .turn {
    animation: turn 1.3s cubic-bezier(0.5, 0, 0.2, 1);
  }
}

@keyframes turn {
  from { transform: perspective(calc(700 * var(--px))) rotateY(0); }
  to { transform: perspective(calc(700 * var(--px))) rotateY(360deg); }
}
`,
  tilt: `/* Leans towards your finger. script.js sets --lean and --turn. */
@media (prefers-reduced-motion: no-preference) {
  .tilt {
    transform: perspective(calc(700 * var(--px))) rotateX(var(--lean, 0deg)) rotateY(var(--turn, 0deg));
    transition: transform 0.25s ease-out;
  }
}
`,
  draw: `/* Draws itself: every line is 1 long, and starts where it is not to be seen yet. */
@media (prefers-reduced-motion: no-preference) {
  .draws {
    stroke-dasharray: 1 2;
    animation: draw 1.1s cubic-bezier(0.6, 0, 0.2, 1) backwards;
  }

  .draw .fill,
  .draw .words {
    animation: appear 0.5s 0.8s backwards;
  }
}

@keyframes draw {
  from { stroke-dashoffset: 1; }
}

@keyframes appear {
  from { opacity: 0; }
}
`,
  solid: `/* A shape in 3D. Its canvas is bigger than the shape, so there is room to turn. */
.solid {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
}

.solid canvas {
  position: absolute;
  top: 50%;
  left: 50%;
  max-width: none;
  color: var(--face);
  translate: -50% -50%;
  transition: color 0.24s ease-out;
  pointer-events: none;
}

.solid-shadow {
  position: absolute;
  right: 6%;
  bottom: -11%;
  left: 6%;
  height: 20%;
  background: radial-gradient(closest-side, #14161c4d, #14161c1f 55%, transparent);
}

.solid-glass .solid-shadow {
  opacity: 0.55;
}

.solid-neon .solid-shadow {
  inset: -32%;
  height: auto;
  background: radial-gradient(closest-side, var(--face), transparent);
  opacity: 0.45;
}

/* These words are drawn on the shape itself. Here they are only for reading aloud. */
.wrapped {
  font-size: 10px;
  opacity: 0;
}
`,
  onlyWide: `/* These have another shape on a phone. */
.on-phone {
  display: none !important;
}
`,
  logo: `/* Your logo, on every page */
.logo {
  position: fixed;
  top: 16px;
  left: 16px;
  z-index: 5;
  display: flex;
  gap: 9px;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: var(--logo-room);
  height: 44px;
  padding: 0 12px;
  border-radius: 22px;
  text-decoration: none;
  background: #fbfcffb3;
  box-shadow:
    0 0 0 0.5px #14161c1f,
    0 2px 6px #14161c0f,
    0 18px 48px -8px #14161c33;
  -webkit-backdrop-filter: blur(28px) saturate(1.8);
  backdrop-filter: blur(28px) saturate(1.8);
}

.logo img {
  flex: none;
  height: 30px;
  border-radius: 4px;
  object-fit: contain;
}

.logo span {
  overflow: hidden;
  padding: 6px 3px 6px 0;
  font-family: Marcellus, Georgia, serif;
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.logo + .pages {
  left: calc(28px + var(--logo-room));
  max-width: calc(100% - 44px - var(--logo-room));
}
`,
  nav: `/* The buttons from page to page */
.pages {
  position: fixed;
  top: 16px;
  left: 16px;
  z-index: 5;
  display: flex;
  max-width: calc(100% - 32px);
  height: 44px;
  padding: 4px;
  overflow-x: auto;
  border-radius: 22px;
  background: #fbfcffb3;
  box-shadow:
    0 0 0 0.5px #14161c1f,
    0 2px 6px #14161c0f,
    0 18px 48px -8px #14161c33;
  -webkit-backdrop-filter: blur(28px) saturate(1.8);
  backdrop-filter: blur(28px) saturate(1.8);
  scrollbar-width: none;
}

.pages a {
  flex: none;
  max-width: 160px;
  padding: 0 16px;
  overflow: hidden;
  border-radius: 18px;
  color: #565b6b;
  font: 600 16px / 36px 'Hanken Grotesk', system-ui, sans-serif;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pages [aria-current] {
  background: #14161c;
  color: #fff;
}
`,
}
export type Block = keyof typeof BLOCKS

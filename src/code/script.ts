import arrive from '../motion/arrive.js?raw'
import route from '../motion/route.js?raw'

/** What styles.css cannot do on its own. Only the parts that this website needs come along. */
const PARTS = {
  arrive: `${arrive.replace(/^export /gm, '').trim()}

watchArrivals()
`,
  route: `${route.replace(/^export /gm, '').trim()}

followRoutes()
`,
  replay: `// Tap something that moves, and it moves again.
for (const thing of document.querySelectorAll('.thing:has(.wobble, .bounce, .turn, .draw)')) {
  thing.addEventListener('click', () => {
    thing.classList.add('again')
    thing.getBoundingClientRect() // the browser has to see it stop before it can start
    thing.classList.remove('again')
  })
}
`,
  tilt: `// These lean towards your finger or your mouse.
for (const thing of document.querySelectorAll('.thing:has(.tilt)')) {
  thing.addEventListener('pointermove', (event) => {
    const box = thing.getBoundingClientRect()
    const across = (event.clientX - box.left) / box.width - 0.5
    const down = (event.clientY - box.top) / box.height - 0.5
    thing.style.setProperty('--turn', \`\${across * 44}deg\`)
    thing.style.setProperty('--lean', \`\${down * -44}deg\`)
  })
  thing.addEventListener('pointerleave', () => {
    thing.style.removeProperty('--turn')
    thing.style.removeProperty('--lean')
  })
}
`,
  ripple: `// A ring spreads from where you press.
const calm = matchMedia('(prefers-reduced-motion: reduce)')
for (const thing of document.querySelectorAll('.thing:has(.ripple)')) {
  thing.addEventListener('pointerdown', (event) => {
    if (calm.matches) return
    for (const ripple of thing.querySelectorAll('.ripple')) {
      const box = ripple.getBoundingClientRect()
      if (box.width === 0) continue
      const { x, y, width, height } = ripple.viewBox.baseVal
      const across = (event.clientX - box.left) / box.width
      const down = (event.clientY - box.top) / box.height
      const spot = \`translate(\${x + across * width}px, \${y + down * height}px)\`
      const far = Math.hypot(width * Math.max(across, 1 - across), height * Math.max(down, 1 - down))
      ripple.querySelector('circle').animate(
        [
          { transform: \`\${spot} scale(0)\`, opacity: 0.38 },
          { transform: \`\${spot} scale(\${far})\`, opacity: 0 },
        ],
        { duration: 620, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
      )
    }
  })
}
`,
}
export type Part = keyof typeof PARTS
export const scriptOf = (parts: Set<Part>) =>
  (Object.keys(PARTS) as Part[]).filter((part) => parts.has(part)).map((part) => PARTS[part]).join('\n')

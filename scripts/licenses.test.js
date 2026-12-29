import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('every font and library we use is on the licenses page, in the right version', () => {
  const page = readFileSync('public/licenses.txt', 'utf8')
  const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'))
  for (const [path, { dev, optional, version }] of Object.entries(packages)) {
    if (path && !dev && !optional) expect(page).toContain(`${path.replace('node_modules/', '')} ${version} (`)
  }
})

// Writes public/licenses.txt: the license of every font and library that visitors download.
// Run `npm run licenses` after adding or updating one.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const used = Object.entries(packages).filter(([path, { dev, optional }]) => path && !dev && !optional)

// These say in their package.json that they are MIT, but forgot to add its text.
const MAKERS = { brotli: 'Devon Govett', dfa: 'Devon Govett', '@visioncortex/vtracer': '2022 Tsang Hao Fung' }
const MIT = readFileSync('node_modules/react/LICENSE', 'utf8').replace(/^Copyright.*$/m, 'Copyright (c) MAKER')

const parts = used.map(([path, { version, license }]) => {
  const name = path.replace('node_modules/', '')
  const file = readdirSync(path).find((name) => /^licen[cs]e/i.test(name))
  if (!file && !MAKERS[name]) throw new Error(`${path} has no license file`)
  const text = file ? readFileSync(`${path}/${file}`, 'utf8') : MIT.replace('MAKER', MAKERS[name])
  return `${name} ${version} (${license})\n\n${text.trim()}\n`
})
// And what was not installed, but copied.
parts.push(`PowerPoint shapes of Apache POI (Apache-2.0)\n\n${readFileSync('src/studio/pptx/LICENSE', 'utf8').trim()}\n`)
const line = `\n${'-'.repeat(72)}\n\n`
writeFileSync('public/licenses.txt', `Doodle2Code uses these fonts and libraries.\n${line}${parts.join(line)}`)

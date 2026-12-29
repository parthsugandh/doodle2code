// Writes public/licenses.txt: the license of every font and library that visitors download.
// Run `npm run licenses` after adding or updating one.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const used = Object.entries(packages).filter(([path, { dev, optional }]) => path && !dev && !optional)

const parts = used.map(([path, { version, license }]) => {
  const file = readdirSync(path).find((name) => /^licen[cs]e/i.test(name))
  if (!file) throw new Error(`${path} has no license file`)
  const name = path.replace('node_modules/', '')
  return `${name} ${version} (${license})\n\n${readFileSync(`${path}/${file}`, 'utf8').trim()}\n`
})
// And what was not installed, but copied.
parts.push(`PowerPoint shapes of Apache POI (Apache-2.0)\n\n${readFileSync('src/studio/pptx/LICENSE', 'utf8').trim()}\n`)
const line = `\n${'-'.repeat(72)}\n\n`
writeFileSync('public/licenses.txt', `Doodle2Code uses these fonts and libraries.\n${line}${parts.join(line)}`)

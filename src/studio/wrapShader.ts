import { CanvasTexture, Color, LinearMipmapLinearFilter, type MeshPhysicalMaterial, Vector3, Vector4 } from 'three'
import { courseOf, spread, type Course, type Wrap } from './wrapping'
import type { SolidShape } from './solids'

/** Prints words on a surface. For every spot on it, this finds how far around and how high that is. */

const KINDS: Record<Course['kind'], number> = { ball: 0, round: 1, ring: 2, box: 3, own: 4 }

const GLSL = /* glsl */ `
  varying vec3 vSpot;
  varying vec3 vSide;
  uniform sampler2D uLetters;
  uniform vec3 uInk;
  uniform vec3 uStretch;
  uniform vec4 uCourse; // half as wide, half as deep, radius, all the way around
  uniform vec4 uSpread; // from one to the next, the height, how wide one is, how tall one is
  uniform int uKind;
  uniform bool uAll;

  float inkHere() {
    vec3 p = vSpot;
    vec3 n = abs(vSide);
    float along;
    float up = p.y * uStretch.y;
    if (uKind == 0) {
      along = atan(p.x, p.z) * uCourse.z;
      up = asin(clamp(p.y / 0.98, -1.0, 1.0)) * 0.98 * uStretch.y;
    } else if (uKind == 1) {
      along = atan(p.x, p.z) * uCourse.z;
    } else if (uKind == 2) {
      along = atan(p.x, p.y) * uCourse.z;
      up = atan(length(p.xy) - 0.7, p.z) * 0.29 * uCourse.z / 0.7;
    } else {
      vec3 q = p * uStretch;
      float corner = uCourse.x + uCourse.y;
      if (n.z >= n.x) along = p.z > 0.0 ? q.x : 2.0 * corner - q.x;
      else if (uKind == 4) along = q.x + sign(q.x) * (uCourse.y - q.z);
      else along = sign(q.x) * (corner - q.z);
    }
    vec2 dx = vec2(dFdx(along), dFdx(up));
    vec2 dy = vec2(dFdy(along), dFdy(up));
    dx.x -= uCourse.w * floor(dx.x / uCourse.w + 0.5);
    dy.x -= uCourse.w * floor(dy.x / uCourse.w + 0.5);
    // Nothing on what lies flat, such as the lid of a can.
    if (uKind != 0 && uKind != 2 && n.y > max(n.x, n.z) * 1.4) return 0.0;

    float row = uAll ? floor((up - uSpread.y) / uSpread.w + 0.5) : 0.0;
    float y = (up - uSpread.y) / uSpread.w - row + 0.5;
    // Every other row starts half a word further on, like bricks.
    float turns = along / uSpread.x + 0.5 * mod(row, 2.0);
    float x = (turns - floor(turns + 0.5)) * uSpread.x / uSpread.z + 0.5;
    if (x < 0.0 || x > 1.0 || y < 0.0 || y > 1.0) return 0.0;
    vec2 size = vec2(uSpread.z, uSpread.w);
    return textureGrad(uLetters, vec2(x, y), dx / size, dy / size).a;
  }
`

type Uniforms = Record<'uLetters' | 'uInk' | 'uStretch' | 'uCourse' | 'uSpread' | 'uKind' | 'uAll', { value: unknown }>

/** Makes a surface that can have words on it. */
export function takesWords(material: MeshPhysicalMaterial) {
  const uniforms: Uniforms = {
    uLetters: { value: null },
    uInk: { value: new Color() },
    uStretch: { value: new Vector3() },
    uCourse: { value: new Vector4() },
    uSpread: { value: new Vector4() },
    uKind: { value: 0 },
    uAll: { value: false },
  }
  material.userData.words = uniforms
  material.customProgramCacheKey = () => `words ${material.emissiveIntensity}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nvarying vec3 vSide;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;\nvSide = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float inked = inkHere();
        diffuseColor = mix(diffuseColor, vec4(uInk, 1.0), inked);`,
      )
      // Ink on metal is not metal.
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - inked;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance = mix(totalEmissiveRadiance, uInk * ${material.emissiveIntensity.toFixed(2)}, inked);`,
      )
  }
  return material
}

type Size = { wide: number; tall: number; deep: number }

/** Puts these words on it, the way they are written in this element. */
export function write(material: MeshPhysicalMaterial, shape: SolidShape, size: Size, wrap: Wrap, element: HTMLElement) {
  const { fontStyle, fontWeight, fontFamily, color } = getComputedStyle(element)
  const letters = lettersOf(element.textContent ?? '', `${fontStyle} ${fontWeight}`, fontFamily)
  const course = courseOf(shape, size, wrap.way === 'all' ? 0 : wrap.high)
  const { letter, every, at } = spread(course, wrap, letters.long, GAP)
  const words = material.userData.words as Uniforms
  const stretched = course.kind !== 'own' && !['bar', 'pill', 'cube'].includes(shape)
  words.uLetters.value = letters.texture
  ;(words.uInk.value as Color).setStyle(color)
  ;(words.uStretch.value as Vector3).set(stretched ? size.wide : 1, stretched ? size.tall : 1, stretched ? size.deep : 1)
  ;(words.uCourse.value as Vector4).set(course.wide, course.deep, course.radius, course.way)
  ;(words.uSpread.value as Vector4).set(every, at, letters.wide * letter, letters.tall * letter)
  words.uKind.value = KINDS[course.kind]
  words.uAll.value = wrap.way === 'all'
}

// --- Letters ---

const GAP = 0.7 // between one and the next, in letters
const EDGE = 0.12 // empty, so that nothing is cut off
const SHARP = 144 // px for each letter
const WIDEST = 4096 // px

/** Sizes are for letters of size 1. */
type Letters = { texture: CanvasTexture; long: number; wide: number; tall: number }
const known = new Map<string, Letters>()

const fontFor = (style: string, family: string, size: number) => `${style} ${size}px ${family}`

function lettersOf(text: string, style: string, family: string): Letters {
  const isHere = document.fonts.check(fontFor(style, family, 20), text)
  const name = [text, style, family, isHere].join('|')
  let letters = known.get(name)
  if (!letters) {
    // While you type there are new ones every time.
    if (known.size > 30) forgetLetters()
    known.set(name, (letters = drawLetters(text, style, family)))
  }
  return letters
}

function drawLetters(text: string, style: string, family: string): Letters {
  const canvas = document.createElement('canvas')
  const pen = canvas.getContext('2d')!
  pen.font = fontFor(style, family, 100)
  const box = pen.measureText(text)
  const [before, after] = [Math.max(0, box.actualBoundingBoxLeft) / 100, Math.max(box.width, box.actualBoundingBoxRight) / 100]
  const long = Math.max(0.3, before + after)
  // The middle of a capital is the middle of the row. What hangs below it needs room too.
  const middle = pen.measureText('H').actualBoundingBoxAscent / 200
  const reach = Math.max(0.55, box.actualBoundingBoxAscent / 100 - middle, box.actualBoundingBoxDescent / 100 + middle)
  const [wide, tall] = [long + EDGE * 2, reach * 2 + EDGE]
  const size = Math.min(SHARP, WIDEST / wide)
  canvas.width = Math.ceil(wide * size)
  canvas.height = Math.ceil(tall * size)
  pen.font = fontFor(style, family, size)
  pen.fillStyle = '#fff'
  pen.fillText(text, (EDGE + before) * size, (tall / 2 + middle) * size)
  const texture = new CanvasTexture(canvas)
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 8
  return { texture, long, wide, tall }
}

export function forgetLetters() {
  for (const { texture } of known.values()) texture.dispose()
  known.clear()
}

const asked = new Set<string>()

/** A font only loads once it is seen, and these letters are drawn out of sight. */
export function fetchLetters(element: HTMLElement, done: () => void) {
  const { fontStyle, fontWeight, fontFamily } = getComputedStyle(element)
  const font = fontFor(`${fontStyle} ${fontWeight}`, fontFamily, 20)
  const text = element.textContent ?? ''
  if (document.fonts.check(font, text) || asked.has(font + text)) return
  asked.add(font + text)
  document.fonts.load(font, text).then(done, () => {})
}

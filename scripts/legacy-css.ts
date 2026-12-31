import { Features, transform } from "lightningcss"
import type { Plugin } from "vite"

export function flattenCssLayers(css: string): string {
  let output = ""
  let index = 0

  while (index < css.length) {
    const layerIndex = css.indexOf("@layer", index)
    if (layerIndex === -1) {
      output += css.slice(index)
      break
    }

    output += css.slice(index, layerIndex)
    const afterKeyword = skipWhitespace(css, layerIndex + 6)
    const blockStart = findLayerBoundary(css, afterKeyword)

    if (blockStart === -1) {
      output += css.slice(layerIndex)
      break
    }

    if (css[blockStart] === ";") {
      index = blockStart + 1
      continue
    }

    const blockEnd = findMatchingBrace(css, blockStart)
    output += flattenCssLayers(css.slice(blockStart + 1, blockEnd))
    index = blockEnd + 1
  }

  return output
}

export function addOklchFallbacks(css: string): string {
  return css.replace(
    /(--[\w-]+|background(?:-color)?|color|border-color|outline-color|fill|stroke)\s*:\s*(oklch\([^)]+\))/gi,
    (_match, property: string, value: string) =>
      `${property}:${oklchToCssColor(value)};${property}:${value}`,
  )
}

export function addViewportFallbacks(css: string): string {
  return css
    .replace(/(?<![\w-])height:100svh/g, "height:100vh;height:100svh")
    .replace(/(?<![\w-])min-height:100svh/g, "min-height:100vh;min-height:100svh")
}

export function rewriteLegacyCss(css: string): string {
  return css
    .replace(/:is\(\.dark \*\)/g, "")
    .replace(/padding-inline:([^;}{]+)/g, "padding-left:$1;padding-right:$1")
    .replace(/padding-block:([^;}{]+)/g, "padding-top:$1;padding-bottom:$1")
    .replace(/margin-inline:([^;}{]+)/g, "margin-left:$1;margin-right:$1")
    .replace(/margin-block-start:([^;}{]+)/g, "margin-top:$1")
    .replace(/margin-block-end:([^;}{]+)/g, "margin-bottom:$1")
    .replace(/margin-block:([^;}{]+)/g, "margin-top:$1;margin-bottom:$1")
}

export function transformLegacyCss(css: string): string {
  const flattened = flattenCssLayers(css)
  const lowered = transform({
    filename: "legacy.css",
    code: Buffer.from(flattened),
    minify: true,
    targets: {
      chrome: 63 << 16,
      safari: (11 << 16) | (1 << 8),
      ios_saf: (11 << 16) | (1 << 8),
    },
    include: Features.LogicalProperties | Features.MediaRangeSyntax,
    exclude: Features.Colors,
  })

  return `${legacyBaseCss()}${addViewportFallbacks(addOklchFallbacks(rewriteLegacyCss(lowered.code.toString())))}`
}

export function legacyCssFallback(): Plugin {
  return {
    name: "legacy-css-fallback",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === "asset" && file.fileName.endsWith(".css")) {
          const source = typeof file.source === "string" ? file.source : Buffer.from(file.source).toString()
          file.source = transformLegacyCss(source)
        }
      }
    },
  }
}

function legacyBaseCss(): string {
  return [
    "html,body{background:#18131A;color:#F3EDE4}",
    "body{margin:0}",
    "#root{min-height:100vh}",
    "a{color:inherit}",
  ].join("")
}

function skipWhitespace(css: string, index: number): number {
  while (index < css.length && /\s/.test(css[index] ?? "")) {
    index += 1
  }
  return index
}

function findLayerBoundary(css: string, index: number): number {
  while (index < css.length) {
    const char = css[index]
    if (char === "{" || char === ";") {
      return index
    }
    index += 1
  }
  return -1
}

function findMatchingBrace(css: string, openIndex: number): number {
  let depth = 0
  for (let index = openIndex; index < css.length; index += 1) {
    const char = css[index]
    if (char === "{") {
      depth += 1
    } else if (char === "}") {
      depth -= 1
      if (depth === 0) {
        return index
      }
    }
  }
  throw new Error("Unbalanced @layer block in built CSS")
}

function oklchToCssColor(value: string): string {
  const match = value.match(
    /oklch\(\s*([0-9.]+%?)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+%?))?\s*\)/i,
  )
  if (!match) {
    return value
  }

  const lightness = parseUnit(match[1], 1)
  const chroma = Number(match[2])
  const hue = Number(match[3])
  const alpha = match[4] === undefined ? 1 : parseUnit(match[4], 1)
  const [red, green, blue] = oklchToSrgb(lightness, chroma, hue)

  if (alpha < 1) {
    return `rgba(${red},${green},${blue},${roundAlpha(alpha)})`
  }
  return `rgb(${red},${green},${blue})`
}

function parseUnit(value: string, percentScale: number): number {
  if (value.endsWith("%")) {
    return (Number(value.slice(0, -1)) / 100) * percentScale
  }
  return Number(value)
}

function roundAlpha(value: number): string {
  return String(Math.round(value * 1000) / 1000)
}

function oklchToSrgb(lightness: number, chroma: number, hue: number): [number, number, number] {
  const hueRadians = (hue * Math.PI) / 180
  const a = chroma * Math.cos(hueRadians)
  const b = chroma * Math.sin(hueRadians)
  const l_ = lightness + 0.3963377774 * a + 0.2158037573 * b
  const m_ = lightness - 0.1055613458 * a - 0.0638541728 * b
  const s_ = lightness - 0.0894841775 * a - 1.291485548 * b
  const l = l_ ** 3
  const m = m_ ** 3
  const s = s_ ** 3
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  return [toByte(r), toByte(g), toByte(blue)]
}

function toByte(channel: number): number {
  const clipped = Math.min(1, Math.max(0, channel))
  const srgb = clipped <= 0.0031308 ? 12.92 * clipped : 1.055 * clipped ** (1 / 2.4) - 0.055
  return Math.round(srgb * 255)
}

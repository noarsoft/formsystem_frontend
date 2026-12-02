import type { CSSProperties } from 'react'

export const STYLE_COLOR_TOKENS = [
  '--color-primary', '--color-secondary', '--color-tertiary',
  '--color-text-strong', '--color-text-base', '--color-text-muted', '--color-text-inverse',
  '--color-surface', '--color-surface-variant', '--color-outline', '--color-outline-variant',
  '--color-link', '--color-link-visited',
  '--color-success', '--color-warning', '--color-error', '--color-info',
  '--color-red-base', '--color-orange-base', '--color-amber-base', '--color-yellow-base',
  '--color-lime-base', '--color-green-base', '--color-teal-base', '--color-cyan-base',
  '--color-blue-base', '--color-indigo-base', '--color-purple-base', '--color-pink-base',
  '--color-brown-base', '--color-gray-base',
] as const

export interface ComponentStyle {
  padding?: CSSProperties['padding']
  margin?: CSSProperties['margin']
  font_size?: CSSProperties['fontSize']
  front_size?: CSSProperties['fontSize']
  color?: CSSProperties['color']
  border?: CSSProperties['border']
  boarder?: CSSProperties['border']
}

type Rgb = [number, number, number]

let cachedThemeSignature = ''
let cachedTokens: [string, Rgb][] = []

function parseRgb(value: string): Rgb | undefined {
  const hex = value.match(/^#([0-9a-f]{3,8})$/i)?.[1]
  if (hex && [3, 4, 6, 8].includes(hex.length)) {
    const expanded = hex.length <= 4
      ? [...hex].slice(0, 3).map((channel) => channel + channel)
      : [hex.slice(0, 2), hex.slice(2, 4), hex.slice(4, 6)]
    return [
      Number.parseInt(expanded[0], 16),
      Number.parseInt(expanded[1], 16),
      Number.parseInt(expanded[2], 16),
    ]
  }
  const channels = value.match(/rgba?\(([^)]+)\)/i)?.[1].split(',').slice(0, 3).map(Number)
  return channels?.length === 3 && channels.every(Number.isFinite)
    ? [channels[0], channels[1], channels[2]]
    : undefined
}

function readRgb(value: string): Rgb | undefined {
  const parsed = parseRgb(value)
  if (parsed || typeof document === 'undefined' || !document.body) return parsed
  const probe = document.createElement('span')
  probe.style.color = value
  if (!probe.style.color) return undefined
  document.body.append(probe)
  const resolved = getComputedStyle(probe).color
  probe.remove()
  return parseRgb(resolved)
}

function colorTokens(): [string, Rgb][] {
  if (typeof document === 'undefined') return []
  const root = getComputedStyle(document.documentElement)
  const values = STYLE_COLOR_TOKENS.map((name) => [name, root.getPropertyValue(name).trim()] as const)
  const signature = values.map(([, value]) => value).join('|')
  if (signature !== cachedThemeSignature) {
    cachedThemeSignature = signature
    cachedTokens = values.flatMap(([name, value]) => {
      const rgb = readRgb(value)
      return rgb ? [[name, rgb]] : []
    })
  }
  return cachedTokens
}

export function resolveColorToken(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || value.trim() === '') return ''
  const input = value.trim()
  const existingToken = input.match(/^var\(\s*(--color-[\w-]+)\s*\)$/)?.[1] ?? input
  if (existingToken.startsWith('--color-') && colorTokens().some(([name]) => name === existingToken)) {
    return `var(${existingToken})`
  }

  const rgb = readRgb(input)
  if (!rgb) return `var(${fallback})`
  const nearest = colorTokens().reduce<{ name: string, distance: number } | undefined>((best, [name, candidate]) => {
    const distance = rgb.reduce((sum, channel, index) => sum + (channel - candidate[index]) ** 2, 0)
    return !best || distance < best.distance ? { name, distance } : best
  }, undefined)
  return `var(${nearest?.name ?? fallback})`
}

function parseBorder(value: string) {
  if (typeof document === 'undefined') return undefined
  const probe = document.createElement('span')
  probe.style.border = value
  if (!probe.style.border) return undefined
  return {
    width: probe.style.borderTopWidth || '1px',
    style: probe.style.borderTopStyle || 'solid',
    color: probe.style.borderTopColor || probe.style.borderColor || 'currentColor',
  }
}

export function resolveBorderColorToken(value: unknown): string {
  const parsed = typeof value === 'string' ? parseBorder(value) : undefined
  return resolveColorToken(parsed?.color, '--color-outline-variant')
}

function normalizeBorder(value: unknown): CSSProperties['border'] {
  if (typeof value !== 'string' || value.trim() === '') return undefined
  const parsed = parseBorder(value)
  if (!parsed) return `1px solid var(--color-outline-variant)`
  const color = resolveColorToken(parsed.color, '--color-outline-variant')
  return `${parsed.width} ${parsed.style} ${color}`
}

function normalizeColor(value: unknown): CSSProperties['color'] {
  if (typeof value !== 'string' || value.trim() === '') return undefined
  return resolveColorToken(value, '--color-text-base')
}

export function borderWithColorToken(value: unknown, token: string): string {
  const parsed = typeof value === 'string' ? parseBorder(value) : undefined
  return `${parsed?.width ?? '1px'} ${parsed?.style ?? 'solid'} ${token}`
}

export function componentStyle(style: ComponentStyle = {}): CSSProperties {
  return {
    padding: style.padding,
    margin: style.margin,
    fontSize: style.font_size ?? style.front_size,
    color: normalizeColor(style.color),
    border: normalizeBorder(style.border ?? style.boarder),
  }
}

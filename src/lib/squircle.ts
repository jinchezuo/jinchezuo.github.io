export type SquirclePathOptions = {
  width: number
  height: number
  radius: number
  cornerSmoothing?: number
}

const DEFAULT_SMOOTHING = 0.6
const TRANSITION_FACTOR = 1.528

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/**
 * Piecewise cubic Bézier squircle. Straight edges stay flat; curvature
 * ramps in over ~1.528× radius, matching Apple/Figma smoothing at 0.6.
 */
export function squirclePath({
  width,
  height,
  radius,
  cornerSmoothing = DEFAULT_SMOOTHING,
}: SquirclePathOptions) {
  const w = Math.max(0, width)
  const h = Math.max(0, height)
  const maxRadius = Math.min(w, h) / 2
  const r = clamp(radius, 0, maxRadius)
  if (w === 0 || h === 0) return ""
  if (r <= 0.5) {
    return `M 0 0 H ${w} V ${h} H 0 Z`
  }

  const smoothing = clamp(cornerSmoothing, 0, 1)
  const p = Math.min(TRANSITION_FACTOR * r * (0.7 + 0.3 * (smoothing / 0.6)), w / 2, h / 2)
  const handle = r * (0.28 + 0.22 * smoothing)

  const top = p
  const right = w - p
  const bottom = h - p
  const left = p

  return [
    `M ${top} 0`,
    `L ${right} 0`,
    `C ${w - handle} 0 ${w} ${handle} ${w} ${top}`,
    `L ${w} ${bottom}`,
    `C ${w} ${h - handle} ${w - handle} ${h} ${right} ${h}`,
    `L ${left} ${h}`,
    `C ${handle} ${h} 0 ${h - handle} 0 ${bottom}`,
    `L 0 ${top}`,
    `C 0 ${handle} ${handle} 0 ${top} 0`,
    "Z",
  ].join(" ")
}

export function supportsCornerShapeSquircle() {
  if (typeof CSS === "undefined" || !CSS.supports) return false
  return CSS.supports("corner-shape", "squircle")
}

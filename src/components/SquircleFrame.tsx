import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"
import { squirclePath } from "@/lib/squircle"

type SquircleFrameProps = {
  radius?: number
  cornerSmoothing?: number
  padding?: number
  borderColor?: string
  borderWidth?: number
  className?: string
  shadow?: string
  children: ReactNode
}

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      setSize({
        w: Math.max(1, rect.width),
        h: Math.max(1, rect.height),
      })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return { ref, size }
}

function insetSquirclePath(
  width: number,
  height: number,
  radius: number,
  cornerSmoothing: number,
  inset: number
) {
  return squirclePath({
    width: Math.max(1, width - inset * 2),
    height: Math.max(1, height - inset * 2),
    radius: Math.max(0, radius - inset),
    cornerSmoothing,
  })
}

export function SquircleFrame({
  radius = 24,
  cornerSmoothing = 0.6,
  padding = 0,
  borderColor = "rgba(255,255,255,0.42)",
  borderWidth = 1,
  className,
  shadow = "0 18px 40px rgba(8, 18, 32, 0.28)",
  children,
}: SquircleFrameProps) {
  const { ref: wrapRef, size } = useElementSize<HTMLDivElement>()
  const clipId = useId().replace(/:/g, "")
  const innerRadius = Math.max(0, radius - padding)
  const outerPath = squirclePath({
    width: size.w,
    height: size.h,
    radius,
    cornerSmoothing,
  })
  const innerW = Math.max(1, size.w - padding * 2)
  const innerH = Math.max(1, size.h - padding * 2)
  const innerPath = squirclePath({
    width: innerW,
    height: innerH,
    radius: innerRadius,
    cornerSmoothing,
  })
  const strokeInset = borderWidth / 2
  const strokePath = insetSquirclePath(
    size.w,
    size.h,
    radius,
    cornerSmoothing,
    strokeInset
  )
  const ready = size.w > 1 && size.h > 1 && outerPath.length > 0

  const frameStyle: CSSProperties = {
    position: "relative",
    overflow: "hidden",
    aspectRatio: "1 / 1",
    padding,
    filter: `drop-shadow(${shadow})`,
    clipPath: ready ? `url(#${clipId}-outer)` : undefined,
  }

  return (
    <div
      ref={wrapRef}
      className={className}
      style={frameStyle}
      data-squircle="frame"
    >
      {ready ? (
        <svg width="0" height="0" aria-hidden="true" className="absolute">
          <defs>
            <clipPath id={`${clipId}-outer`} clipPathUnits="userSpaceOnUse">
              <path d={outerPath} />
            </clipPath>
            <clipPath id={`${clipId}-inner`} clipPathUnits="userSpaceOnUse">
              <path d={innerPath} />
            </clipPath>
          </defs>
        </svg>
      ) : null}
      <div
        className="relative h-full w-full overflow-hidden"
        style={ready ? { clipPath: `url(#${clipId}-inner)` } : undefined}
      >
        {children}
      </div>
      {ready ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 ${size.w} ${size.h}`}
          aria-hidden="true"
        >
          <path
            d={strokePath}
            fill="none"
            stroke={borderColor}
            strokeWidth={borderWidth}
            transform={`translate(${strokeInset} ${strokeInset})`}
          />
        </svg>
      ) : null}
    </div>
  )
}

type SquircleImageProps = {
  src: string
  alt: string
  radius?: number
  cornerSmoothing?: number
  borderColor?: string
  borderWidth?: number
  className?: string
  imgClassName?: string
}

export function SquircleImage({
  src,
  alt,
  radius = 20,
  cornerSmoothing = 0.6,
  borderColor = "rgba(255,255,255,0.5)",
  borderWidth = 1,
  className,
  imgClassName,
}: SquircleImageProps) {
  const { ref: wrapRef, size } = useElementSize<HTMLElement>()
  const clipId = useId().replace(/:/g, "")
  const path = squirclePath({
    width: size.w,
    height: size.h,
    radius,
    cornerSmoothing,
  })
  const strokeInset = borderWidth / 2
  const strokePath = insetSquirclePath(
    size.w,
    size.h,
    radius,
    cornerSmoothing,
    strokeInset
  )
  const ready = size.w > 1 && size.h > 1 && path.length > 0

  return (
    <figure
      ref={wrapRef}
      className={className}
      data-squircle="image"
      style={{
        position: "relative",
        margin: 0,
        overflow: "hidden",
        aspectRatio: "1 / 1",
        clipPath: ready ? `url(#${clipId})` : undefined,
        filter: "drop-shadow(0 10px 24px rgba(8, 18, 32, 0.24))",
      }}
    >
      {ready ? (
        <svg width="0" height="0" aria-hidden="true" className="absolute">
          <defs>
            <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
              <path d={path} />
            </clipPath>
          </defs>
        </svg>
      ) : null}
      <img
        src={src}
        alt={alt}
        className={imgClassName}
        draggable={false}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: "block",
          clipPath: ready ? `url(#${clipId})` : undefined,
        }}
      />
      {ready ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 ${size.w} ${size.h}`}
          aria-hidden="true"
        >
          <path
            d={strokePath}
            fill="none"
            stroke={borderColor}
            strokeWidth={borderWidth}
            transform={`translate(${strokeInset} ${strokeInset})`}
          />
        </svg>
      ) : null}
    </figure>
  )
}

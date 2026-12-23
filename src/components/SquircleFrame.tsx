import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"
import { squirclePath, supportsCornerShapeSquircle } from "@/lib/squircle"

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
  const wrapRef = useRef<HTMLDivElement>(null)
  const clipId = useId().replace(/:/g, "")
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [nativeSquircle, setNativeSquircle] = useState(false)

  useEffect(() => {
    setNativeSquircle(supportsCornerShapeSquircle())
  }, [])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      setSize({
        w: Math.max(1, Math.round(rect.width)),
        h: Math.max(1, Math.round(rect.height)),
      })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const innerRadius = Math.max(0, radius - padding)
  const path = squirclePath({
    width: size.w,
    height: size.h,
    radius,
    cornerSmoothing,
  })
  const innerPath = squirclePath({
    width: Math.max(1, size.w - padding * 2),
    height: Math.max(1, size.h - padding * 2),
    radius: innerRadius,
    cornerSmoothing,
  })

  const fallbackRadius = `${radius}px`
  const nativeRadius = `${radius * 1.6}px`
  const useClip = !nativeSquircle && path.length > 0

  const frameStyle: CSSProperties = {
    borderRadius: fallbackRadius,
    padding,
    filter: `drop-shadow(${shadow})`,
  }

  if (nativeSquircle) {
    Object.assign(frameStyle, {
      borderRadius: nativeRadius,
      cornerShape: "squircle",
    } as CSSProperties)
  } else if (useClip) {
    frameStyle.clipPath = `url(#${clipId}-outer)`
    frameStyle.borderRadius = fallbackRadius
  }

  return (
    <div
      ref={wrapRef}
      className={className}
      style={{ position: "relative", ...frameStyle }}
      data-squircle="frame"
    >
      {useClip ? (
        <svg width="0" height="0" aria-hidden="true" className="absolute">
          <defs>
            <clipPath id={`${clipId}-outer`} clipPathUnits="userSpaceOnUse">
              <path d={path} />
            </clipPath>
            <clipPath id={`${clipId}-inner`} clipPathUnits="userSpaceOnUse">
              <path d={innerPath} />
            </clipPath>
          </defs>
        </svg>
      ) : null}
      <div
        className="relative h-full w-full overflow-hidden"
        style={
          nativeSquircle
            ? ({
                borderRadius: `${innerRadius * 1.6}px`,
                cornerShape: "squircle",
              } as CSSProperties)
            : useClip
              ? { clipPath: `url(#${clipId}-inner)` }
              : { borderRadius: `${innerRadius}px` }
        }
      >
        {children}
      </div>
      {path ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
          aria-hidden="true"
        >
          <path
            d={path}
            fill="none"
            stroke={borderColor}
            strokeWidth={borderWidth}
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
  const wrapRef = useRef<HTMLElement>(null)
  const clipId = useId().replace(/:/g, "")
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [nativeSquircle, setNativeSquircle] = useState(false)

  useEffect(() => {
    setNativeSquircle(supportsCornerShapeSquircle())
  }, [])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      setSize({
        w: Math.max(1, Math.round(rect.width)),
        h: Math.max(1, Math.round(rect.height)),
      })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const path = squirclePath({
    width: size.w,
    height: size.h,
    radius,
    cornerSmoothing,
  })
  const useClip = !nativeSquircle && path.length > 0
  const fallbackRadius = `${radius}px`

  return (
    <figure
      ref={wrapRef}
      className={className}
      data-squircle="image"
      style={{
        position: "relative",
        margin: 0,
        borderRadius: nativeSquircle ? `${radius * 1.6}px` : fallbackRadius,
        ...(nativeSquircle ? ({ cornerShape: "squircle" } as CSSProperties) : null),
        ...(useClip ? { clipPath: `url(#${clipId})` } : null),
        filter: "drop-shadow(0 10px 24px rgba(8, 18, 32, 0.24))",
      }}
    >
      {useClip ? (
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
        }}
      />
      {path ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
          aria-hidden="true"
        >
          <path
            d={path}
            fill="none"
            stroke={borderColor}
            strokeWidth={borderWidth}
          />
        </svg>
      ) : null}
    </figure>
  )
}

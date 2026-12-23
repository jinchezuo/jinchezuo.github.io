import { useEffect, useRef, useState } from "react"
import { createLake, type LakeHandle } from "@/lib/lake"

type LakeBackgroundProps = {
  src: string
  reducedMotion: boolean
}

export function LakeBackground({ src, reducedMotion }: LakeBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lakeRef = useRef<LakeHandle | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (reducedMotion) return
    const canvas = canvasRef.current
    if (!canvas) return
    try {
      lakeRef.current = createLake(canvas, src)
    } catch {
      setFailed(true)
      return
    }

    const onMove = (event: PointerEvent) => {
      lakeRef.current?.injectMoveAtClient(event.clientX, event.clientY, 0.16)
    }
    const onDown = (event: PointerEvent) => {
      lakeRef.current?.injectAtClient(event.clientX, event.clientY, 0.46)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerdown", onDown)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onDown)
      lakeRef.current?.destroy()
      lakeRef.current = null
    }
  }, [src, reducedMotion])

  if (reducedMotion || failed) {
    return (
      <img
        src={src}
        alt=""
        className="lake-fallback"
        aria-hidden="true"
      />
    )
  }

  return (
    <canvas
      ref={canvasRef}
      className="lake-canvas"
      aria-hidden="true"
    />
  )
}

export function injectPortraitRipple(target: HTMLElement) {
  const rect = target.getBoundingClientRect()
  const event = new PointerEvent("pointerdown", {
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
    bubbles: true,
  })
  window.dispatchEvent(event)
}

import { useCallback, useEffect, useRef, useState } from "react"

export const PAGES = [
  "home",
  "projects",
  "experience",
  "education",
  "contact",
] as const
export type PageId = (typeof PAGES)[number]

const HASH_TO_PAGE: Record<string, PageId> = {
  "": "home",
  "#": "home",
  "#top": "home",
  "#home": "home",
  "#projects": "projects",
  "#experience": "experience",
  "#education": "education",
  "#education-skills": "education",
  "#skills": "education",
  "#contact": "contact",
}

const PAGE_TO_HASH: Record<PageId, string> = {
  home: "#home",
  projects: "#projects",
  experience: "#experience",
  education: "#education-skills",
  contact: "#contact",
}

const WHEEL_THRESHOLD = 80
const TOUCH_THRESHOLD = 56
const COOLDOWN_MS = 540
const EDGE_PX = 2

function pageFromHash(hash: string): PageId {
  return HASH_TO_PAGE[hash] ?? "home"
}

function atTop(el: HTMLElement | null) {
  return !el || el.scrollTop <= EDGE_PX
}

function atBottom(el: HTMLElement | null) {
  if (!el) return true
  return el.scrollTop + el.clientHeight >= el.scrollHeight - EDGE_PX
}

export function usePagePager(reducedMotion: boolean) {
  const [page, setPage] = useState<PageId>(() =>
    typeof window === "undefined" ? "home" : pageFromHash(window.location.hash)
  )
  const pageRef = useRef(page)
  const lockUntil = useRef(0)
  const wheelAcc = useRef(0)
  const touchStartY = useRef<number | null>(null)
  const scrollers = useRef<Partial<Record<PageId, HTMLElement | null>>>({})

  pageRef.current = page

  const setScroller = useCallback((id: PageId, node: HTMLElement | null) => {
    scrollers.current[id] = node
  }, [])

  const goTo = useCallback((next: PageId, syncHash = true) => {
    const current = pageRef.current
    if (next === current) {
      const scroller = scrollers.current[next]
      if (scroller) scroller.scrollTop = 0
      return
    }
    setPage(next)
    if (syncHash) {
      const hash = PAGE_TO_HASH[next]
      if (window.location.hash !== hash) {
        window.history.pushState({ page: next }, "", hash)
      }
    }
  }, [])

  const step = useCallback(
    (direction: 1 | -1) => {
      const now = performance.now()
      if (now < lockUntil.current) return false
      const index = PAGES.indexOf(pageRef.current)
      const nextIndex = index + direction
      if (nextIndex < 0 || nextIndex >= PAGES.length) return false
      lockUntil.current = now + (reducedMotion ? 180 : COOLDOWN_MS)
      wheelAcc.current = 0
      goTo(PAGES[nextIndex])
      return true
    },
    [goTo, reducedMotion]
  )

  useEffect(() => {
    const scroller = scrollers.current[page]
    if (scroller) scroller.scrollTop = 0
  }, [page])

  useEffect(() => {
    const onHash = () => {
      goTo(pageFromHash(window.location.hash), false)
    }
    window.addEventListener("hashchange", onHash)
    window.addEventListener("popstate", onHash)
    if (!window.location.hash) {
      window.history.replaceState({ page: "home" }, "", "#home")
    }
    return () => {
      window.removeEventListener("hashchange", onHash)
      window.removeEventListener("popstate", onHash)
    }
  }, [goTo])

  useEffect(() => {
    const currentScroller = () => scrollers.current[pageRef.current] ?? null

    const chatScroller = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return null
      const node = target.closest(".chat-messages")
      return node instanceof HTMLElement ? node : null
    }

    const chatCanScroll = (node: HTMLElement | null) =>
      !!node && node.scrollHeight > node.clientHeight + 1

    const onWheel = (event: WheelEvent) => {
      const chat = chatScroller(event.target)
      if (chatCanScroll(chat)) {
        return
      }
      const scroller = currentScroller()
      const goingDown = event.deltaY > 0
      if (goingDown && !atBottom(scroller)) {
        wheelAcc.current = 0
        return
      }
      if (!goingDown && !atTop(scroller)) {
        wheelAcc.current = 0
        return
      }
      event.preventDefault()
      const now = performance.now()
      if (now < lockUntil.current) return
      if (wheelAcc.current !== 0 && Math.sign(wheelAcc.current) !== Math.sign(event.deltaY)) {
        wheelAcc.current = 0
      }
      wheelAcc.current += event.deltaY
      if (Math.abs(wheelAcc.current) < WHEEL_THRESHOLD) return
      step(wheelAcc.current > 0 ? 1 : -1)
    }

    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return
      }
      const scroller = currentScroller()
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        if (!atBottom(scroller)) return
        event.preventDefault()
        step(1)
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        if (!atTop(scroller)) return
        event.preventDefault()
        step(-1)
      }
    }

    const touchChat = { current: null as HTMLElement | null }

    const onTouchStart = (event: TouchEvent) => {
      touchStartY.current = event.touches[0]?.clientY ?? null
      touchChat.current = chatScroller(event.target)
    }

    const onTouchMove = (event: TouchEvent) => {
      if (chatCanScroll(touchChat.current)) {
        event.stopPropagation()
      }
    }

    const onTouchEnd = (event: TouchEvent) => {
      const start = touchStartY.current
      const chat = touchChat.current
      touchStartY.current = null
      touchChat.current = null
      if (start == null) return
      if (chatCanScroll(chat)) return
      const end = event.changedTouches[0]?.clientY
      if (end == null) return
      const delta = start - end
      if (Math.abs(delta) < TOUCH_THRESHOLD) return
      const scroller = currentScroller()
      if (delta > 0 && !atBottom(scroller)) return
      if (delta < 0 && !atTop(scroller)) return
      step(delta > 0 ? 1 : -1)
    }

    window.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("keydown", onKey)
    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchmove", onTouchMove, { passive: true })
    window.addEventListener("touchend", onTouchEnd, { passive: true })
    return () => {
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("touchstart", onTouchStart)
      window.removeEventListener("touchmove", onTouchMove)
      window.removeEventListener("touchend", onTouchEnd)
    }
  }, [step])

  return { page, goTo, setScroller }
}

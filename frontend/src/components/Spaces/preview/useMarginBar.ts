import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'

export function useMarginBar(
  textRef: RefObject<HTMLElement | null>,
  barRef: RefObject<HTMLElement | null>,
  key: unknown
) {
  useLayoutEffect(() => {
    const text = textRef.current
    const bar = barRef.current
    if (!text || !bar) return
    const place = () => {
      const lines = [...(text.querySelector('[data-current]')?.getClientRects() ?? [])]
      if (lines.length === 0) {
        bar.style.opacity = '0'
        return
      }
      const leading = (parseFloat(getComputedStyle(text).lineHeight) - lines[0].height) / 2 || 0
      const origin = text.getBoundingClientRect().top
      bar.style.top = `${lines[0].top - origin - leading}px`
      bar.style.height = `${lines[lines.length - 1].bottom - lines[0].top + 2 * leading}px`
      bar.style.opacity = '1'
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(text)
    return () => observer.disconnect()
  }, [textRef, barRef, key])
}

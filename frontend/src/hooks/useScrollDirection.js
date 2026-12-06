import { useState, useRef, useEffect } from 'react'
import { useScroll, useMotionValueEvent } from 'motion/react'

export const SCROLL_STATES = {
    IDLE: 'SCROLL_IDLE',
    DOWN: 'SCROLLING_DOWN',
    UP: 'SCROLLING_UP',
}

/**
 * Tracks scroll direction (SCROLL_IDLE | SCROLLING_DOWN | SCROLLING_UP)
 * without triggering per-pixel React re-renders.
 */
export function useScrollDirection() {
    const { scrollY, scrollYProgress } = useScroll()
    const [direction, setDirection] = useState(SCROLL_STATES.IDLE)
    const prevYRef = useRef(0)
    const idleTimerRef = useRef(null)

    useEffect(() => () => {
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
    }, [])

    useMotionValueEvent(scrollY, 'change', (latest) => {
        const prev = prevYRef.current
        const delta = latest - prev
        prevYRef.current = latest

        if (Math.abs(delta) < 1.5) return

        const nextDir = delta > 0 ? SCROLL_STATES.DOWN : SCROLL_STATES.UP
        setDirection((cur) => (cur === nextDir ? cur : nextDir))

        if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
        idleTimerRef.current = setTimeout(() => {
            setDirection(SCROLL_STATES.IDLE)
        }, 150)
    })

    return { direction, scrollY, scrollYProgress }
}

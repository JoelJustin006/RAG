import { useRef } from 'react'
import { motion, useScroll, useTransform, useSpring, useReducedMotion } from 'motion/react'

/**
 * Bidirectional scroll-driven reveal & reverse-exit wrapper.
 * - Scrolling DOWN: progressively fades in, rises into place, and scales to 1.
 * - Scrolling UP: smoothly reverses opacity, vertical offset, and scale.
 * - Scrolling DOWN again: replays naturally every time.
 */
export default function ScrollReveal({
    children,
    className = '',
    delay = 0,
    yOffset = 32,
    initialScale = 0.96,
}) {
    const ref = useRef(null)
    const prefersReduced = useReducedMotion()

    const { scrollYProgress } = useScroll({
        target: ref,
        offset: ['start 0.96', 'end 0.06'],
    })

    const smoothProgress = useSpring(scrollYProgress, {
        stiffness: 280,
        damping: 32,
        mass: 0.3,
    })

    // Stagger entry slightly based on delay (0..320ms -> 0..0.08 progress shift)
    const stagger = Math.min(0.08, (delay / 1000) * 0.25)
    const enterEnd = 0.24 + stagger

    const opacity = useTransform(
        smoothProgress,
        [0, stagger, enterEnd, 0.84, 1],
        [0, 0, 1, 1, 0.18]
    )
    const y = useTransform(
        smoothProgress,
        [0, stagger, enterEnd, 0.84, 1],
        [yOffset, yOffset, 0, 0, -Math.round(yOffset * 0.45)]
    )
    const scale = useTransform(
        smoothProgress,
        [0, stagger, enterEnd, 0.84, 1],
        [initialScale, initialScale, 1, 1, 0.98]
    )

    if (prefersReduced) {
        return <div className={className}>{children}</div>
    }

    return (
        <div ref={ref} className={className}>
            <motion.div
                style={{ opacity, y, scale, willChange: 'transform, opacity' }}
                className="h-full"
            >
                {children}
            </motion.div>
        </div>
    )
}

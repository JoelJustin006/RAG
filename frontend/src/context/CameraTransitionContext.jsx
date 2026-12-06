import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import {
    TRANSITION_STATES,
    TRANSITION_VIDEO_PATH,
    probeTransitionVideo,
} from '../config/transitionMedia'

const CameraTransitionContext = createContext(null)

function sanitizeClone(node) {
    if (node.nodeType !== 1) return
    if (node.hasAttribute('id')) node.removeAttribute('id')
    if (node.classList && node.classList.contains('motion-cinematic-enter')) {
        node.classList.remove('motion-cinematic-enter')
    }
    if (node.style && node.style.animationDelay) {
        node.style.animationDelay = ''
    }
    node.style.animation = 'none'
    for (let i = 0; i < node.children.length; i += 1) {
        sanitizeClone(node.children[i])
    }
}

function computeCameraTransform(rect) {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = vw / 2 - cx
    const dy = vh / 2 - cy
    const coverScale = Math.max(
        vw / Math.max(rect.width, 1),
        vh / Math.max(rect.height, 1)
    )
    const finalScale = coverScale * 1.18
    return { dx, dy, finalScale }
}

function ClonedSurface({ node }) {
    const hostRef = useRef(null)

    useEffect(() => {
        const host = hostRef.current
        if (!host || !node) return
        host.innerHTML = ''
        host.appendChild(node)
        return () => {
            host.innerHTML = ''
        }
    }, [node])

    return <div ref={hostRef} className="w-full h-full" />
}

export function CameraTransitionProvider({ children }) {
    const navigate = useNavigate()
    const location = useLocation()
    const prefersReduced = useReducedMotion()

    const [transitionState, setTransitionState] = useState(TRANSITION_STATES.HOME_IDLE)
    const [videoAvailable, setVideoAvailable] = useState(false)
    const [zoomConfig, setZoomConfig] = useState(null)

    const focalTargetsRef = useRef({ hero: null, showcase: null })
    const pendingTargetRef = useRef(null)
    const pendingReverseRef = useRef(false)
    const timersRef = useRef([])
    const lockRef = useRef(false)

    const clearAllTimers = useCallback(() => {
        timersRef.current.forEach((t) => clearTimeout(t))
        timersRef.current = []
    }, [])

    const restoreScroll = useCallback(() => {
        document.body.style.overflow = ''
    }, [])

    useEffect(() => {
        let active = true
        probeTransitionVideo().then((ok) => {
            if (active) setVideoAvailable(ok)
        })
        return () => {
            active = false
            clearAllTimers()
            restoreScroll()
        }
    }, [clearAllTimers, restoreScroll])

    // Keep state aligned on direct URL / browser back-forward navigation
    useEffect(() => {
        if (lockRef.current) return
        if (location.pathname !== '/' && transitionState === TRANSITION_STATES.HOME_IDLE) {
            setTransitionState(TRANSITION_STATES.DASHBOARD_ACTIVE)
        } else if (location.pathname === '/' && transitionState === TRANSITION_STATES.DASHBOARD_ACTIVE) {
            setTransitionState(TRANSITION_STATES.HOME_IDLE)
        }
    }, [location.pathname, transitionState])

    const registerFocalTarget = useCallback((key, element) => {
        focalTargetsRef.current[key] = element
    }, [])

    const pickVisibleTarget = useCallback(() => {
        const { showcase, hero } = focalTargetsRef.current
        const vh = window.innerHeight
        if (showcase) {
            const r = showcase.getBoundingClientRect()
            if (r.width > 0 && r.height > 0 && r.top < vh * 0.78 && r.bottom > vh * 0.22) {
                return showcase
            }
        }
        if (hero) {
            const r = hero.getBoundingClientRect()
            if (r.width > 0 && r.height > 0) return hero
        }
        return showcase || hero
    }, [])

    const completeReveal = useCallback((nextIdleState) => {
        setTransitionState(TRANSITION_STATES.DASHBOARD_REVEAL)
        const t = setTimeout(() => {
            setZoomConfig(null)
            setTransitionState(nextIdleState)
            lockRef.current = false
            restoreScroll()
        }, 420)
        timersRef.current.push(t)
    }, [restoreScroll])

    const diveTo = useCallback((targetPath, options = {}) => {
        if (lockRef.current) return

        // Reduced motion: simple short fade transition
        if (prefersReduced) {
            lockRef.current = true
            setTransitionState(TRANSITION_STATES.DASHBOARD_REVEAL)
            const t1 = setTimeout(() => {
                navigate(targetPath, options)
                window.scrollTo(0, 0)
            }, 140)
            const t2 = setTimeout(() => {
                setTransitionState(TRANSITION_STATES.DASHBOARD_ACTIVE)
                lockRef.current = false
            }, 340)
            timersRef.current.push(t1, t2)
            return
        }

        const focalEl = pickVisibleTarget()
        if (!focalEl) {
            navigate(targetPath, options)
            return
        }

        const rect = focalEl.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) {
            navigate(targetPath, options)
            return
        }

        lockRef.current = true
        pendingTargetRef.current = { targetPath, options }
        document.body.style.overflow = 'hidden'

        const { dx, dy, finalScale } = computeCameraTransform(rect)
        const initialRadius = parseFloat(getComputedStyle(focalEl).borderRadius) || 24
        const clone = focalEl.cloneNode(true)
        sanitizeClone(clone)
        clone.style.width = '100%'
        clone.style.height = '100%'
        clone.style.margin = '0'
        clone.style.opacity = '1'

        setZoomConfig({
            mode: 'forward',
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            dx,
            dy,
            finalScale,
            initialRadius,
            clone,
        })
        setTransitionState(TRANSITION_STATES.ZOOMING_IN)

        // Safety guard: never leave scroll locked or overlay stuck
        const safetyTimer = setTimeout(() => {
            if (lockRef.current) {
                setZoomConfig(null)
                setTransitionState(TRANSITION_STATES.DASHBOARD_ACTIVE)
                lockRef.current = false
                restoreScroll()
            }
        }, 2800)
        timersRef.current.push(safetyTimer)
        if (!videoAvailable) {
            const navTimer = setTimeout(() => {
                navigate(targetPath, options)
                window.scrollTo(0, 0)
            }, 1450)
            timersRef.current.push(navTimer)
        }
    }, [navigate, pickVisibleTarget, prefersReduced, videoAvailable])

    const handleZoomComplete = useCallback(() => {
        if (!zoomConfig) return
        if (zoomConfig.mode === 'forward') {
            if (videoAvailable) {
                setTransitionState(TRANSITION_STATES.VIDEO_TRANSITION)
            } else {
                completeReveal(TRANSITION_STATES.DASHBOARD_ACTIVE)
            }
        } else {
            completeReveal(TRANSITION_STATES.HOME_IDLE)
        }
    }, [completeReveal, videoAvailable, zoomConfig])

    const handleVideoEndedOrError = useCallback((errored = false) => {
        if (errored) setVideoAvailable(false)
        const pending = pendingTargetRef.current || { targetPath: '/dashboard', options: {} }
        pendingTargetRef.current = null
        navigate(pending.targetPath, pending.options)
        window.scrollTo(0, 0)
        completeReveal(TRANSITION_STATES.DASHBOARD_ACTIVE)
    }, [completeReveal, navigate])

    const returnToLanding = useCallback((options = {}) => {
        if (lockRef.current) return
        if (prefersReduced) {
            pendingReverseRef.current = false
            navigate('/', options)
            return
        }
        pendingReverseRef.current = true
        navigate('/', options)
    }, [navigate, prefersReduced])

    const runReverseIfPending = useCallback(() => {
        if (!pendingReverseRef.current || lockRef.current) return
        pendingReverseRef.current = false

        if (prefersReduced) {
            setTransitionState(TRANSITION_STATES.HOME_IDLE)
            return
        }

        requestAnimationFrame(() => {
            const focalEl = pickVisibleTarget()
            if (!focalEl) {
                setTransitionState(TRANSITION_STATES.HOME_IDLE)
                return
            }
            const rect = focalEl.getBoundingClientRect()
            if (rect.width <= 0 || rect.height <= 0) {
                setTransitionState(TRANSITION_STATES.HOME_IDLE)
                return
            }

            lockRef.current = true
            document.body.style.overflow = 'hidden'
            const { dx, dy, finalScale } = computeCameraTransform(rect)
            const initialRadius = parseFloat(getComputedStyle(focalEl).borderRadius) || 24
            const clone = focalEl.cloneNode(true)
            sanitizeClone(clone)
            clone.style.width = '100%'
            clone.style.height = '100%'
            clone.style.margin = '0'
            clone.style.opacity = '1'

            setZoomConfig({
                mode: 'reverse',
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
                dx,
                dy,
                finalScale,
                initialRadius,
                clone,
            })
            setTransitionState(TRANSITION_STATES.ZOOMING_IN)
            const safetyTimer = setTimeout(() => {
                if (lockRef.current) {
                    setZoomConfig(null)
                    setTransitionState(TRANSITION_STATES.HOME_IDLE)
                    lockRef.current = false
                    restoreScroll()
                }
            }, 2600)
            timersRef.current.push(safetyTimer)
        })
    }, [pickVisibleTarget, prefersReduced])

    const isZooming = transitionState === TRANSITION_STATES.ZOOMING_IN
    const isRevealing = transitionState === TRANSITION_STATES.DASHBOARD_REVEAL
    const isVideo = transitionState === TRANSITION_STATES.VIDEO_TRANSITION

    return (
        <CameraTransitionContext.Provider
            value={{
                transitionState,
                videoAvailable,
                isTransitioning: isZooming || isVideo || isRevealing,
                registerFocalTarget,
                diveTo,
                returnToLanding,
                runReverseIfPending,
            }}
        >
            {children}

            {/* Stage 1 & 3: Framer Motion Camera Zoom Overlay */}
            {(isZooming || isRevealing) && zoomConfig && (
                <motion.div
                    aria-hidden="true"
                    initial={{ opacity: 1 }}
                    animate={{ opacity: isRevealing ? 0 : 1 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    className="fixed inset-0 z-[9998] overflow-hidden pointer-events-none"
                >
                    {/* Atmospheric Backdrop */}
                    <motion.div
                        initial={{ opacity: zoomConfig.mode === 'forward' ? 0 : 0.96 }}
                        animate={{
                            opacity: zoomConfig.mode === 'forward' ? (isRevealing ? 0 : 0.96) : 0,
                        }}
                        transition={{ duration: zoomConfig.mode === 'forward' ? 1.4 : 1.5, ease: 'easeInOut' }}
                        className="fixed inset-0 bg-[var(--bg-main)]"
                    />

                    {/* Proportional Camera Zoom Clone */}
                    <motion.div
                        style={{
                            position: 'fixed',
                            left: zoomConfig.left,
                            top: zoomConfig.top,
                            width: zoomConfig.width,
                            height: zoomConfig.height,
                            transformOrigin: 'center center',
                            willChange: 'transform, border-radius',
                            overflow: 'hidden',
                        }}
                        initial={
                            zoomConfig.mode === 'forward'
                                ? {
                                      x: 0,
                                      y: 0,
                                      scale: 1,
                                      borderRadius: zoomConfig.initialRadius,
                                  }
                                : {
                                      x: zoomConfig.dx,
                                      y: zoomConfig.dy,
                                      scale: zoomConfig.finalScale,
                                      borderRadius: 0,
                                  }
                        }
                        animate={
                            zoomConfig.mode === 'forward'
                                ? {
                                      x: zoomConfig.dx,
                                      y: zoomConfig.dy,
                                      scale: zoomConfig.finalScale,
                                      borderRadius: 0,
                                  }
                                : {
                                      x: 0,
                                      y: 0,
                                      scale: 1,
                                      borderRadius: zoomConfig.initialRadius,
                                  }
                        }
                        transition={
                            zoomConfig.mode === 'forward'
                                ? { duration: 1.85, ease: [0.55, 0.05, 0.85, 0.35] }
                                : { duration: 1.65, ease: [0.16, 1, 0.3, 1] }
                        }
                        onAnimationComplete={isZooming ? handleZoomComplete : undefined}
                    >
                        <ClonedSurface node={zoomConfig.clone} />
                    </motion.div>

                    {/* Subtle Violet/Cyan Ambient Depth Vignette */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: isZooming ? 0.55 : 0 }}
                        transition={{ duration: 1.2, ease: 'easeInOut' }}
                        className="fixed inset-0 pointer-events-none"
                        style={{
                            background:
                                'radial-gradient(circle at 50% 50%, transparent 35%, rgba(155, 135, 255, 0.16) 76%, rgba(67, 217, 232, 0.2) 100%)',
                        }}
                    />
                </motion.div>
            )}

            {/* Reduced-motion simple fade overlay */}
            {isRevealing && !zoomConfig && (
                <motion.div
                    aria-hidden="true"
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="fixed inset-0 z-[9998] bg-[var(--bg-main)] pointer-events-none"
                />
            )}

            {/* Optional Video-Based Camera Dive (only when /videos/rag-camera-dive.mp4 exists) */}
            {isVideo && (
                <div
                    aria-hidden="true"
                    className="fixed inset-0 z-[9999] bg-[#050505] overflow-hidden"
                >
                    <video
                        src={TRANSITION_VIDEO_PATH}
                        autoPlay
                        muted
                        playsInline
                        onEnded={() => handleVideoEndedOrError(false)}
                        onError={() => handleVideoEndedOrError(true)}
                        className="w-full h-full object-cover"
                    />
                </div>
            )}
        </CameraTransitionContext.Provider>
    )
}

export const useCameraTransition = () => useContext(CameraTransitionContext)

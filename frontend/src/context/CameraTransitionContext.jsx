import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
    TRANSITION_STATES,
    TRANSITION_MEDIA,
    probeTransitionMedia,
} from '../config/transitionMedia'

const CameraTransitionContext = createContext(null)

export function CameraTransitionProvider({ children }) {
    const navigate = useNavigate()
    const location = useLocation()

    const [transitionState, setTransitionState] = useState(TRANSITION_STATES.HERO_IDLE)
    const [mediaStatus, setMediaStatus] = useState({
        probed: false,
        heroLoop: false,
        diveVideo: false,
        workspaceMatchFrame: false,
        returnVideo: false,
        canPlayDive: false,
        canPlayReturn: false,
    })
    const [streakActive, setStreakActive] = useState(false)
    const [bridgeOpacity, setBridgeOpacity] = useState(1)

    const videoRef = useRef(null)
    const pendingTargetRef = useRef(null)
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
        probeTransitionMedia().then((status) => {
            if (active) {
                setMediaStatus({ probed: true, ...status })
            }
        })
        return () => {
            active = false
            clearAllTimers()
            restoreScroll()
        }
    }, [clearAllTimers, restoreScroll])

    // Sync state when user uses browser back/forward
    useEffect(() => {
        if (location.pathname !== '/' && transitionState === TRANSITION_STATES.HERO_IDLE) {
            setTransitionState(TRANSITION_STATES.WORKSPACE_ACTIVE)
        } else if (location.pathname === '/' && transitionState === TRANSITION_STATES.WORKSPACE_ACTIVE) {
            setTransitionState(TRANSITION_STATES.HERO_IDLE)
        }
    }, [location.pathname, transitionState])

    // Handle page visibility changes during active video transitions
    useEffect(() => {
        const onVisibility = () => {
            const vid = videoRef.current
            if (!vid) return
            if (document.hidden) {
                vid.pause()
            } else if (
                transitionState === TRANSITION_STATES.DIVE_PLAYING ||
                transitionState === TRANSITION_STATES.RETURN_PLAYING
            ) {
                vid.play().catch(() => {})
            }
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [transitionState])

    const finishDiveToTarget = useCallback((targetPath, options) => {
        setTransitionState(TRANSITION_STATES.WORKSPACE_BRIDGE)
        setBridgeOpacity(1)
        navigate(targetPath, options)

        const t1 = setTimeout(() => {
            setBridgeOpacity(0)
        }, 120)
        const t2 = setTimeout(() => {
            setTransitionState(TRANSITION_STATES.WORKSPACE_ACTIVE)
            setStreakActive(false)
            lockRef.current = false
            restoreScroll()
        }, 420)
        timersRef.current.push(t1, t2)
    }, [navigate, restoreScroll])

    const diveTo = useCallback((targetPath, options = {}) => {
        if (lockRef.current) return
        if (
            transitionState !== TRANSITION_STATES.HERO_IDLE &&
            transitionState !== TRANSITION_STATES.WORKSPACE_ACTIVE
        ) {
            return
        }

        const prefersReduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches

        // Reduced motion or missing pre-rendered dive/match assets:
        // Use a short clean fade without substituting a CSS scale animation.
        if (prefersReduced || !mediaStatus.canPlayDive) {
            lockRef.current = true
            setTransitionState(TRANSITION_STATES.WORKSPACE_BRIDGE)
            setBridgeOpacity(1)
            const t1 = setTimeout(() => {
                navigate(targetPath, options)
                setBridgeOpacity(0)
            }, 140)
            const t2 = setTimeout(() => {
                setTransitionState(TRANSITION_STATES.WORKSPACE_ACTIVE)
                lockRef.current = false
            }, 340)
            timersRef.current.push(t1, t2)
            return
        }

        lockRef.current = true
        pendingTargetRef.current = { targetPath, options }
        setStreakActive(false)
        setBridgeOpacity(1)
        document.body.style.overflow = 'hidden'
        setTransitionState(TRANSITION_STATES.DIVE_PLAYING)
    }, [mediaStatus.canPlayDive, navigate, transitionState])

    const returnToLanding = useCallback((options = {}) => {
        if (lockRef.current) return
        const prefersReduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches

        if (prefersReduced || !mediaStatus.canPlayReturn) {
            lockRef.current = true
            setTransitionState(TRANSITION_STATES.WORKSPACE_BRIDGE)
            setBridgeOpacity(1)
            const t1 = setTimeout(() => {
                navigate('/', options)
                setBridgeOpacity(0)
            }, 140)
            const t2 = setTimeout(() => {
                setTransitionState(TRANSITION_STATES.HERO_IDLE)
                lockRef.current = false
            }, 340)
            timersRef.current.push(t1, t2)
            return
        }

        lockRef.current = true
        document.body.style.overflow = 'hidden'
        setTransitionState(TRANSITION_STATES.RETURN_PLAYING)
        navigate('/', options)
    }, [mediaStatus.canPlayReturn, navigate])

    const handleDiveTimeUpdate = () => {
        const vid = videoRef.current
        if (!vid || !vid.duration) return
        if (vid.currentTime / vid.duration >= 0.78 && !streakActive) {
            setStreakActive(true)
        }
    }

    const handleDiveEnded = () => {
        const pending = pendingTargetRef.current || { targetPath: '/dashboard', options: {} }
        pendingTargetRef.current = null
        finishDiveToTarget(pending.targetPath, pending.options)
    }

    const handleDiveError = () => {
        const pending = pendingTargetRef.current || { targetPath: '/dashboard', options: {} }
        pendingTargetRef.current = null
        setMediaStatus((prev) => ({ ...prev, diveVideo: false, canPlayDive: false }))
        finishDiveToTarget(pending.targetPath, pending.options)
    }

    const handleReturnEnded = () => {
        setTransitionState(TRANSITION_STATES.HERO_IDLE)
        lockRef.current = false
        restoreScroll()
    }

    const handleReturnError = () => {
        setMediaStatus((prev) => ({ ...prev, returnVideo: false, canPlayReturn: false }))
        setTransitionState(TRANSITION_STATES.HERO_IDLE)
        lockRef.current = false
        restoreScroll()
    }

    return (
        <CameraTransitionContext.Provider
            value={{
                transitionState,
                mediaStatus,
                isTransitioning:
                    transitionState === TRANSITION_STATES.DIVE_PLAYING ||
                    transitionState === TRANSITION_STATES.WORKSPACE_BRIDGE ||
                    transitionState === TRANSITION_STATES.RETURN_PLAYING,
                diveTo,
                returnToLanding,
            }}
        >
            {children}

            {/* Pre-rendered Dive Video Stage */}
            {transitionState === TRANSITION_STATES.DIVE_PLAYING && (
                <div
                    aria-hidden="true"
                    className="fixed inset-0 z-[9999] bg-[#050505] overflow-hidden"
                >
                    <video
                        ref={videoRef}
                        src={TRANSITION_MEDIA.diveVideo}
                        autoPlay
                        muted
                        playsInline
                        onTimeUpdate={handleDiveTimeUpdate}
                        onEnded={handleDiveEnded}
                        onError={handleDiveError}
                        className="w-full h-full object-cover"
                    />
                    {streakActive && (
                        <div
                            className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                            style={{
                                background:
                                    'radial-gradient(circle at 50% 50%, transparent 30%, rgba(155, 135, 255, 0.22) 72%, rgba(67, 217, 232, 0.25) 100%)',
                            }}
                        />
                    )}
                </div>
            )}

            {/* Workspace Match Frame / Clean Fade Bridge */}
            {transitionState === TRANSITION_STATES.WORKSPACE_BRIDGE && (
                <div
                    aria-hidden="true"
                    style={{ opacity: bridgeOpacity }}
                    className="fixed inset-0 z-[9999] bg-[var(--bg-main)] transition-opacity duration-300 ease-out pointer-events-none"
                >
                    {mediaStatus.workspaceMatchFrame && (
                        <img
                            src={TRANSITION_MEDIA.workspaceMatchFrame}
                            alt=""
                            className="w-full h-full object-cover"
                        />
                    )}
                </div>
            )}

            {/* Pre-rendered Reverse Return Video Stage */}
            {transitionState === TRANSITION_STATES.RETURN_PLAYING && (
                <div
                    aria-hidden="true"
                    className="fixed inset-0 z-[9999] bg-[#050505] overflow-hidden"
                >
                    <video
                        ref={videoRef}
                        src={TRANSITION_MEDIA.returnVideo}
                        autoPlay
                        muted
                        playsInline
                        onEnded={handleReturnEnded}
                        onError={handleReturnError}
                        className="w-full h-full object-cover"
                    />
                </div>
            )}
        </CameraTransitionContext.Provider>
    )
}

export const useCameraTransition = () => useContext(CameraTransitionContext)

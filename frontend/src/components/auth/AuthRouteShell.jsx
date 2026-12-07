import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import AuthLayout from './AuthLayout'

const AuthTransitionContext = createContext(null)

export function useAuthTransition() {
    return useContext(AuthTransitionContext)
}

const LOGIN_META = {
    heading: 'Welcome Back.',
    description: 'Your knowledge workspace is ready. Sign in and continue discovering insights from your documents.',
    steps: [
        '01 — Access your workspace',
        '02 — Explore your documents',
        '03 — Continue your AI conversations',
    ],
}

const REGISTER_META = {
    heading: 'Build Your Knowledge Space.',
    description: 'Bring your documents together, discover connections and unlock intelligent answers with your personal AI assistant.',
    steps: [
        '01 — Create your account',
        '02 — Build your knowledge space',
        '03 — Start exploring with AI',
    ],
}

export default function AuthRouteShell() {
    const location = useLocation()
    const navigate = useNavigate()
    const prefersReduced = useReducedMotion()

    const isRegister = location.pathname === '/register'
    const meta = isRegister ? REGISTER_META : LOGIN_META

    const [sweep, setSweep] = useState({ active: false, dir: 1, key: 0 })
    const timersRef = useRef([])
    const isAnimatingRef = useRef(false)

    const clearTimers = useCallback(() => {
        timersRef.current.forEach(clearTimeout)
        timersRef.current = []
    }, [])

    useEffect(() => clearTimers, [clearTimers])

    const switchAuthMode = useCallback((targetPath) => {
        if (location.pathname === targetPath || isAnimatingRef.current) return

        if (prefersReduced) {
            navigate(targetPath)
            return
        }

        clearTimers()
        isAnimatingRef.current = true
        const dir = targetPath === '/register' ? 1 : -1
        setSweep((prev) => ({ active: true, dir, key: prev.key + 1 }))

        const navTimer = setTimeout(() => {
            navigate(targetPath)
        }, 260)

        const endTimer = setTimeout(() => {
            setSweep((prev) => ({ ...prev, active: false }))
            isAnimatingRef.current = false
        }, 680)

        timersRef.current = [navTimer, endTimer]
    }, [location.pathname, prefersReduced, navigate, clearTimers])

    return (
        <AuthTransitionContext.Provider value={{ switchAuthMode }}>
            <AuthLayout
                heading={meta.heading}
                description={meta.description}
                steps={meta.steps}
            >
                <div className="relative overflow-hidden rounded-2xl">
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={location.pathname}
                            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, x: sweep.dir * 26 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -sweep.dir * 26 }}
                            transition={
                                prefersReduced
                                    ? { duration: 0 }
                                    : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                            }
                        >
                            <Outlet />
                        </motion.div>
                    </AnimatePresence>

                    <AnimatePresence>
                        {sweep.active && !prefersReduced && (
                            <motion.div
                                key={sweep.key}
                                aria-hidden="true"
                                initial={{ x: sweep.dir > 0 ? '125%' : '-125%' }}
                                animate={{ x: sweep.dir > 0 ? '-125%' : '125%' }}
                                transition={{ duration: 0.64, ease: [0.77, 0, 0.175, 1] }}
                                style={{ skewX: '-14deg' }}
                                className="pointer-events-none absolute -inset-y-6 left-[-22%] w-[144%] z-30 bg-gradient-to-r from-[#09090d] via-[#050508] to-[#0d0c18] border-x border-[#9B87FF]/35 shadow-[0_0_48px_rgba(0,0,0,0.9)]"
                            />
                        )}
                    </AnimatePresence>
                </div>
            </AuthLayout>
        </AuthTransitionContext.Provider>
    )
}

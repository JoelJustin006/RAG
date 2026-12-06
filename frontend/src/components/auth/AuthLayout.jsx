import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Sparkles } from 'lucide-react'
import { useCameraTransition } from '../../context/CameraTransitionContext'
import ThemeSwitcher from '../ui/ThemeSwitcher'

const AUTH_VIDEO_URL =
    'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260506_081238_406ed0e3-5d83-436e-a512-0bbff7ec5b95.mp4'

export default function AuthLayout({ heading, description, steps, children }) {
    const [videoFailed, setVideoFailed] = useState(false)
    const prefersReduced = useReducedMotion()
    const { returnToLanding } = useCameraTransition()

    const containerVariants = {
        hidden: { opacity: prefersReduced ? 1 : 0 },
        visible: {
            opacity: 1,
            transition: prefersReduced
                ? { duration: 0 }
                : { staggerChildren: 0.1, delayChildren: 0.08 },
        },
    }

    const itemVariants = {
        hidden: prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 },
        visible: {
            opacity: 1,
            y: 0,
            transition: prefersReduced
                ? { duration: 0 }
                : { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
        },
    }

    return (
        <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col lg:flex-row overflow-x-clip">
            {/* Left Video Branding Panel — Desktop (~52%) */}
            <section
                aria-label="RAG Assistant Overview"
                className="hidden lg:flex lg:w-[52%] relative min-h-screen flex-col justify-between p-10 xl:p-14 overflow-hidden bg-[#050505]"
            >
                {!videoFailed ? (
                    <video
                        src={AUTH_VIDEO_URL}
                        autoPlay
                        muted
                        loop
                        playsInline
                        onError={() => setVideoFailed(true)}
                        className="absolute inset-0 w-full h-full object-cover"
                    />
                ) : (
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-[#050505] aurora-gradient-bg"
                    />
                )}

                <motion.div
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                    className="relative z-10 flex flex-col justify-between h-full text-[#FAFAFA]"
                >
                    <motion.div variants={itemVariants}>
                        <button
                            type="button"
                            onClick={() => returnToLanding()}
                            className="inline-flex items-center gap-2.5 font-bold text-lg tracking-tight px-3.5 py-2 rounded-full bg-[#101012]/75 backdrop-blur-md border border-white/10 hover:border-[#9B87FF]/45 transition-colors cursor-pointer"
                        >
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C6BFF] via-[#9B87FF] to-[#43D9E8] flex items-center justify-center text-white shadow-[0_4px_16px_-2px_rgba(155,135,255,0.55)]">
                                <Sparkles size={15} />
                            </div>
                            <span>RAG Assistant</span>
                        </button>
                    </motion.div>

                    <div className="space-y-7 max-w-lg my-auto py-8">
                        <motion.h1
                            variants={itemVariants}
                            className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.08] drop-shadow-[0_2px_18px_rgba(0,0,0,0.65)]"
                        >
                            {heading}
                        </motion.h1>

                        <motion.p
                            variants={itemVariants}
                            className="text-base text-[#E4E4EC] leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]"
                        >
                            {description}
                        </motion.p>

                        <motion.div variants={containerVariants} className="space-y-2.5 pt-2">
                            {steps.map((stepText) => (
                                <motion.div
                                    key={stepText}
                                    variants={itemVariants}
                                    className="px-4 py-3 rounded-2xl bg-[#101012]/75 backdrop-blur-md border border-white/10 text-sm font-medium text-[#FAFAFA] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]"
                                >
                                    {stepText}
                                </motion.div>
                            ))}
                        </motion.div>
                    </div>

                    <motion.p variants={itemVariants} className="text-xs text-[#B7B7C2] drop-shadow">
                        Personal AI Knowledge Workspace
                    </motion.p>
                </motion.div>
            </section>

            {/* Right Form Panel (~48%) */}
            <section className="relative flex-1 lg:w-[48%] min-h-screen flex flex-col justify-between p-5 sm:p-8 lg:p-12">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 aurora-gradient-bg opacity-70" />

                {/* Top Navigation & Theme Switcher */}
                <div className="relative z-10 flex items-center justify-between gap-4">
                    <button
                        type="button"
                        onClick={() => returnToLanding()}
                        className="lg:hidden inline-flex items-center gap-2 font-bold text-base tracking-tight hover:opacity-85 transition-opacity cursor-pointer"
                    >
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C6BFF] via-[#9B87FF] to-[#43D9E8] flex items-center justify-center text-white">
                            <Sparkles size={15} />
                        </div>
                        <span>RAG Assistant</span>
                    </button>
                    <div className="ml-auto">
                        <ThemeSwitcher compact />
                    </div>
                </div>

                {/* Centered Auth Card */}
                <motion.div
                    initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={prefersReduced ? { duration: 0 } : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-10 w-full max-w-md mx-auto my-auto py-8"
                >
                    {children}
                </motion.div>

                <div className="relative z-10 text-center text-[11px] text-[var(--text-muted)]">
                    © {new Date().getFullYear()} RAG Assistant
                </div>
            </section>
        </div>
    )
}

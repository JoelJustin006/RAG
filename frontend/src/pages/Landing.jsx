import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useScroll, useTransform, useSpring, useReducedMotion } from 'motion/react'
import {
    ArrowRight, FileText, Search, Sparkles, FolderOpen,
    LogOut, Menu, X, UploadCloud, MessageSquare, BookOpen, Cpu,
    Scissors, Layers, Wrench
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCameraTransition } from '../context/CameraTransitionContext'
import { TRANSITION_STATES } from '../config/transitionMedia'
import { getSystemHealth, getDashboardSummary } from '../services/api'
import { useScrollDirection } from '../hooks/useScrollDirection'
import ScrollReveal from '../components/landing/ScrollReveal'
import {
    KnowledgeGraphCard,
    DocumentIntelligenceCard,
    AIChatPreviewCard,
    SystemIntelligenceCard,
    KnowledgeStatsCard,
} from '../components/landing/HeroBentoCards'
import ProductShowcase from '../components/landing/ProductShowcase'
import GlassCard from '../components/ui/GlassCard'
import StatusBadge from '../components/ui/StatusBadge'
import ThemeSwitcher from '../components/ui/ThemeSwitcher'
import { Button } from '../components/ui/button'

const WORKFLOW_STEPS = [
    {
        step: '01',
        title: '01 — Upload Documents',
        desc: 'Upload PDFs and supported text documents.',
        icon: UploadCloud,
    },
    {
        step: '02',
        title: '02 — Process Knowledge',
        desc: 'Extract text, split it into meaningful chunks and generate embeddings.',
        icon: Cpu,
    },
    {
        step: '03',
        title: '03 — Retrieve Context',
        desc: 'Find relevant document sections using semantic similarity.',
        icon: Search,
    },
    {
        step: '04',
        title: '04 — Generate Answers',
        desc: 'Produce contextual answers with source citations.',
        icon: MessageSquare,
    },
]

const FEATURES = [
    {
        icon: FileText,
        title: 'Smart Document Processing',
        desc: 'Ingest PDF, DOCX, TXT, and Markdown files with automated text extraction.',
    },
    {
        icon: Scissors,
        title: 'Intelligent Chunking',
        desc: 'Split long documents into overlapping sections tuned for accurate retrieval.',
    },
    {
        icon: Layers,
        title: 'Vector Embeddings',
        desc: 'Generate dense embeddings locally via Ollama and store them in pgvector.',
    },
    {
        icon: Search,
        title: 'Semantic Search',
        desc: 'Locate relevant passages across your library by meaning rather than exact keywords.',
    },
    {
        icon: MessageSquare,
        title: 'Context-Aware AI Chat',
        desc: 'Stream grounded answers with persistent multi-turn conversation history.',
    },
    {
        icon: BookOpen,
        title: 'Source Citations',
        desc: 'Trace every response back to the supporting document and exact page number.',
    },
    {
        icon: FolderOpen,
        title: 'Knowledge Collections',
        desc: 'Group related files into focused collections for scoped retrieval.',
    },
    {
        icon: Wrench,
        title: 'AI Study Tools',
        desc: 'Create summaries, quizzes, flashcards, and document comparisons from your files.',
    },
]

const BOTTOM_CARDS = [
    {
        code: 'A.',
        title: 'Document Intelligence',
        desc: 'Structured document extraction, configurable chunking, and pgvector indexing for every uploaded file.',
        icon: FileText,
    },
    {
        code: 'B.',
        title: 'Semantic Knowledge',
        desc: 'Connected documents, high-dimensional embeddings, and cosine-similarity retrieval across collections.',
        icon: Layers,
    },
    {
        code: 'C.',
        title: 'AI Conversations',
        desc: 'Contextual answers streamed from your local Ollama model with verifiable page-level citations.',
        icon: MessageSquare,
    },
]

export default function Landing() {
    const { isAuthenticated, user, logout } = useAuth()
    const { transitionState, registerFocalTarget, diveTo, runReverseIfPending } = useCameraTransition()
    const navigate = useNavigate()
    const prefersReduced = useReducedMotion()

    const heroRef = useRef(null)
    const { direction, scrollYProgress } = useScrollDirection()
    const smoothPageProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 28, mass: 0.4 })

    const { scrollYProgress: heroScrollProgress } = useScroll({
        target: heroRef,
        offset: ['start start', 'end start'],
    })
    const smoothHeroProgress = useSpring(heroScrollProgress, { stiffness: 280, damping: 32, mass: 0.3 })

    // Background atmosphere continuous parallax
    const bgY = useTransform(smoothPageProgress, [0, 1], ['0%', '-12%'])
    const bgScale = useTransform(smoothPageProgress, [0, 1], [1, 1.07])

    // Hero bidirectional exit / restore transforms
    const heroTopY = useTransform(smoothHeroProgress, [0, 0.85], [0, -34])
    const heroTopOpacity = useTransform(smoothHeroProgress, [0, 0.85], [1, 0.15])
    const heroTopScale = useTransform(smoothHeroProgress, [0, 0.85], [1, 0.97])
    const bentoRow1Y = useTransform(smoothHeroProgress, [0, 0.9], [0, -16])
    const bentoRow2Y = useTransform(smoothHeroProgress, [0, 0.9], [0, -24])

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const [question, setQuestion] = useState('')
    const [healthState, setHealthState] = useState({ status: 'loading', data: null })
    const [summaryData, setSummaryData] = useState(null)

    const isDiving = transitionState === TRANSITION_STATES.ZOOMING_IN || transitionState === TRANSITION_STATES.VIDEO_TRANSITION

    useEffect(() => {
        runReverseIfPending()
    }, [runReverseIfPending])

    useEffect(() => {
        let active = true
        getSystemHealth()
            .then((data) => {
                if (active) setHealthState({ status: 'ready', data })
            })
            .catch(() => {
                if (active) setHealthState({ status: 'error', data: null })
            })
        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        if (!isAuthenticated) {
            setSummaryData(null)
            return
        }
        let active = true
        getDashboardSummary()
            .then((data) => {
                if (active) setSummaryData(data)
            })
            .catch(() => {
                if (active) setSummaryData(null)
            })
        return () => {
            active = false
        }
    }, [isAuthenticated])

    const scrollToSection = (id) => {
        setMobileMenuOpen(false)
        const el = document.getElementById(id)
        if (el) el.scrollIntoView({ behavior: 'smooth' })
    }

    const handleSearchSubmit = (e) => {
        e.preventDefault()
        const q = question.trim()
        if (!isAuthenticated) {
            if (q) sessionStorage.setItem('rag_pending_question', q)
            const target = q ? `/chat?q=${encodeURIComponent(q)}` : '/chat'
            navigate('/login', { state: { from: target } })
            return
        }
        if (q) {
            navigate(`/chat?q=${encodeURIComponent(q)}`)
        } else {
            navigate('/chat')
        }
    }

    const handleSearchFocus = () => {
        if (!isAuthenticated && !question.trim()) {
            // Allow typing first; clicking submit or pressing Enter routes cleanly to login
        }
    }

    return (
        <div id="home" data-scroll-direction={direction} className="relative min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col overflow-x-clip">
            {/* 4. Subtle Knowledge Atmosphere Backdrop with Bidirectional Parallax */}
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                <motion.div
                    style={prefersReduced ? undefined : { y: bgY, scale: bgScale, willChange: 'transform' }}
                    className="absolute inset-0 aurora-gradient-bg animate-aurora-slow opacity-90"
                />
                <svg
                    className="hidden md:block absolute inset-0 w-full h-full opacity-[0.06] dark:opacity-[0.09]"
                    xmlns="http://www.w3.org/2000/svg"
                >
                    <defs>
                        <pattern id="knowledgeGrid" width="96" height="96" patternUnits="userSpaceOnUse">
                            <circle cx="24" cy="24" r="1.5" fill="#9B87FF" />
                            <circle cx="72" cy="72" r="1.5" fill="#43D9E8" />
                            <path d="M24 24 L72 72" stroke="#9B87FF" strokeWidth="0.6" strokeDasharray="3 5" />
                        </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#knowledgeGrid)" />
                </svg>
            </div>

            {/* 5. Floating Glass Navbar */}
            <div className="sticky top-0 z-40 px-4 sm:px-6 pt-3 motion-header-drop">
                <header className="max-w-7xl mx-auto aurora-glass-elevated rounded-full px-5 sm:px-7 h-15 flex justify-between items-center gap-4">
                    <Link
                        to="/"
                        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                        className="font-bold text-base sm:text-lg tracking-tight flex items-center gap-2.5 hover:opacity-85 transition-opacity cursor-pointer shrink-0"
                    >
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C6BFF] via-[#9B87FF] to-[#43D9E8] flex items-center justify-center text-white shadow-[0_4px_16px_-2px_rgba(155,135,255,0.55)]">
                            <Sparkles size={15} />
                        </div>
                        <span>RAG Assistant</span>
                    </Link>

                    <div className="hidden lg:flex items-center gap-6">
                        <nav aria-label="Primary Navigation" className="flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]">
                            <button type="button" onClick={() => scrollToSection('features')} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer">
                                Features
                            </button>
                            <button type="button" onClick={() => scrollToSection('how-it-works')} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer">
                                How It Works
                            </button>
                            <button type="button" onClick={() => scrollToSection('product-preview')} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer">
                                Product Preview
                            </button>
                        </nav>

                        <div className="h-4 w-px bg-[var(--border-subtle)]" />

                        <div className="flex items-center gap-2.5">
                            <ThemeSwitcher compact />
                            {isAuthenticated ? (
                                <>
                                    <span className="hidden xl:inline text-xs text-[var(--text-secondary)] px-1">{user?.full_name}</span>
                                    <Button variant="aurora" size="sm" onClick={() => diveTo('/dashboard')}>Dashboard</Button>
                                    <Button variant="ghost" size="sm" onClick={logout}>
                                        <LogOut size={14} /> Log out
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Link to="/login">
                                        <Button variant="ghost" size="sm">Login</Button>
                                    </Link>
                                    <Link to="/register">
                                        <Button variant="aurora" size="sm">Sign Up</Button>
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="flex lg:hidden items-center gap-2">
                        <ThemeSwitcher compact />
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen((v) => !v)}
                            className="p-2 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] cursor-pointer"
                            aria-label="Toggle navigation menu"
                            aria-expanded={mobileMenuOpen}
                        >
                            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                        </button>
                    </div>
                </header>

                {mobileMenuOpen && (
                    <div className="lg:hidden max-w-7xl mx-auto mt-2 p-5 rounded-3xl aurora-glass-elevated space-y-4">
                        <nav aria-label="Mobile Navigation" className="flex flex-col space-y-2 text-sm font-medium text-[var(--text-secondary)]">
                            <button type="button" onClick={() => scrollToSection('features')} className="text-left py-1.5 hover:text-[var(--text-primary)]">Features</button>
                            <button type="button" onClick={() => scrollToSection('how-it-works')} className="text-left py-1.5 hover:text-[var(--text-primary)]">How It Works</button>
                            <button type="button" onClick={() => scrollToSection('product-preview')} className="text-left py-1.5 hover:text-[var(--text-primary)]">Product Preview</button>
                        </nav>
                        <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                            <span className="text-xs text-[var(--text-muted)]">Theme</span>
                            <ThemeSwitcher />
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {isAuthenticated ? (
                                <>
                                    <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                                        <Button variant="aurora" className="w-full">Dashboard</Button>
                                    </Link>
                                    <Button variant="outline" onClick={() => { setMobileMenuOpen(false); logout() }}>
                                        Log out
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                                        <Button variant="outline" className="w-full">Login</Button>
                                    </Link>
                                    <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                                        <Button variant="aurora" className="w-full">Sign Up</Button>
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>

            <main className="relative z-10 flex-1">
                {/* 6–12. Cinematic 1440×900-Inspired Hero + Bento Dashboard Canvas */}
                <section ref={heroRef} className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pt-10 pb-16 space-y-10">
                    {/* Hero Top Row: Headline + Floating AI Search Card */}
                    <motion.div
                        style={prefersReduced ? undefined : { y: heroTopY, opacity: heroTopOpacity, scale: heroTopScale, willChange: 'transform, opacity' }}
                        className={`grid grid-cols-1 lg:grid-cols-12 gap-8 items-end ${isDiving ? 'opacity-0 pointer-events-none' : ''}`}
                    >
                        <div className="lg:col-span-7 space-y-5">
                            <div className="motion-blur-reveal" style={{ animationDelay: '60ms' }}>
                                <StatusBadge tone="ai" pulse>
                                    PERSONAL AI KNOWLEDGE ASSISTANT
                                </StatusBadge>
                            </div>

                            <h1 className="text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight leading-[1.05]">
                                <span className="block motion-blur-reveal" style={{ animationDelay: '130ms' }}>
                                    Your Knowledge.
                                </span>
                                <span className="block aurora-gradient-text motion-blur-reveal" style={{ animationDelay: '220ms' }}>
                                    Connected. Intelligent.
                                </span>
                            </h1>

                            <p
                                className="text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed motion-blur-reveal"
                                style={{ animationDelay: '300ms' }}
                            >
                                Your personal AI workspace for understanding documents, discovering information and getting answers grounded in your own knowledge.
                            </p>

                            <div
                                className="flex flex-wrap items-center gap-3 pt-1 motion-blur-reveal"
                                style={{ animationDelay: '370ms' }}
                            >
                                {isAuthenticated ? (
                                    <Button
                                        variant="aurora"
                                        size="lg"
                                        onClick={() => diveTo('/dashboard')}
                                    >
                                        Start Exploring <ArrowRight size={17} />
                                    </Button>
                                ) : (
                                    <Link to="/register">
                                        <Button variant="aurora" size="lg">
                                            Start Exploring <ArrowRight size={17} />
                                        </Button>
                                    </Link>
                                )}
                                <Button variant="glass" size="lg" onClick={() => scrollToSection('product-preview')}>
                                    Explore the Workspace
                                </Button>
                            </div>
                        </div>

                        {/* 7. Floating AI Search Card */}
                        <div className="lg:col-span-5 motion-blur-reveal" style={{ animationDelay: '440ms' }}>
                            <GlassCard
                                variant="elevated"
                                className="p-5 space-y-3 border-[var(--border-hover)] shadow-[0_20px_50px_-14px_rgba(155,135,255,0.28)]"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-mono font-semibold tracking-widest uppercase text-[var(--accent-cyan)]">
                                        YOUR KNOWLEDGE STARTS HERE
                                    </span>
                                    <Sparkles size={14} className="text-[var(--accent-primary)]" />
                                </div>
                                <p className="text-base font-semibold text-[var(--text-primary)]">
                                    Ask anything about your documents.
                                </p>
                                <form onSubmit={handleSearchSubmit} className="space-y-2.5">
                                    <div className="relative flex items-center rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus-within:border-[var(--accent-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]/25 transition-all px-3.5 py-1.5">
                                        <Search size={16} className="text-[var(--accent-cyan)] shrink-0 mr-2.5" />
                                        <input
                                            type="text"
                                            value={question}
                                            onFocus={handleSearchFocus}
                                            onChange={(e) => setQuestion(e.target.value)}
                                            placeholder="Ask a question, find an insight, or explore your knowledge..."
                                            aria-label="Ask a question about your documents"
                                            className="flex-1 bg-transparent py-1.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none min-w-0"
                                        />
                                        <Button type="submit" variant="aurora" size="xs" className="ml-2 shrink-0">
                                            Ask
                                        </Button>
                                    </div>
                                    <p className="text-[11px] text-[var(--text-muted)] pl-1">
                                        {isAuthenticated
                                            ? 'Press Enter to open AI Chat with your question.'
                                            : 'Sign in required to query your documents. Your question is preserved.'}
                                    </p>
                                </form>
                            </GlassCard>
                        </div>
                    </motion.div>

                    {/* Bento Grid Row 1: Knowledge Graph (8) + Document Intelligence (9) + AI Chat Preview (10) */}
                    <motion.div
                        style={prefersReduced ? undefined : { y: bentoRow1Y, willChange: 'transform' }}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5"
                    >
                        <div className="lg:col-span-4 motion-cinematic-enter" style={{ animationDelay: '520ms' }}>
                            <KnowledgeGraphCard />
                        </div>
                        <div className="lg:col-span-4 motion-cinematic-enter" style={{ animationDelay: '600ms' }}>
                            <DocumentIntelligenceCard />
                        </div>
                        <div
                            ref={(el) => registerFocalTarget('hero', el)}
                            className="md:col-span-2 lg:col-span-4 motion-cinematic-enter"
                            style={{ animationDelay: '680ms' }}
                        >
                            <AIChatPreviewCard />
                        </div>
                    </motion.div>

                    {/* Bento Grid Row 2: System Intelligence Card (11) + Knowledge Statistics Card (12) */}
                    <motion.div
                        style={prefersReduced ? undefined : { y: bentoRow2Y, willChange: 'transform' }}
                        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
                    >
                        <div className="lg:col-span-6 motion-cinematic-enter" style={{ animationDelay: '740ms' }}>
                            <SystemIntelligenceCard healthState={healthState} summaryData={summaryData} />
                        </div>
                        <div className="lg:col-span-6 motion-cinematic-enter" style={{ animationDelay: '800ms' }}>
                            <KnowledgeStatsCard isAuthenticated={isAuthenticated} summaryData={summaryData} />
                        </div>
                    </motion.div>
                </section>

                {/* 13. Workflow Section */}
                <section id="how-it-works" className="bg-[var(--bg-secondary)]/70 border-y border-[var(--border-subtle)] py-20">
                    <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
                        <ScrollReveal>
                            <div className="text-center max-w-2xl mx-auto mb-14 space-y-2.5">
                                <StatusBadge tone="ai" dot={false}>Workflow</StatusBadge>
                                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
                                    From documents to intelligent answers.
                                </h2>
                            </div>
                        </ScrollReveal>

                        <div className="relative">
                            <div
                                aria-hidden="true"
                                className="hidden lg:block absolute top-11 left-[12%] right-[12%] h-0.5 rounded-full bg-gradient-to-r from-[#9B87FF] via-[#43D9E8] to-[#9B87FF] opacity-65 animate-gradient-flow"
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 relative z-10">
                                {WORKFLOW_STEPS.map((item, idx) => {
                                    const Icon = item.icon
                                    return (
                                        <ScrollReveal key={item.step} delay={idx * 80}>
                                            <GlassCard interactive className="h-full p-6">
                                                <div className="flex items-center justify-between mb-4">
                                                    <div className="w-11 h-11 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hover)] text-[var(--accent-cyan)] flex items-center justify-center shadow-[0_0_20px_-6px_rgba(155,135,255,0.45)]">
                                                        <Icon size={19} />
                                                    </div>
                                                    <span className="text-xs font-mono font-bold text-[var(--accent-primary)]">{item.step}</span>
                                                </div>
                                                <h3 className="font-semibold text-base mb-1.5">{item.title}</h3>
                                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
                                            </GlassCard>
                                        </ScrollReveal>
                                    )
                                })}
                            </div>
                        </div>
                    </div>
                </section>

                {/* 14. Feature Cards (8 Cards) */}
                <section id="features" className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-20">
                    <ScrollReveal>
                        <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
                            <StatusBadge tone="ai" dot={false}>Capabilities</StatusBadge>
                            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
                                Built for private document intelligence.
                            </h2>
                        </div>
                    </ScrollReveal>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {FEATURES.map((f, idx) => {
                            const Icon = f.icon
                            return (
                                <ScrollReveal key={f.title} delay={idx * 55}>
                                    <GlassCard interactive className="h-full p-6">
                                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#9B87FF]/18 to-[#43D9E8]/14 border border-[var(--border-hover)] text-[var(--accent-primary)] flex items-center justify-center mb-4">
                                            <Icon size={19} />
                                        </div>
                                        <h3 className="font-semibold text-sm sm:text-base mb-1.5 text-[var(--text-primary)]">{f.title}</h3>
                                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
                                    </GlassCard>
                                </ScrollReveal>
                            )
                        })}
                    </div>
                </section>

                {/* 15. Product Showcase */}
                <section id="product-preview" className="bg-[var(--bg-secondary)]/65 border-y border-[var(--border-subtle)] py-20">
                    <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 space-y-10">
                        <ScrollReveal>
                            <div className="text-center max-w-2xl mx-auto space-y-2.5">
                                <StatusBadge tone="ai" dot={false}>Product Preview</StatusBadge>
                                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
                                    Inside the AI Workspace.
                                </h2>
                                <p className="text-sm text-[var(--text-secondary)]">
                                    An illustrative preview of the authenticated workspace featuring system telemetry, analytics, quick upload, and AI chat.
                                </p>
                            </div>
                        </ScrollReveal>

                        <ScrollReveal delay={80}>
                            <div
                                ref={(el) => registerFocalTarget('showcase', el)}
                                onClick={() => {
                                    if (isAuthenticated) {
                                        diveTo('/dashboard')
                                    } else {
                                        navigate('/login', { state: { from: '/dashboard' } })
                                    }
                                }}
                                className="cursor-pointer"
                                title={isAuthenticated ? 'Click to dive into your workspace' : 'Sign in to open your workspace'}
                            >
                                <ProductShowcase />
                            </div>
                        </ScrollReveal>
                    </div>
                </section>

                {/* 16. Bottom Information Cards */}
                <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pt-20 pb-8">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {BOTTOM_CARDS.map((card, idx) => {
                            const Icon = card.icon
                            return (
                                <ScrollReveal key={card.title} delay={idx * 70}>
                                    <GlassCard interactive className="h-full p-6 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-mono font-bold text-[var(--accent-cyan)]">{card.code}</span>
                                            <Icon size={18} className="text-[var(--accent-primary)]" />
                                        </div>
                                        <h3 className="text-base font-semibold text-[var(--text-primary)]">{card.title}</h3>
                                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">{card.desc}</p>
                                    </GlassCard>
                                </ScrollReveal>
                            )
                        })}
                    </div>
                </section>

                {/* 17. Final CTA */}
                <section className="max-w-5xl mx-auto px-5 sm:px-8 lg:px-10 py-16">
                    <ScrollReveal>
                        <GlassCard variant="elevated" className="relative overflow-hidden p-8 sm:p-12 text-center space-y-6">
                            <div aria-hidden="true" className="pointer-events-none absolute inset-0 aurora-gradient-bg opacity-80" />
                            <div className="relative z-10 space-y-4 max-w-2xl mx-auto">
                                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
                                    Turn your documents into knowledge.
                                </h2>
                                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                                    Bring your information together and discover what your documents can answer.
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                                    {isAuthenticated ? (
                                        <Button
                                            variant="aurora"
                                            size="lg"
                                            onClick={() => diveTo('/dashboard')}
                                        >
                                            Go to Workspace <ArrowRight size={17} />
                                        </Button>
                                    ) : (
                                        <Link to="/register">
                                            <Button variant="aurora" size="lg">
                                                Create Your Workspace <ArrowRight size={17} />
                                            </Button>
                                        </Link>
                                    )}
                                    {!isAuthenticated && (
                                        <Link to="/login">
                                            <Button variant="glass" size="lg">
                                                Sign In
                                            </Button>
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </GlassCard>
                    </ScrollReveal>
                </section>
            </main>

            {/* Footer */}
            <footer className="relative z-10 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70">
                <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
                    <Link to="/" className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#7C6BFF] to-[#43D9E8] flex items-center justify-center text-white">
                            <Sparkles size={12} />
                        </div>
                        RAG Assistant
                    </Link>
                    <div className="flex flex-wrap items-center justify-center gap-5">
                        <button type="button" onClick={() => scrollToSection('features')} className="hover:text-[var(--accent-primary)] cursor-pointer">Features</button>
                        <button type="button" onClick={() => scrollToSection('how-it-works')} className="hover:text-[var(--accent-primary)] cursor-pointer">How It Works</button>
                        <button type="button" onClick={() => scrollToSection('product-preview')} className="hover:text-[var(--accent-primary)] cursor-pointer">Product Preview</button>
                        <Link to="/login" className="hover:text-[var(--accent-primary)]">Login</Link>
                        <Link to="/register" className="hover:text-[var(--accent-primary)]">Sign Up</Link>
                    </div>
                    <span>© {new Date().getFullYear()} Personal RAG Assistant</span>
                </div>
            </footer>
        </div>
    )
}

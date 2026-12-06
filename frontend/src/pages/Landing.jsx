import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
    ArrowRight, ShieldCheck, FileText, Search, Sparkles, FolderOpen,
    LogOut, Menu, X, UploadCloud, MessageSquare, BookOpen, Cpu,
    Database, Activity, Bot, Layers, ChevronDown, RefreshCw, Clock
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getSystemHealth, getDashboardSummary } from '../services/api'
import ScrollReveal from '../components/landing/ScrollReveal'
import GlassCard from '../components/ui/GlassCard'
import StatusBadge from '../components/ui/StatusBadge'
import ThemeSwitcher from '../components/ui/ThemeSwitcher'
import { Button } from '../components/ui/button'

const QUICK_ACTIONS = [
    {
        title: 'Upload Documents',
        desc: 'Add PDF, DOCX, TXT, or Markdown files to your workspace.',
        to: '/documents',
        icon: UploadCloud,
    },
    {
        title: 'Start AI Chat',
        desc: 'Ask questions and get grounded answers with real-time streaming.',
        to: '/chat',
        icon: MessageSquare,
    },
    {
        title: 'Explore Documents',
        desc: 'Inspect extracted text, chunks, and open the split PDF viewer.',
        to: '/documents',
        icon: FileText,
    },
    {
        title: 'Open Collections',
        desc: 'Organize files into focused, isolated knowledge spaces.',
        to: '/collections',
        icon: FolderOpen,
    },
]

const HOW_IT_WORKS = [
    { step: '01', title: 'Upload', desc: 'Add your PDF, DOCX, TXT or Markdown files.', icon: UploadCloud },
    { step: '02', title: 'Process', desc: 'Extract text and generate embeddings.', icon: Cpu },
    { step: '03', title: 'Ask', desc: 'Ask questions using natural language.', icon: MessageSquare },
    { step: '04', title: 'Discover', desc: 'Explore relevant information with citations.', icon: BookOpen },
]

const FEATURES = [
    {
        icon: MessageSquare,
        title: 'Document-based AI chat',
        desc: 'Stream grounded answers from your uploaded files with conversation history persisted in PostgreSQL.',
    },
    {
        icon: Search,
        title: 'Semantic search',
        desc: 'Search across your entire library by meaning using Ollama embeddings and pgvector HNSW indexing.',
    },
    {
        icon: BookOpen,
        title: 'Source citations',
        desc: 'Jump straight to the exact cited page inside the split-screen PDF viewer with text highlighting.',
    },
    {
        icon: Sparkles,
        title: 'Document summaries',
        desc: 'Generate short, detailed, or bulleted summaries—plus quizzes, flashcards, and document comparisons.',
    },
    {
        icon: FolderOpen,
        title: 'Collections',
        desc: 'Group related documents into separate knowledge spaces without duplicating vector embeddings.',
    },
    {
        icon: ShieldCheck,
        title: 'Local Ollama AI processing',
        desc: 'Everything runs locally through Ollama and PostgreSQL so your private files stay on your machine.',
    },
]

const FAQS = [
    {
        q: 'What is RAG Assistant?',
        a: 'RAG Assistant is a local Retrieval-Augmented Generation knowledge workspace that lets you upload documents, index them with vector embeddings, and chat or search over them privately.',
    },
    {
        q: 'Which document formats are supported?',
        a: 'You can upload PDF, DOCX, TXT, and Markdown (.md) files up to 25 MB each. PDFs also include an interactive split-screen viewer with page navigation and text search.',
    },
    {
        q: 'Does it use local AI?',
        a: 'Yes. Both text generation (e.g., llama3.2:3b) and embeddings (nomic-embed-text) run locally through your Ollama server—no cloud LLM APIs are required.',
    },
    {
        q: 'How does document-based question answering work?',
        a: 'Uploaded documents are extracted, split into chunks, and embedded into PostgreSQL with pgvector. When you ask a question, the most relevant chunks are retrieved and passed as context to Ollama.',
    },
    {
        q: 'Are answers linked to their source documents?',
        a: 'Yes. In the split-screen Document Workspace and Semantic Search, retrieved chunks include their source document name and page number so you can jump directly to the cited page.',
    },
    {
        q: 'Where are my documents stored?',
        a: 'Uploaded files are stored locally in the backend uploads directory, while extracted text, metadata, vector embeddings, collections, and chat history are stored in your local PostgreSQL database.',
    },
]

export default function Landing() {
    const { isAuthenticated, user, logout } = useAuth()
    const navigate = useNavigate()

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const [question, setQuestion] = useState('')
    const [openFaq, setOpenFaq] = useState(0)

    const [healthState, setHealthState] = useState({ status: 'loading', data: null })
    const [recentData, setRecentData] = useState({ status: 'idle', data: null })

    const loadHealth = async () => {
        setHealthState({ status: 'loading', data: null })
        try {
            const data = await getSystemHealth()
            setHealthState({ status: 'ready', data })
        } catch {
            setHealthState({ status: 'error', data: null })
        }
    }

    useEffect(() => {
        loadHealth()
    }, [])

    useEffect(() => {
        if (!isAuthenticated) {
            setRecentData({ status: 'idle', data: null })
            return
        }
        setRecentData({ status: 'loading', data: null })
        getDashboardSummary()
            .then((data) => setRecentData({ status: 'ready', data }))
            .catch(() => setRecentData({ status: 'error', data: null }))
    }, [isAuthenticated])

    const handleQuestionSubmit = (e) => {
        e.preventDefault()
        const q = question.trim()
        if (!q) return

        const targetUrl = `/chat?q=${encodeURIComponent(q)}`
        if (isAuthenticated) {
            navigate(targetUrl)
        } else {
            sessionStorage.setItem('rag_pending_question', q)
            navigate('/login', { state: { from: targetUrl } })
        }
    }

    const scrollToSection = (id) => {
        setMobileMenuOpen(false)
        const el = document.getElementById(id)
        if (el) el.scrollIntoView({ behavior: 'smooth' })
    }

    const healthItems = (() => {
        if (healthState.status === 'loading') {
            return [
                { label: 'Backend API', tone: 'warning', pulse: true, value: 'Checking...', icon: Activity },
                { label: 'PostgreSQL', tone: 'warning', pulse: true, value: 'Checking...', icon: Database },
                { label: 'pgvector', tone: 'warning', pulse: true, value: 'Checking...', icon: Layers },
                { label: 'Ollama', tone: 'warning', pulse: true, value: 'Checking...', icon: Bot },
                { label: 'Selected AI Model', tone: 'warning', pulse: true, value: 'Checking...', icon: Cpu },
            ]
        }
        if (healthState.status === 'error' || !healthState.data) {
            return [
                { label: 'Backend API', tone: 'error', value: 'Unavailable', icon: Activity },
                { label: 'PostgreSQL', tone: 'neutral', value: 'Unknown', icon: Database },
                { label: 'pgvector', tone: 'neutral', value: 'Unknown', icon: Layers },
                { label: 'Ollama', tone: 'neutral', value: 'Unknown', icon: Bot },
                { label: 'Selected AI Model', tone: 'neutral', value: 'Unknown', icon: Cpu },
            ]
        }
        const d = healthState.data
        return [
            { label: 'Backend API', tone: d.backend === 'ok' ? 'ok' : 'error', value: d.backend === 'ok' ? 'Healthy' : 'Unavailable', icon: Activity },
            { label: 'PostgreSQL', tone: d.postgresql === 'ok' ? 'ok' : 'error', value: d.postgresql === 'ok' ? 'Healthy' : 'Unavailable', icon: Database },
            { label: 'pgvector', tone: d.pgvector === 'ok' ? 'ok' : 'error', value: d.pgvector === 'ok' ? 'Healthy' : 'Unavailable', icon: Layers },
            { label: 'Ollama', tone: d.ollama === 'ok' ? 'ok' : 'error', value: d.ollama === 'ok' ? 'Healthy' : 'Unavailable', icon: Bot },
            {
                label: 'Selected AI Model',
                tone: d.selected_model ? (d.ollama === 'ok' ? 'ai' : 'neutral') : 'neutral',
                value: d.selected_model || 'Unknown',
                icon: Cpu,
            },
        ]
    })()

    return (
        <div id="home" className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col">
            {/* Sticky Aurora Glass Navbar */}
            <header className="sticky top-0 z-40 aurora-glass border-x-0 border-t-0 rounded-none">
                <div className="px-6 md:px-10 h-16 flex justify-between items-center max-w-7xl w-full mx-auto">
                    <Link
                        to="/"
                        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                        className="font-bold text-lg tracking-tight flex items-center gap-2.5 hover:opacity-85 transition-opacity cursor-pointer"
                    >
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#695CE7] via-[#648CFF] to-[#42D6E8] flex items-center justify-center text-white shadow-[0_4px_16px_-2px_rgba(139,124,255,0.5)]">
                            <Sparkles size={16} />
                        </div>
                        <span>RAG Assistant</span>
                    </Link>

                    <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]">
                        <button onClick={() => scrollToSection('home')} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer">Home</button>
                        <button onClick={() => scrollToSection('features')} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer">Features</button>
                        <button onClick={() => scrollToSection('how-it-works')} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer">How It Works</button>
                        <button onClick={() => scrollToSection('about')} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer">About</button>
                    </nav>

                    <div className="hidden md:flex items-center gap-3">
                        <ThemeSwitcher compact />
                        {isAuthenticated ? (
                            <>
                                <span className="hidden xl:inline text-xs text-[var(--text-secondary)]">{user?.full_name}</span>
                                <Link to="/dashboard">
                                    <Button variant="aurora" size="sm">Dashboard</Button>
                                </Link>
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
                                    <Button variant="aurora" size="sm">Get Started</Button>
                                </Link>
                            </>
                        )}
                    </div>

                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="md:hidden p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
                        aria-label="Toggle navigation menu"
                    >
                        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                </div>

                {mobileMenuOpen && (
                    <div className="md:hidden px-6 pb-5 pt-3 border-t border-[var(--border-subtle)] aurora-glass-elevated space-y-4">
                        <div className="flex flex-col space-y-2 text-sm font-medium text-[var(--text-secondary)]">
                            <button onClick={() => scrollToSection('home')} className="text-left py-1.5">Home</button>
                            <button onClick={() => scrollToSection('features')} className="text-left py-1.5">Features</button>
                            <button onClick={() => scrollToSection('how-it-works')} className="text-left py-1.5">How It Works</button>
                            <button onClick={() => scrollToSection('about')} className="text-left py-1.5">About</button>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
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
                                        <Button variant="aurora" className="w-full">Get Started</Button>
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </header>

            <main className="flex-1">
                {/* B. Cinematic Aurora Hero Section */}
                <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
                    <div className="pointer-events-none absolute inset-0 aurora-gradient-bg animate-aurora-slow" />
                    <div className="relative max-w-7xl mx-auto px-6 md:px-10 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                        <div className="lg:col-span-7 space-y-6 motion-cinematic-enter">
                            <StatusBadge tone="ai" pulse>
                                Private Local AI • PostgreSQL + pgvector + Ollama
                            </StatusBadge>

                            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
                                Your Knowledge.{' '}
                                <span className="aurora-gradient-text">
                                    Connected. Intelligent.
                                </span>
                            </h1>

                            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                                Transform your documents into an intelligent knowledge space. Discover information, explore connections and get answers powered by your own local AI.
                            </p>

                            <div className="flex flex-wrap gap-3 pt-1">
                                <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                                    <Button variant="aurora" size="lg">
                                        {isAuthenticated ? 'Go to Dashboard' : 'Get Started'} <ArrowRight size={17} />
                                    </Button>
                                </Link>
                                <Button variant="glass" size="lg" onClick={() => scrollToSection('features')}>
                                    Explore Features
                                </Button>
                            </div>

                            {/* C. Interactive AI Search */}
                            <form onSubmit={handleQuestionSubmit} className="pt-3 max-w-xl">
                                <GlassCard variant="elevated" className="p-2 flex items-center gap-2 focus-within:border-[var(--border-hover)] transition-colors">
                                    <Search size={18} className="ml-2.5 text-[var(--accent-cyan)] shrink-0" />
                                    <input
                                        type="text"
                                        value={question}
                                        onChange={(e) => setQuestion(e.target.value)}
                                        placeholder="Ask something about your knowledge..."
                                        className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                                    />
                                    <Button type="submit" variant="default" size="sm" disabled={!question.trim()}>
                                        Ask AI
                                    </Button>
                                </GlassCard>
                                <p className="text-[11px] text-[var(--text-muted)] mt-2 pl-1">
                                    {isAuthenticated
                                        ? 'Opens AI Chat with your question prefilled.'
                                        : 'Sign in required—your question is preserved until authentication completes.'}
                                </p>
                            </form>
                        </div>

                        {/* Floating Glass Workspace Preview */}
                        <div className="lg:col-span-5 motion-cinematic-enter">
                            <GlassCard variant="elevated" interactive className="p-5 space-y-4">
                                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-rose-400/90" />
                                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400/90" />
                                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/90" />
                                    </div>
                                    <span className="text-[11px] font-medium text-[var(--text-muted)]">Aurora Workspace Preview</span>
                                </div>

                                <div className="grid grid-cols-12 gap-3">
                                    <div className="col-span-5 rounded-xl bg-[var(--bg-secondary)]/85 border border-[var(--border-subtle)] p-3 space-y-2">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
                                            <FileText size={13} /> PDF Viewer
                                        </div>
                                        <div className="space-y-1.5">
                                            <div className="h-2 w-4/5 rounded bg-[var(--border-subtle)]" />
                                            <div className="h-2 w-full rounded bg-[var(--border-subtle)]" />
                                            <div className="h-2 w-3/4 rounded bg-[var(--accent-primary)]/35" />
                                            <div className="h-2 w-5/6 rounded bg-[var(--border-subtle)]" />
                                        </div>
                                        <span className="inline-block text-[10px] px-2 py-0.5 rounded-md bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-medium">
                                            Page-linked citations
                                        </span>
                                    </div>

                                    <div className="col-span-7 rounded-xl bg-[var(--bg-secondary)]/85 border border-[var(--border-subtle)] p-3 space-y-2.5">
                                        <div className="flex items-center justify-between text-xs font-semibold">
                                            <span className="flex items-center gap-1.5">
                                                <Bot size={13} className="text-[var(--accent-cyan)]" /> Local RAG Chat
                                            </span>
                                            <span className="text-[10px] text-emerald-500">Ollama</span>
                                        </div>
                                        <div className="ml-auto max-w-[85%] rounded-xl bg-gradient-to-r from-[#695CE7] to-[#648CFF] text-white px-3 py-1.5 text-[11px] shadow-sm">
                                            Summarize the key takeaways from my notes.
                                        </div>
                                        <div className="rounded-xl bg-[var(--surface-primary)] border border-[var(--border-subtle)] px-3 py-2 text-[11px] text-[var(--text-secondary)] space-y-1">
                                            <p>Answers are retrieved via pgvector similarity and streamed from your local model.</p>
                                            <span className="inline-block text-[10px] text-[var(--accent-cyan)] font-medium">
                                                Grounded in uploaded chunks
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </GlassCard>
                        </div>
                    </div>
                </section>

                {/* D. Quick Action Floating Cards */}
                <section className="max-w-7xl mx-auto px-6 md:px-10 py-14">
                    <ScrollReveal>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {QUICK_ACTIONS.map((card) => {
                                const Icon = card.icon
                                return (
                                    <Link key={card.title} to={card.to} className="block group">
                                        <GlassCard interactive className="p-5 h-full">
                                            <div className="w-10 h-10 rounded-xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 text-[var(--accent-primary)] flex items-center justify-center mb-3.5 group-hover:scale-105 transition-transform">
                                                <Icon size={20} />
                                            </div>
                                            <h3 className="font-semibold text-sm flex items-center justify-between">
                                                {card.title}
                                                <ArrowRight size={14} className="text-[var(--text-muted)] group-hover:text-[var(--accent-cyan)] group-hover:translate-x-0.5 transition-all" />
                                            </h3>
                                            <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">{card.desc}</p>
                                        </GlassCard>
                                    </Link>
                                )
                            })}
                        </div>
                    </ScrollReveal>
                </section>

                {/* E. How It Works */}
                <section id="how-it-works" className="bg-[var(--bg-secondary)]/65 border-y border-[var(--border-subtle)] py-16">
                    <div className="max-w-7xl mx-auto px-6 md:px-10">
                        <ScrollReveal>
                            <div className="text-center max-w-2xl mx-auto mb-12">
                                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">How It Works</h2>
                                <p className="text-sm text-[var(--text-secondary)] mt-2">
                                    From raw files to cited answers in four local steps.
                                </p>
                            </div>
                        </ScrollReveal>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            {HOW_IT_WORKS.map((item, idx) => {
                                const Icon = item.icon
                                return (
                                    <ScrollReveal key={item.step} delay={idx * 80}>
                                        <GlassCard interactive className="h-full p-6">
                                            <div className="flex items-center justify-between mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 text-[var(--accent-primary)] flex items-center justify-center">
                                                    <Icon size={19} />
                                                </div>
                                                <span className="text-xs font-bold text-[var(--text-muted)]">{item.step}</span>
                                            </div>
                                            <h3 className="font-semibold text-base mb-1.5">{item.title}</h3>
                                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
                                        </GlassCard>
                                    </ScrollReveal>
                                )
                            })}
                        </div>
                    </div>
                </section>

                {/* F. Features Showcase */}
                <section id="features" className="max-w-7xl mx-auto px-6 md:px-10 py-16">
                    <ScrollReveal>
                        <div className="text-center max-w-2xl mx-auto mb-12">
                            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Built for Real Knowledge Work</h2>
                            <p className="text-sm text-[var(--text-secondary)] mt-2">
                                Every capability is backed by your local PostgreSQL + pgvector database and Ollama.
                            </p>
                        </div>
                    </ScrollReveal>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {FEATURES.map((f, idx) => {
                            const Icon = f.icon
                            return (
                                <ScrollReveal key={f.title} delay={idx * 60}>
                                    <GlassCard interactive className="h-full p-6">
                                        <div className="w-10 h-10 rounded-xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 text-[var(--accent-primary)] flex items-center justify-center mb-4">
                                            <Icon size={20} />
                                        </div>
                                        <h3 className="font-semibold text-base mb-2">{f.title}</h3>
                                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
                                    </GlassCard>
                                </ScrollReveal>
                            )
                        })}
                    </div>
                </section>

                {/* G. System Health & H. Recent Activity */}
                <section id="about" className="bg-[var(--bg-secondary)]/65 border-y border-[var(--border-subtle)] py-16">
                    <div className="max-w-7xl mx-auto px-6 md:px-10 space-y-10">
                        <div>
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                                <div>
                                    <h2 className="text-xl font-bold tracking-tight">System Health</h2>
                                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">Live status of local services powering your RAG workspace.</p>
                                </div>
                                <Button variant="glass" size="sm" onClick={loadHealth} disabled={healthState.status === 'loading'}>
                                    <RefreshCw size={13} className={healthState.status === 'loading' ? 'animate-spin' : ''} /> Refresh Status
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                {healthItems.map((item) => {
                                    const Icon = item.icon
                                    return (
                                        <GlassCard key={item.label} className="p-4">
                                            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-2">
                                                <span>{item.label}</span>
                                                <Icon size={15} className="text-[var(--accent-primary)]" />
                                            </div>
                                            <StatusBadge tone={item.tone} pulse={item.pulse}>
                                                <span className="truncate max-w-[140px]" title={item.value}>{item.value}</span>
                                            </StatusBadge>
                                        </GlassCard>
                                    )
                                })}
                            </div>
                        </div>

                        {isAuthenticated ? (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-bold tracking-tight">Recent Activity</h2>
                                    <Link to="/dashboard" className="text-xs font-medium text-[var(--accent-primary)] hover:underline">
                                        Open Full Dashboard →
                                    </Link>
                                </div>

                                {recentData.status === 'loading' ? (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {[1, 2, 3].map((n) => (
                                            <GlassCard key={n} className="p-5 animate-pulse h-36" />
                                        ))}
                                    </div>
                                ) : recentData.status === 'ready' && recentData.data ? (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <ActivityCard
                                            title="Recent Documents"
                                            items={recentData.data.recent_documents}
                                            empty="No documents uploaded yet."
                                            renderItem={(d) => (
                                                <Link key={d.id} to="/documents" className="flex items-center justify-between text-xs py-2 hover:text-[var(--accent-primary)] transition-colors">
                                                    <span className="truncate font-medium">{d.original_filename}</span>
                                                    <span className="text-[11px] text-[var(--text-muted)] ml-2 shrink-0">{d.status}</span>
                                                </Link>
                                            )}
                                        />
                                        <ActivityCard
                                            title="Recent Conversations"
                                            items={recentData.data.chat_analytics?.recent_chats || []}
                                            empty="No conversations yet."
                                            renderItem={(c) => (
                                                <Link key={c.id} to={`/chat?id=${c.id}`} className="flex items-center justify-between text-xs py-2 hover:text-[var(--accent-primary)] transition-colors">
                                                    <span className="truncate font-medium">{c.title}</span>
                                                    <span className="text-[11px] text-[var(--text-muted)] ml-2 shrink-0">{c.message_count} msgs</span>
                                                </Link>
                                            )}
                                        />
                                        <ActivityCard
                                            title="Recent Collections"
                                            items={recentData.data.recent_collections}
                                            empty="No collections created yet."
                                            renderItem={(col) => (
                                                <Link key={col.id} to="/collections" className="flex items-center justify-between text-xs py-2 hover:text-[var(--accent-primary)] transition-colors">
                                                    <span className="truncate font-medium">{col.name}</span>
                                                    <span className="text-[11px] text-[var(--text-muted)] ml-2 shrink-0">{col.document_count} docs</span>
                                                </Link>
                                            )}
                                        />
                                    </div>
                                ) : (
                                    <p className="text-xs text-[var(--text-muted)]">Unable to load recent activity right now.</p>
                                )}
                            </div>
                        ) : (
                            <GlassCard variant="elevated" className="p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                                <div className="space-y-1.5 max-w-xl">
                                    <h3 className="text-lg font-semibold">Ready to build your private knowledge base?</h3>
                                    <p className="text-sm text-[var(--text-secondary)]">
                                        Create an account or log in to upload documents, organize collections, and chat with your files locally.
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    <Link to="/login"><Button variant="glass">Log in</Button></Link>
                                    <Link to="/register"><Button variant="aurora">Create Account</Button></Link>
                                </div>
                            </GlassCard>
                        )}
                    </div>
                </section>

                {/* I. FAQ Section */}
                <section className="max-w-4xl mx-auto px-6 md:px-10 py-16">
                    <div className="text-center mb-10">
                        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Frequently Asked Questions</h2>
                        <p className="text-sm text-[var(--text-secondary)] mt-2">
                            How your local Personal RAG Assistant works under the hood.
                        </p>
                    </div>

                    <div className="space-y-3">
                        {FAQS.map((item, idx) => {
                            const isOpen = openFaq === idx
                            return (
                                <GlassCard key={item.q} className="overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                                        className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-semibold hover:bg-[var(--surface-secondary)]/50 transition-colors cursor-pointer"
                                    >
                                        <span>{item.q}</span>
                                        <ChevronDown size={17} className={`text-[var(--text-muted)] transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                    {isOpen && (
                                        <div className="px-5 pb-4 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-3">
                                            {item.a}
                                        </div>
                                    )}
                                </GlassCard>
                            )
                        })}
                    </div>
                </section>
            </main>

            {/* J. Footer */}
            <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60">
                <div className="max-w-7xl mx-auto px-6 md:px-10 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
                    <div className="space-y-2.5">
                        <Link to="/" className="font-bold text-base tracking-tight flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#695CE7] to-[#42D6E8] flex items-center justify-center text-white">
                                <Sparkles size={14} />
                            </div>
                            RAG Assistant
                        </Link>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            Local-first AI knowledge workspace powered by React, Flask, PostgreSQL, pgvector, and Ollama.
                        </p>
                    </div>

                    <div>
                        <h4 className="font-semibold text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">Navigation</h4>
                        <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
                            <li><button onClick={() => scrollToSection('home')} className="hover:text-[var(--accent-primary)]">Home</button></li>
                            <li><button onClick={() => scrollToSection('features')} className="hover:text-[var(--accent-primary)]">Features</button></li>
                            <li><button onClick={() => scrollToSection('how-it-works')} className="hover:text-[var(--accent-primary)]">How It Works</button></li>
                            <li><button onClick={() => scrollToSection('about')} className="hover:text-[var(--accent-primary)]">System Health</button></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="font-semibold text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">Privacy</h4>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            Your documents, embeddings, and chat history stay on your local PostgreSQL and Ollama instances. No external AI APIs are used.
                        </p>
                    </div>

                    <div>
                        <h4 className="font-semibold text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">Account</h4>
                        <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
                            {isAuthenticated ? (
                                <>
                                    <li><Link to="/dashboard" className="hover:text-[var(--accent-primary)]">Dashboard</Link></li>
                                    <li><Link to="/chat" className="hover:text-[var(--accent-primary)]">AI Chat</Link></li>
                                    <li><Link to="/documents" className="hover:text-[var(--accent-primary)]">Documents</Link></li>
                                </>
                            ) : (
                                <>
                                    <li><Link to="/login" className="hover:text-[var(--accent-primary)]">Log in</Link></li>
                                    <li><Link to="/register" className="hover:text-[var(--accent-primary)]">Sign up</Link></li>
                                </>
                            )}
                        </ul>
                    </div>
                </div>
                <div className="border-t border-[var(--border-subtle)] py-4 px-6 text-center text-xs text-[var(--text-muted)]">
                    © {new Date().getFullYear()} Personal RAG Assistant. Local AI Knowledge Workspace.
                </div>
            </footer>
        </div>
    )
}

function ActivityCard({ title, items, empty, renderItem }) {
    return (
        <GlassCard className="p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
                <Clock size={14} className="text-[var(--accent-cyan)]" /> {title}
            </h3>
            {items.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-3">{empty}</p>
            ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                    {items.slice(0, 4).map(renderItem)}
                </div>
            )}
        </GlassCard>
    )
}

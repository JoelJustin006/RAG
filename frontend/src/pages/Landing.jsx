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

const QUICK_ACTIONS = [
    {
        title: 'Upload Documents',
        desc: 'Add PDF, DOCX, TXT, or Markdown files to your workspace.',
        to: '/documents',
        icon: UploadCloud,
    },
    {
        title: 'Start AI Chat',
        desc: 'Ask questions and get grounded answers with streaming.',
        to: '/chat',
        icon: MessageSquare,
    },
    {
        title: 'Explore Documents',
        desc: 'Inspect extracted text, chunks, and open the PDF viewer.',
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
    {
        step: '01',
        title: 'Upload',
        desc: 'Add your PDF, DOCX, TXT or Markdown files.',
        icon: UploadCloud,
    },
    {
        step: '02',
        title: 'Process',
        desc: 'Extract text and generate embeddings.',
        icon: Cpu,
    },
    {
        step: '03',
        title: 'Ask',
        desc: 'Ask questions using natural language.',
        icon: MessageSquare,
    },
    {
        step: '04',
        title: 'Discover',
        desc: 'Explore relevant information with citations.',
        icon: BookOpen,
    },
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
        if (el) {
            el.scrollIntoView({ behavior: 'smooth' })
        }
    }

    const healthItems = (() => {
        if (healthState.status === 'loading') {
            return [
                { label: 'Backend API', state: 'loading', value: 'Checking...', icon: Activity },
                { label: 'PostgreSQL', state: 'loading', value: 'Checking...', icon: Database },
                { label: 'pgvector', state: 'loading', value: 'Checking...', icon: Layers },
                { label: 'Ollama', state: 'loading', value: 'Checking...', icon: Bot },
                { label: 'Selected AI Model', state: 'loading', value: 'Checking...', icon: Cpu },
            ]
        }
        if (healthState.status === 'error' || !healthState.data) {
            return [
                { label: 'Backend API', state: 'error', value: 'Unavailable', icon: Activity },
                { label: 'PostgreSQL', state: 'unknown', value: 'Unknown', icon: Database },
                { label: 'pgvector', state: 'unknown', value: 'Unknown', icon: Layers },
                { label: 'Ollama', state: 'unknown', value: 'Unknown', icon: Bot },
                { label: 'Selected AI Model', state: 'unknown', value: 'Unknown', icon: Cpu },
            ]
        }
        const d = healthState.data
        return [
            { label: 'Backend API', state: d.backend === 'ok' ? 'ok' : 'error', value: d.backend === 'ok' ? 'Healthy' : 'Unavailable', icon: Activity },
            { label: 'PostgreSQL', state: d.postgresql === 'ok' ? 'ok' : 'error', value: d.postgresql === 'ok' ? 'Healthy' : 'Unavailable', icon: Database },
            { label: 'pgvector', state: d.pgvector === 'ok' ? 'ok' : 'error', value: d.pgvector === 'ok' ? 'Healthy' : 'Unavailable', icon: Layers },
            { label: 'Ollama', state: d.ollama === 'ok' ? 'ok' : 'error', value: d.ollama === 'ok' ? 'Healthy' : 'Unavailable', icon: Bot },
            {
                label: 'Selected AI Model',
                state: d.selected_model ? (d.ollama === 'ok' ? 'ok' : 'unknown') : 'unknown',
                value: d.selected_model || 'Unknown',
                icon: Cpu,
            },
        ]
    })()

    return (
        <div id="home" className="min-h-screen bg-white dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 flex flex-col">
            {/* A. Navigation Bar */}
            <header className="sticky top-0 z-40 backdrop-blur-md bg-white/85 dark:bg-zinc-950/85 border-b border-slate-200/70 dark:border-zinc-800/80">
                <div className="px-6 md:px-10 h-16 flex justify-between items-center max-w-7xl w-full mx-auto">
                    <Link
                        to="/"
                        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                        className="font-bold text-lg tracking-tight flex items-center gap-2.5 hover:opacity-80 transition-opacity cursor-pointer"
                    >
                        <div className="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-sm">
                            <Sparkles size={16} />
                        </div>
                        RAG Assistant
                    </Link>

                    {/* Desktop Links */}
                    <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-zinc-300">
                        <button onClick={() => scrollToSection('home')} className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Home</button>
                        <button onClick={() => scrollToSection('features')} className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Features</button>
                        <button onClick={() => scrollToSection('how-it-works')} className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">How It Works</button>
                        <button onClick={() => scrollToSection('about')} className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">About</button>
                    </nav>

                    {/* Desktop Auth Actions */}
                    <div className="hidden md:flex items-center gap-3">
                        {isAuthenticated ? (
                            <>
                                <span className="text-xs text-slate-500 dark:text-zinc-400">{user?.full_name}</span>
                                <Link
                                    to="/dashboard"
                                    className="text-sm font-medium bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
                                >
                                    Dashboard
                                </Link>
                                <button
                                    onClick={logout}
                                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-zinc-300 hover:text-red-500 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors"
                                >
                                    <LogOut size={15} /> Log out
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className="text-sm font-medium text-slate-600 dark:text-zinc-300 hover:text-indigo-600 px-3 py-2">
                                    Login
                                </Link>
                                <Link to="/register" className="text-sm font-medium bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors shadow-sm">
                                    Get Started
                                </Link>
                            </>
                        )}
                    </div>

                    {/* Mobile Menu Toggle */}
                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="md:hidden p-2 rounded-lg text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900"
                        aria-label="Toggle navigation menu"
                    >
                        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                </div>

                {/* Mobile Dropdown Menu */}
                {mobileMenuOpen && (
                    <div className="md:hidden px-6 pb-5 pt-2 border-t border-slate-100 dark:border-zinc-900 bg-white dark:bg-zinc-950 space-y-3">
                        <div className="flex flex-col space-y-2 text-sm font-medium text-slate-600 dark:text-zinc-300">
                            <button onClick={() => scrollToSection('home')} className="text-left py-1.5">Home</button>
                            <button onClick={() => scrollToSection('features')} className="text-left py-1.5">Features</button>
                            <button onClick={() => scrollToSection('how-it-works')} className="text-left py-1.5">How It Works</button>
                            <button onClick={() => scrollToSection('about')} className="text-left py-1.5">About</button>
                        </div>
                        <div className="pt-3 border-t border-slate-100 dark:border-zinc-900 flex flex-wrap gap-2">
                            {isAuthenticated ? (
                                <>
                                    <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="flex-1 text-center text-sm font-medium bg-indigo-600 text-white px-4 py-2 rounded-xl">
                                        Dashboard
                                    </Link>
                                    <button onClick={() => { setMobileMenuOpen(false); logout() }} className="text-sm font-medium text-red-500 px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-800">
                                        Log out
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="flex-1 text-center text-sm font-medium border border-slate-200 dark:border-zinc-800 px-4 py-2 rounded-xl">
                                        Login
                                    </Link>
                                    <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="flex-1 text-center text-sm font-medium bg-indigo-600 text-white px-4 py-2 rounded-xl">
                                        Get Started
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </header>

            <main className="flex-1">
                {/* B. Hero Section */}
                <section className="relative overflow-hidden border-b border-slate-100 dark:border-zinc-900">
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-indigo-50/70 via-white to-white dark:from-indigo-950/20 dark:via-zinc-950 dark:to-zinc-950" />
                    <div className="relative max-w-7xl mx-auto px-6 md:px-10 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                        <div className="lg:col-span-7 space-y-6">
                            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold border border-indigo-100 dark:border-indigo-500/20">
                                <ShieldCheck size={14} /> Private Local AI • PostgreSQL + pgvector + Ollama
                            </div>

                            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
                                Your Knowledge.{' '}
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-500 dark:from-indigo-400 dark:to-violet-400">
                                    Connected. Intelligent.
                                </span>
                            </h1>

                            <p className="text-base sm:text-lg text-slate-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
                                Transform your documents into an intelligent knowledge space. Upload, explore, search and interact with your information using your own local AI.
                            </p>

                            <div className="flex flex-wrap gap-3 pt-1">
                                <Link
                                    to={isAuthenticated ? '/dashboard' : '/register'}
                                    className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl text-sm font-semibold transition-colors shadow-sm"
                                >
                                    {isAuthenticated ? 'Go to Dashboard' : 'Get Started'} <ArrowRight size={17} />
                                </Link>
                                <button
                                    onClick={() => scrollToSection('features')}
                                    className="inline-flex items-center gap-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 px-6 py-3 rounded-xl text-sm font-semibold hover:border-indigo-300 dark:hover:border-zinc-700 transition-colors"
                                >
                                    Explore Features
                                </button>
                            </div>

                            {/* C. Interactive AI Search */}
                            <form onSubmit={handleQuestionSubmit} className="pt-4 max-w-xl">
                                <div className="flex items-center gap-2 p-2 rounded-2xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur border border-slate-200 dark:border-zinc-800 shadow-sm focus-within:ring-2 focus-within:ring-indigo-500">
                                    <Search size={18} className="ml-2.5 text-slate-400 shrink-0" />
                                    <input
                                        type="text"
                                        value={question}
                                        onChange={(e) => setQuestion(e.target.value)}
                                        placeholder="Ask something about your knowledge..."
                                        className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none text-slate-900 dark:text-zinc-100 placeholder-slate-400"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!question.trim()}
                                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 dark:disabled:bg-zinc-800 disabled:text-slate-400 text-white text-xs font-semibold rounded-xl transition-colors shrink-0"
                                    >
                                        Ask AI
                                    </button>
                                </div>
                                <p className="text-[11px] text-slate-400 mt-2 pl-1">
                                    {isAuthenticated
                                        ? 'Opens AI Chat with your question prefilled.'
                                        : 'Sign in required—your question will be preserved until you log in.'}
                                </p>
                            </form>
                        </div>

                        {/* Workspace UI Preview */}
                        <div className="lg:col-span-5">
                            <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 backdrop-blur-md shadow-xl p-5 space-y-4">
                                <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                                    </div>
                                    <span className="text-[11px] font-medium text-slate-400">Workspace Preview</span>
                                </div>

                                <div className="grid grid-cols-12 gap-3">
                                    <div className="col-span-5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200/70 dark:border-zinc-800 p-3 space-y-2">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                            <FileText size={13} /> PDF Viewer
                                        </div>
                                        <div className="space-y-1.5">
                                            <div className="h-2 w-4/5 rounded bg-slate-200 dark:bg-zinc-800" />
                                            <div className="h-2 w-full rounded bg-slate-200 dark:bg-zinc-800" />
                                            <div className="h-2 w-3/4 rounded bg-indigo-200 dark:bg-indigo-500/30" />
                                            <div className="h-2 w-5/6 rounded bg-slate-200 dark:bg-zinc-800" />
                                        </div>
                                        <span className="inline-block text-[10px] px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                                            Page-linked citations
                                        </span>
                                    </div>

                                    <div className="col-span-7 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200/70 dark:border-zinc-800 p-3 space-y-2.5">
                                        <div className="flex items-center justify-between text-xs font-semibold">
                                            <span className="flex items-center gap-1.5"><Bot size={13} className="text-indigo-500" /> Local RAG Chat</span>
                                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Ollama</span>
                                        </div>
                                        <div className="ml-auto max-w-[85%] rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-[11px]">
                                            Summarize the key takeaways from my notes.
                                        </div>
                                        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-3 py-2 text-[11px] text-slate-600 dark:text-zinc-300 space-y-1">
                                            <p>Answers are retrieved via pgvector similarity and streamed from your local model.</p>
                                            <span className="inline-block text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">
                                                Grounded in uploaded chunks
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* D. Quick Action Cards */}
                <section className="max-w-7xl mx-auto px-6 md:px-10 py-14">
                    <ScrollReveal>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {QUICK_ACTIONS.map((card) => {
                                const Icon = card.icon
                                return (
                                    <Link
                                        key={card.title}
                                        to={card.to}
                                        className="group p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 hover:border-indigo-400 dark:hover:border-indigo-500 transition-all shadow-sm"
                                    >
                                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3.5 group-hover:scale-105 transition-transform">
                                            <Icon size={20} />
                                        </div>
                                        <h3 className="font-semibold text-sm flex items-center justify-between">
                                            {card.title}
                                            <ArrowRight size={14} className="text-slate-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
                                        </h3>
                                        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 leading-relaxed">{card.desc}</p>
                                    </Link>
                                )
                            })}
                        </div>
                    </ScrollReveal>
                </section>

                {/* E. How It Works */}
                <section id="how-it-works" className="bg-slate-50/70 dark:bg-zinc-900/30 border-y border-slate-100 dark:border-zinc-900 py-16">
                    <div className="max-w-7xl mx-auto px-6 md:px-10">
                        <ScrollReveal>
                            <div className="text-center max-w-2xl mx-auto mb-12">
                                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">How It Works</h2>
                                <p className="text-sm text-slate-500 dark:text-zinc-400 mt-2">
                                    From raw files to cited answers in four local steps.
                                </p>
                            </div>
                        </ScrollReveal>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            {HOW_IT_WORKS.map((item, idx) => {
                                const Icon = item.icon
                                return (
                                    <ScrollReveal key={item.step} delay={idx * 80}>
                                        <div className="h-full p-6 rounded-2xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 shadow-sm">
                                            <div className="flex items-center justify-between mb-4">
                                                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                                    <Icon size={19} />
                                                </div>
                                                <span className="text-xs font-bold text-slate-300 dark:text-zinc-700">{item.step}</span>
                                            </div>
                                            <h3 className="font-semibold text-base mb-1.5">{item.title}</h3>
                                            <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">{item.desc}</p>
                                        </div>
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
                            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-2">
                                Every capability is backed by your local PostgreSQL + pgvector database and Ollama.
                            </p>
                        </div>
                    </ScrollReveal>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {FEATURES.map((f, idx) => {
                            const Icon = f.icon
                            return (
                                <ScrollReveal key={f.title} delay={idx * 60}>
                                    <div className="h-full p-6 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:border-indigo-300 dark:hover:border-zinc-700 transition-colors">
                                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                                            <Icon size={20} />
                                        </div>
                                        <h3 className="font-semibold text-base mb-2">{f.title}</h3>
                                        <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">{f.desc}</p>
                                    </div>
                                </ScrollReveal>
                            )
                        })}
                    </div>
                </section>

                {/* G. System Health & H. Recent Activity */}
                <section id="about" className="bg-slate-50/70 dark:bg-zinc-900/30 border-y border-slate-100 dark:border-zinc-900 py-16">
                    <div className="max-w-7xl mx-auto px-6 md:px-10 space-y-10">
                        {/* System Health */}
                        <div>
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                                <div>
                                    <h2 className="text-xl font-bold tracking-tight">System Health</h2>
                                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">Live status of local services powering your RAG workspace.</p>
                                </div>
                                <button
                                    onClick={loadHealth}
                                    disabled={healthState.status === 'loading'}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:bg-slate-50 dark:hover:bg-zinc-900"
                                >
                                    <RefreshCw size={13} className={healthState.status === 'loading' ? 'animate-spin' : ''} /> Refresh Status
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                {healthItems.map((item) => {
                                    const Icon = item.icon
                                    const dotCls =
                                        item.state === 'ok'
                                            ? 'bg-emerald-500'
                                            : item.state === 'error'
                                                ? 'bg-red-500'
                                                : item.state === 'loading'
                                                    ? 'bg-amber-400 animate-pulse'
                                                    : 'bg-slate-400'
                                    const textCls =
                                        item.state === 'ok'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : item.state === 'error'
                                                ? 'text-red-600 dark:text-red-400'
                                                : 'text-slate-500 dark:text-zinc-400'
                                    return (
                                        <div key={item.label} className="p-4 rounded-xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800">
                                            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 mb-1.5">
                                                <span>{item.label}</span>
                                                <Icon size={15} className="text-indigo-500" />
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`} />
                                                <span className={`text-xs font-semibold truncate ${textCls}`} title={item.value}>
                                                    {item.value}
                                                </span>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>

                        {/* H. Recent Activity (Authenticated) or Introductory Card (Unauthenticated) */}
                        {isAuthenticated ? (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-bold tracking-tight">Recent Activity</h2>
                                    <Link to="/dashboard" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
                                        Open Full Dashboard →
                                    </Link>
                                </div>

                                {recentData.status === 'loading' ? (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {[1, 2, 3].map((n) => (
                                            <div key={n} className="p-5 rounded-2xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 animate-pulse h-36" />
                                        ))}
                                    </div>
                                ) : recentData.status === 'ready' && recentData.data ? (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <ActivityCard
                                            title="Recent Documents"
                                            items={recentData.data.recent_documents}
                                            empty="No documents uploaded yet."
                                            renderItem={(d) => (
                                                <Link key={d.id} to="/documents" className="flex items-center justify-between text-xs py-1.5 hover:text-indigo-600">
                                                    <span className="truncate font-medium">{d.original_filename}</span>
                                                    <span className="text-[11px] text-slate-400 ml-2 shrink-0">{d.status}</span>
                                                </Link>
                                            )}
                                        />
                                        <ActivityCard
                                            title="Recent Conversations"
                                            items={recentData.data.chat_analytics?.recent_chats || []}
                                            empty="No conversations yet."
                                            renderItem={(c) => (
                                                <Link key={c.id} to={`/chat?id=${c.id}`} className="flex items-center justify-between text-xs py-1.5 hover:text-indigo-600">
                                                    <span className="truncate font-medium">{c.title}</span>
                                                    <span className="text-[11px] text-slate-400 ml-2 shrink-0">{c.message_count} msgs</span>
                                                </Link>
                                            )}
                                        />
                                        <ActivityCard
                                            title="Recent Collections"
                                            items={recentData.data.recent_collections}
                                            empty="No collections created yet."
                                            renderItem={(col) => (
                                                <Link key={col.id} to="/collections" className="flex items-center justify-between text-xs py-1.5 hover:text-indigo-600">
                                                    <span className="truncate font-medium">{col.name}</span>
                                                    <span className="text-[11px] text-slate-400 ml-2 shrink-0">{col.document_count} docs</span>
                                                </Link>
                                            )}
                                        />
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-500">Unable to load recent activity right now.</p>
                                )}
                            </div>
                        ) : (
                            <div className="p-6 md:p-8 rounded-2xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                                <div className="space-y-1.5 max-w-xl">
                                    <h3 className="text-lg font-semibold">Ready to build your private knowledge base?</h3>
                                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                                        Create an account or log in to upload documents, organize collections, and chat with your files locally.
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    <Link to="/login" className="px-4 py-2.5 text-sm font-medium rounded-xl border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-900">
                                        Log in
                                    </Link>
                                    <Link to="/register" className="px-5 py-2.5 text-sm font-medium rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white">
                                        Create Account
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {/* I. FAQ Section */}
                <section className="max-w-4xl mx-auto px-6 md:px-10 py-16">
                    <div className="text-center mb-10">
                        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Frequently Asked Questions</h2>
                        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-2">
                            How your local Personal RAG Assistant works under the hood.
                        </p>
                    </div>

                    <div className="space-y-3">
                        {FAQS.map((item, idx) => {
                            const isOpen = openFaq === idx
                            return (
                                <div
                                    key={item.q}
                                    className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden"
                                >
                                    <button
                                        type="button"
                                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                                        className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-zinc-900/50 transition-colors"
                                    >
                                        <span>{item.q}</span>
                                        <ChevronDown size={17} className={`text-slate-400 transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                    {isOpen && (
                                        <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-zinc-400 leading-relaxed border-t border-slate-100 dark:border-zinc-900 pt-3">
                                            {item.a}
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                </section>
            </main>

            {/* J. Footer */}
            <footer className="border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                <div className="max-w-7xl mx-auto px-6 md:px-10 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
                    <div className="space-y-2.5">
                        <Link to="/" className="font-bold text-base tracking-tight flex items-center gap-2">
                            <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                                <Sparkles size={14} />
                            </div>
                            RAG Assistant
                        </Link>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                            Local-first AI knowledge workspace powered by React, Flask, PostgreSQL, pgvector, and Ollama.
                        </p>
                    </div>

                    <div>
                        <h4 className="font-semibold text-xs uppercase tracking-wider text-slate-400 mb-3">Navigation</h4>
                        <ul className="space-y-2 text-xs text-slate-600 dark:text-zinc-400">
                            <li><button onClick={() => scrollToSection('home')} className="hover:text-indigo-600">Home</button></li>
                            <li><button onClick={() => scrollToSection('features')} className="hover:text-indigo-600">Features</button></li>
                            <li><button onClick={() => scrollToSection('how-it-works')} className="hover:text-indigo-600">How It Works</button></li>
                            <li><button onClick={() => scrollToSection('about')} className="hover:text-indigo-600">System Health</button></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="font-semibold text-xs uppercase tracking-wider text-slate-400 mb-3">Privacy</h4>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                            Your documents, embeddings, and chat history stay on your local PostgreSQL and Ollama instances. No external AI APIs are used.
                        </p>
                    </div>

                    <div>
                        <h4 className="font-semibold text-xs uppercase tracking-wider text-slate-400 mb-3">Account</h4>
                        <ul className="space-y-2 text-xs text-slate-600 dark:text-zinc-400">
                            {isAuthenticated ? (
                                <>
                                    <li><Link to="/dashboard" className="hover:text-indigo-600">Dashboard</Link></li>
                                    <li><Link to="/chat" className="hover:text-indigo-600">AI Chat</Link></li>
                                    <li><Link to="/documents" className="hover:text-indigo-600">Documents</Link></li>
                                </>
                            ) : (
                                <>
                                    <li><Link to="/login" className="hover:text-indigo-600">Log in</Link></li>
                                    <li><Link to="/register" className="hover:text-indigo-600">Sign up</Link></li>
                                </>
                            )}
                        </ul>
                    </div>
                </div>
                <div className="border-t border-slate-100 dark:border-zinc-900 py-4 px-6 text-center text-xs text-slate-400">
                    © {new Date().getFullYear()} Personal RAG Assistant. Local AI Knowledge Workspace.
                </div>
            </footer>
        </div>
    )
}

function ActivityCard({ title, items, empty, renderItem }) {
    return (
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
                <Clock size={14} className="text-indigo-500" /> {title}
            </h3>
            {items.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">{empty}</p>
            ) : (
                <div className="divide-y divide-slate-100 dark:divide-zinc-900">
                    {items.slice(0, 4).map(renderItem)}
                </div>
            )}
        </div>
    )
}

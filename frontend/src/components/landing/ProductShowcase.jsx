import {
    LayoutDashboard, MessageSquare, FileText, FolderOpen,
    Search, History, Wrench, Settings, Sparkles, UploadCloud,
    Activity, Database, Layers, Bot, ArrowRight
} from 'lucide-react'
import GlassCard from '../ui/GlassCard'
import StatusBadge from '../ui/StatusBadge'

const SIDEBAR_LINKS = [
    { label: 'Dashboard', icon: LayoutDashboard, active: true },
    { label: 'AI Chat', icon: MessageSquare, active: false },
    { label: 'Documents', icon: FileText, active: false },
    { label: 'Collections', icon: FolderOpen, active: false },
    { label: 'Search', icon: Search, active: false },
    { label: 'History', icon: History, active: false },
    { label: 'AI Tools', icon: Wrench, active: false },
    { label: 'Settings', icon: Settings, active: false },
]

const HEALTH_PREVIEW = [
    { title: 'Backend API', label: 'Flask REST', icon: Activity },
    { title: 'PostgreSQL', label: 'Primary DB', icon: Database },
    { title: 'pgvector', label: 'HNSW Index', icon: Layers },
    { title: 'Ollama', label: 'Local LLM', icon: Bot },
]

const ANALYTICS_BARS = [
    { label: 'Indexed', height: 'h-24', color: 'bg-emerald-500/80' },
    { label: 'Processing', height: 'h-8', color: 'bg-amber-500/80' },
    { label: 'PDF', height: 'h-20', color: 'bg-[#9B87FF]' },
    { label: 'DOCX', height: 'h-12', color: 'bg-[#43D9E8]' },
]

export default function ProductShowcase() {
    return (
        <div className="relative">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-6 -inset-y-6 rounded-[3rem] bg-gradient-to-r from-[#9B87FF]/15 via-transparent to-[#43D9E8]/15 blur-3xl"
            />

            <GlassCard variant="elevated" className="relative overflow-hidden p-3 sm:p-5">
                {/* Floating Browser Window Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-rose-400/90" />
                        <span className="w-3 h-3 rounded-full bg-amber-400/90" />
                        <span className="w-3 h-3 rounded-full bg-emerald-400/90" />
                    </div>
                    <div className="flex-1 max-w-md mx-auto px-4 py-1.5 rounded-full bg-[var(--surface-secondary)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] flex items-center gap-2 truncate">
                        <Search size={12} className="text-[var(--accent-cyan)] shrink-0" />
                        <span className="truncate">Personal RAG Assistant — Workspace Preview</span>
                    </div>
                    <StatusBadge tone="ai" dot={false}>Illustrative Preview</StatusBadge>
                </div>

                {/* Dashboard Composition */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Sidebar */}
                    <div className="lg:col-span-3 rounded-2xl bg-[var(--bg-secondary)]/90 border border-[var(--border-subtle)] p-3 space-y-2">
                        <div className="flex items-center gap-2 px-2 py-1.5 font-bold text-xs">
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#7C6BFF] to-[#43D9E8] flex items-center justify-center text-white">
                                <Sparkles size={12} />
                            </div>
                            <span>RAG Assistant</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
                            {SIDEBAR_LINKS.map((item) => {
                                const Icon = item.icon
                                return (
                                    <div
                                        key={item.label}
                                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium ${
                                            item.active
                                                ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/30'
                                                : 'text-[var(--text-secondary)]'
                                        }`}
                                    >
                                        <Icon size={14} className="shrink-0" />
                                        <span className="truncate">{item.label}</span>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Main AI Workspace Preview */}
                    <div className="lg:col-span-9 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                            <div>
                                <h3 className="text-base font-bold text-[var(--text-primary)]">AI Workspace</h3>
                                <p className="text-[11px] text-[var(--text-muted)]">
                                    Illustrative representation of the authenticated workspace layout.
                                </p>
                            </div>
                            <span className="px-3 py-1 rounded-full bg-gradient-to-r from-[#7C6BFF] to-[#43D9E8] text-white text-[11px] font-medium">
                                + Start New Chat
                            </span>
                        </div>

                        {/* System Health Cards Row */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {HEALTH_PREVIEW.map((card) => {
                                const Icon = card.icon
                                return (
                                    <div
                                        key={card.title}
                                        className="p-3 rounded-2xl bg-[var(--bg-secondary)]/90 border border-[var(--border-subtle)] space-y-1.5"
                                    >
                                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                                            <span>{card.title}</span>
                                            <Icon size={13} className="text-[var(--accent-cyan)]" />
                                        </div>
                                        <p className="text-xs font-semibold text-[var(--text-primary)]">{card.label}</p>
                                    </div>
                                )
                            })}
                        </div>

                        {/* Document Analytics + Quick Upload + Suggested Actions */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                            <div className="md:col-span-6 rounded-2xl bg-[var(--bg-secondary)]/90 border border-[var(--border-subtle)] p-4 flex flex-col justify-between">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-semibold text-[var(--text-primary)]">Document Analytics</span>
                                    <span className="text-[10px] text-[var(--text-muted)]">Sample chart layout</span>
                                </div>
                                <div className="h-32 flex items-end justify-around gap-3 pt-4 border-b border-[var(--border-subtle)] pb-2">
                                    {ANALYTICS_BARS.map((bar) => (
                                        <div key={bar.label} className="flex flex-col items-center gap-1.5 flex-1">
                                            <div className={`w-full max-w-[36px] ${bar.height} rounded-t-lg ${bar.color}`} />
                                            <span className="text-[10px] text-[var(--text-muted)]">{bar.label}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="md:col-span-6 space-y-3">
                                <div className="rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/85 p-4 text-center space-y-1">
                                    <UploadCloud size={22} className="mx-auto text-[var(--accent-primary)]" />
                                    <p className="text-xs font-semibold text-[var(--text-primary)]">Quick Upload</p>
                                    <p className="text-[11px] text-[var(--text-muted)]">Drop PDF, DOCX, TXT, or MD here</p>
                                </div>

                                <div className="rounded-2xl bg-[var(--bg-secondary)]/85 border border-[var(--border-subtle)] p-3.5 space-y-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                        Suggested Actions
                                    </p>
                                    <div className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[var(--surface-primary)]">
                                            <span>Start AI Chat</span>
                                            <ArrowRight size={12} className="text-[var(--accent-cyan)]" />
                                        </div>
                                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[var(--surface-primary)]">
                                            <span>Semantic Search</span>
                                            <ArrowRight size={12} className="text-[var(--accent-primary)]" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </GlassCard>
        </div>
    )
}

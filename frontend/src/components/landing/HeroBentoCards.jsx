import { useState } from 'react'
import {
    Network, FileText, CheckCircle2, Bot, BookOpen, Send,
    Activity, Database, Layers, Cpu, Sparkles, FolderOpen,
    MessageSquare, Search
} from 'lucide-react'
import GlassCard from '../ui/GlassCard'
import StatusBadge from '../ui/StatusBadge'

const GRAPH_NODES = [
    { id: 'doc1', label: 'Research_Paper.pdf', kind: 'Document', x: 'left-3 top-4', accent: 'border-[#9B87FF]/45 text-[var(--accent-primary)]' },
    { id: 'doc2', label: 'AI_Notes.pdf', kind: 'Document', x: 'right-3 top-4', accent: 'border-[#43D9E8]/45 text-[var(--accent-cyan)]' },
    { id: 'chunk1', label: 'Chunk #04', kind: '768-dim Embedding', x: 'left-4 bottom-4', accent: 'border-[#43D9E8]/40 text-[var(--text-primary)]' },
    { id: 'chunk2', label: 'Chunk #11', kind: 'Top-K Retrieval', x: 'right-4 bottom-4', accent: 'border-[#9B87FF]/40 text-[var(--text-primary)]' },
]

export function KnowledgeGraphCard() {
    const [hoveredNode, setHoveredNode] = useState(null)

    return (
        <GlassCard variant="elevated" interactive className="p-4 sm:p-5 space-y-3 h-full">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold tracking-wider text-[var(--accent-cyan)]">
                    :: KNOWLEDGE CONNECTIONS
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-secondary)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    Illustrative Visualization
                </span>
            </div>

            <div className="relative h-52 rounded-2xl bg-[var(--bg-secondary)]/90 border border-[var(--border-subtle)] overflow-hidden">
                <svg
                    viewBox="0 0 360 200"
                    className="w-full h-full"
                    role="img"
                    aria-label="Illustrative AI knowledge graph showing document, chunk, embedding, and retrieval connections"
                >
                    <defs>
                        <linearGradient id="auroraEdge" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#9B87FF" stopOpacity="0.9" />
                            <stop offset="100%" stopColor="#43D9E8" stopOpacity="0.9" />
                        </linearGradient>
                    </defs>
                    <line x1="180" y1="100" x2="72" y2="36" stroke="url(#auroraEdge)" strokeWidth={hoveredNode === 'doc1' ? 3 : 1.75} className="animate-graph-flow" />
                    <line x1="180" y1="100" x2="288" y2="36" stroke="url(#auroraEdge)" strokeWidth={hoveredNode === 'doc2' ? 3 : 1.75} className="animate-graph-flow" />
                    <line x1="180" y1="100" x2="76" y2="164" stroke="url(#auroraEdge)" strokeWidth={hoveredNode === 'chunk1' ? 3 : 1.75} className="animate-graph-flow" />
                    <line x1="180" y1="100" x2="284" y2="164" stroke="url(#auroraEdge)" strokeWidth={hoveredNode === 'chunk2' ? 3 : 1.75} className="animate-graph-flow" />
                    <line x1="72" y1="36" x2="76" y2="164" stroke="rgba(155,135,255,0.28)" strokeWidth="1" />
                    <line x1="288" y1="36" x2="284" y2="164" stroke="rgba(67,217,232,0.28)" strokeWidth="1" />
                </svg>

                {/* Center Retrieval Core */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                    <div className="animate-node-pulse px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#7C6BFF] to-[#43D9E8] text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-[0_0_24px_rgba(155,135,255,0.5)]">
                        <Network size={12} /> Retrieval
                    </div>
                </div>

                {GRAPH_NODES.map((node) => (
                    <button
                        key={node.id}
                        type="button"
                        onMouseEnter={() => setHoveredNode(node.id)}
                        onMouseLeave={() => setHoveredNode(null)}
                        onFocus={() => setHoveredNode(node.id)}
                        onBlur={() => setHoveredNode(null)}
                        className={`absolute ${node.x} px-2.5 py-1.5 rounded-2xl aurora-glass text-left transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] cursor-default ${node.accent}`}
                    >
                        <p className="text-[10px] font-semibold leading-tight">{node.label}</p>
                        <p className="text-[9px] text-[var(--text-muted)]">{node.kind}</p>
                    </button>
                ))}
            </div>
        </GlassCard>
    )
}

const DOC_STAGES = [
    'Text extraction',
    'Chunk generation',
    'Embedding generation',
    'Indexed status',
]

export function DocumentIntelligenceCard() {
    return (
        <GlassCard variant="elevated" interactive className="p-4 sm:p-5 space-y-3.5 h-full">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold tracking-wider text-[var(--accent-primary)]">
                    :: DOCUMENT INTELLIGENCE
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-secondary)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    Illustrative Sample
                </span>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--bg-secondary)]/90 border border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#9B87FF]/15 border border-[#9B87FF]/30 flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                        <FileText size={16} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs font-semibold truncate text-[var(--text-primary)]">Research_Paper.pdf</p>
                        <p className="text-[10px] text-[var(--text-muted)]">Sample PDF • Vector pipeline</p>
                    </div>
                </div>
                <StatusBadge tone="ok" dot={false}>Indexed</StatusBadge>
            </div>

            <div className="grid grid-cols-2 gap-2">
                {DOC_STAGES.map((stage) => (
                    <div
                        key={stage}
                        className="px-2.5 py-2 rounded-xl bg-[var(--surface-secondary)]/70 border border-[var(--border-subtle)] flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]"
                    >
                        <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                        <span className="truncate">{stage}</span>
                    </div>
                ))}
            </div>
        </GlassCard>
    )
}

export function AIChatPreviewCard() {
    return (
        <GlassCard variant="elevated" interactive className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 h-full">
            <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                    <span className="text-xs font-semibold flex items-center gap-2 text-[var(--text-primary)]">
                        <Bot size={15} className="text-[var(--accent-cyan)] motion-ai-pulse rounded-full" />
                        AI Workspace Conversation
                    </span>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/25 font-medium">
                        Illustrative Preview
                    </span>
                </div>

                <div className="ml-auto max-w-[86%] rounded-2xl rounded-br-sm bg-gradient-to-r from-[#7C6BFF] to-[#43D9E8] text-white px-3.5 py-2.5 text-xs shadow-sm">
                    Summarize the main findings in this research paper.
                </div>

                <div className="rounded-2xl rounded-bl-sm bg-[var(--bg-secondary)]/90 border border-[var(--border-subtle)] p-3.5 text-xs text-[var(--text-secondary)] space-y-2.5 leading-relaxed">
                    <p>
                        Here is a summary of the key findings, based on the document&apos;s content.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] border border-[var(--accent-primary)]/25">
                            <BookOpen size={10} /> Research_Paper.pdf · Page 4
                        </span>
                    </div>
                </div>
            </div>

            <div className="px-3.5 py-2 rounded-full bg-[var(--surface-secondary)]/85 border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] flex items-center justify-between">
                <span>Glassy chat composer (sign in to chat with your files)</span>
                <span className="w-6 h-6 rounded-full bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] flex items-center justify-center">
                    <Send size={11} />
                </span>
            </div>
        </GlassCard>
    )
}

export function SystemIntelligenceCard({ healthState, summaryData }) {
    const statusMap = (() => {
        if (healthState.status === 'loading') {
            return [
                { label: 'Backend API', value: 'Loading', tone: 'warning', pulse: true, icon: Activity },
                { label: 'PostgreSQL', value: 'Loading', tone: 'warning', pulse: true, icon: Database },
                { label: 'pgvector', value: 'Loading', tone: 'warning', pulse: true, icon: Layers },
                { label: 'Ollama', value: 'Loading', tone: 'warning', pulse: true, icon: Bot },
                { label: 'Language Model', value: 'Loading', tone: 'warning', pulse: true, icon: Cpu },
            ]
        }
        if (healthState.status === 'error' || !healthState.data) {
            return [
                { label: 'Backend API', value: 'Disconnected', tone: 'error', icon: Activity },
                { label: 'PostgreSQL', value: 'Unknown', tone: 'neutral', icon: Database },
                { label: 'pgvector', value: 'Unknown', tone: 'neutral', icon: Layers },
                { label: 'Ollama', value: 'Unknown', tone: 'neutral', icon: Bot },
                { label: 'Language Model', value: 'Unknown', tone: 'neutral', icon: Cpu },
            ]
        }
        const d = healthState.data
        const sys = summaryData?.system_health
        const items = [
            { label: 'Backend API', value: d.backend === 'ok' ? 'Connected' : 'Degraded', tone: d.backend === 'ok' ? 'ok' : 'error', icon: Activity },
            { label: 'PostgreSQL', value: d.postgresql === 'ok' ? 'Connected' : 'Disconnected', tone: d.postgresql === 'ok' ? 'ok' : 'error', icon: Database },
            { label: 'pgvector', value: d.pgvector === 'ok' ? 'Connected' : 'Degraded', tone: d.pgvector === 'ok' ? 'ok' : 'error', icon: Layers },
            { label: 'Ollama', value: d.ollama === 'ok' ? 'Connected' : 'Disconnected', tone: d.ollama === 'ok' ? 'ok' : 'error', icon: Bot },
            {
                label: 'Language Model',
                value: d.selected_model || 'Unknown',
                tone: d.selected_model ? (d.ollama === 'ok' ? 'ai' : 'neutral') : 'neutral',
                icon: Cpu,
            },
        ]
        if (sys?.embedding_model) {
            items.push({
                label: 'Embedding Model',
                value: sys.embedding_model,
                tone: sys.embedding_model_available ? 'ai' : 'warning',
                icon: Sparkles,
            })
        }
        return items
    })()

    return (
        <GlassCard variant="elevated" className="p-4 sm:p-5 space-y-3 h-full">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold tracking-wider text-[var(--accent-cyan)]">
                    :: AI SYSTEM STATUS
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">Live endpoint</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {statusMap.map((item) => {
                    const Icon = item.icon
                    return (
                        <div
                            key={item.label}
                            className="px-3 py-2.5 rounded-2xl bg-[var(--bg-secondary)]/85 border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                        >
                            <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5 truncate">
                                <Icon size={13} className="text-[var(--accent-primary)] shrink-0" />
                                <span className="truncate">{item.label}</span>
                            </span>
                            <StatusBadge tone={item.tone} pulse={item.pulse}>
                                <span className="truncate max-w-[100px]" title={item.value}>{item.value}</span>
                            </StatusBadge>
                        </div>
                    )
                })}
            </div>
        </GlassCard>
    )
}

export function KnowledgeStatsCard({ isAuthenticated, summaryData }) {
    const docStats = summaryData?.document_analytics
    const chatStats = summaryData?.chat_analytics
    const colCount = summaryData?.recent_collections?.length

    const items = isAuthenticated && docStats
        ? [
            { label: 'Documents', value: String(docStats.total_documents), icon: FileText },
            { label: 'Indexed Documents', value: String(docStats.indexed_documents), icon: CheckCircle2 },
            { label: 'Knowledge Chunks', value: String(docStats.total_chunks), icon: Layers },
            { label: 'Collections', value: colCount !== undefined ? String(colCount) : 'Active', icon: FolderOpen },
            { label: 'AI Conversations', value: String(chatStats?.total_conversations ?? 0), icon: MessageSquare },
            { label: 'Semantic Retrieval', value: 'pgvector HNSW', icon: Search },
        ]
        : [
            { label: 'Documents', value: 'PDF, DOCX, TXT, MD', icon: FileText },
            { label: 'Indexed Documents', value: 'Vector-ready pipeline', icon: CheckCircle2 },
            { label: 'Knowledge Chunks', value: 'Structured sections', icon: Layers },
            { label: 'Collections', value: 'Scoped workspaces', icon: FolderOpen },
            { label: 'AI Conversations', value: 'Saved chat history', icon: MessageSquare },
            { label: 'Semantic Retrieval', value: 'Cosine similarity', icon: Search },
        ]

    return (
        <GlassCard variant="elevated" className="p-4 sm:p-5 space-y-3 h-full">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold tracking-wider text-[var(--accent-primary)]">
                    :: KNOWLEDGE ARCHITECTURE
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">
                    {isAuthenticated && docStats ? 'Your workspace' : 'Platform capabilities'}
                </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {items.map((item) => {
                    const Icon = item.icon
                    return (
                        <div
                            key={item.label}
                            className="p-3 rounded-2xl bg-[var(--bg-secondary)]/85 border border-[var(--border-subtle)] space-y-1"
                        >
                            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                                <span className="truncate">{item.label}</span>
                                <Icon size={13} className="text-[var(--accent-cyan)] shrink-0" />
                            </div>
                            <p className="text-xs font-semibold text-[var(--text-primary)] truncate" title={item.value}>
                                {item.value}
                            </p>
                        </div>
                    )
                })}
            </div>
        </GlassCard>
    )
}

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    Search as SearchIcon, Sparkles, FileText,
    ExternalLink, ChevronLeft, ChevronRight, Loader2, AlertCircle, SlidersHorizontal
} from 'lucide-react'
import { searchKnowledgeBase, getDocuments, getCollections } from '../services/api'
import GlassCard from '../components/ui/GlassCard'
import StatusBadge from '../components/ui/StatusBadge'
import { Button } from '../components/ui/button'
import EmptyState from '../components/ui/EmptyState'

const EXAMPLE_QUERIES = [
    'Explain heuristic search.',
    'Find information about artificial neural networks.',
    'Where is database normalization explained?',
    'Find the section discussing cybersecurity threats.',
]

export default function Search() {
    const navigate = useNavigate()

    const [query, setQuery] = useState('')
    const [submittedQuery, setSubmittedQuery] = useState('')
    const [mode, setMode] = useState('semantic')
    const [collectionId, setCollectionId] = useState('')
    const [documentId, setDocumentId] = useState('')
    const [fileType, setFileType] = useState('all')
    const [page, setPage] = useState(1)
    const perPage = 8

    const [documents, setDocuments] = useState([])
    const [collections, setCollections] = useState([])

    const [results, setResults] = useState([])
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(0)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        getDocuments().then(docs => setDocuments(docs.filter(d => d.status === 'Indexed'))).catch(() => {})
        getCollections().then(setCollections).catch(() => {})
    }, [])

    const runSearch = async (targetQuery, targetPage = 1, targetMode = mode) => {
        const clean = (targetQuery || '').trim()
        if (!clean) return

        setIsLoading(true)
        setError('')
        setSubmittedQuery(clean)
        setPage(targetPage)

        try {
            const data = await searchKnowledgeBase({
                query: clean,
                mode: targetMode,
                collection_id: collectionId ? parseInt(collectionId, 10) : null,
                document_id: documentId ? parseInt(documentId, 10) : null,
                file_type: fileType,
                page: targetPage,
                per_page: perPage,
            })
            setResults(data.results || [])
            setTotal(data.total || 0)
            setTotalPages(data.total_pages || 0)
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Search failed.')
            setResults([])
            setTotal(0)
            setTotalPages(0)
        } finally {
            setIsLoading(false)
        }
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        runSearch(query, 1, mode)
    }

    const handleExampleClick = (example) => {
        setQuery(example)
        runSearch(example, 1, mode)
    }

    const handleModeChange = (nextMode) => {
        setMode(nextMode)
        if (submittedQuery) runSearch(submittedQuery, 1, nextMode)
    }

    const handleOpenDocument = (item) => {
        if (item.file_type === 'pdf') {
            const pageParam = item.page_number ? `?page=${item.page_number}` : ''
            navigate(`/documents/${item.document_id}/viewer${pageParam}`)
        } else {
            navigate('/documents')
        }
    }

    const formatRelevance = (score, currentMode) => {
        if (currentMode === 'semantic') {
            return `${Math.round(Math.min(1, Math.max(0, score)) * 100)}% match`
        }
        return `Score ${score.toFixed(2)}`
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 motion-cinematic-enter">
            <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Semantic Search</h1>
                <p className="text-[var(--text-secondary)] mt-1 text-sm">
                    Search across your uploaded documents by meaning using Ollama embeddings and pgvector.
                </p>
            </div>

            <GlassCard variant="elevated" className="p-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative flex-1">
                            <SearchIcon size={17} className="absolute left-3.5 top-3 text-[var(--accent-cyan)]" />
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Ask a natural language query or search keywords..."
                                className="aurora-input w-full pl-10 pr-4 py-2.5 text-sm rounded-xl"
                            />
                        </div>
                        <Button type="submit" variant="aurora" size="lg" disabled={isLoading || !query.trim()}>
                            {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                            Search
                        </Button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                        <div className="flex items-center gap-1 bg-[var(--surface-secondary)] p-1 rounded-xl">
                            <button
                                type="button"
                                onClick={() => handleModeChange('semantic')}
                                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${mode === 'semantic' ? 'bg-[var(--accent-primary)] text-white shadow-sm' : 'text-[var(--text-secondary)]'}`}
                            >
                                Semantic (pgvector)
                            </button>
                            <button
                                type="button"
                                onClick={() => handleModeChange('keyword')}
                                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${mode === 'keyword' ? 'bg-[var(--accent-primary)] text-white shadow-sm' : 'text-[var(--text-secondary)]'}`}
                            >
                                Keyword
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <SlidersHorizontal size={14} className="text-[var(--text-muted)]" />
                            <select
                                value={collectionId}
                                onChange={(e) => { setCollectionId(e.target.value); if (e.target.value) setDocumentId('') }}
                                className="aurora-input text-xs rounded-xl px-2.5 py-1.5 cursor-pointer"
                            >
                                <option value="">All Collections</option>
                                {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>

                            <select
                                value={documentId}
                                onChange={(e) => { setDocumentId(e.target.value); if (e.target.value) setCollectionId('') }}
                                className="aurora-input text-xs rounded-xl px-2.5 py-1.5 max-w-[180px] cursor-pointer"
                            >
                                <option value="">All Documents</option>
                                {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                            </select>

                            <select
                                value={fileType}
                                onChange={(e) => setFileType(e.target.value)}
                                className="aurora-input text-xs rounded-xl px-2.5 py-1.5 cursor-pointer"
                            >
                                <option value="all">All Types</option>
                                <option value="pdf">PDF</option>
                                <option value="docx">DOCX</option>
                                <option value="txt">TXT</option>
                                <option value="md">MD</option>
                            </select>
                        </div>
                    </div>
                </form>
            </GlassCard>

            {!submittedQuery && (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[var(--text-muted)]">Try:</span>
                    {EXAMPLE_QUERIES.map(ex => (
                        <button
                            key={ex}
                            onClick={() => handleExampleClick(ex)}
                            className="btn-floating text-xs px-3 py-1.5 rounded-full aurora-glass text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:border-[var(--border-hover)] cursor-pointer"
                        >
                            {ex}
                        </button>
                    ))}
                </div>
            )}

            {error && (
                <GlassCard className="p-4 border-rose-500/30 flex items-center gap-2 text-sm text-rose-500">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                </GlassCard>
            )}

            {submittedQuery && !isLoading && !error && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>
                            {total} result{total === 1 ? '' : 's'} for <strong className="text-[var(--text-primary)]">"{submittedQuery}"</strong> ({mode} mode)
                        </span>
                        {totalPages > 1 && <span>Page {page} of {totalPages}</span>}
                    </div>

                    {results.length === 0 ? (
                        <EmptyState
                            icon={FileText}
                            title="No matching passages found"
                            description="Try broader keywords or switch between Semantic and Keyword search modes."
                        />
                    ) : (
                        <div className="space-y-3">
                            {results.map((item) => (
                                <GlassCard key={item.chunk_id} interactive className="p-5">
                                    <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <FileText size={16} className="text-[var(--accent-primary)] shrink-0" />
                                            <span className="font-semibold text-sm truncate">{item.document_name}</span>
                                            <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                                                {item.file_type}
                                            </span>
                                            {item.page_number && (
                                                <StatusBadge tone="ai" dot={false}>Page {item.page_number}</StatusBadge>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-3 shrink-0">
                                            <StatusBadge tone="ok" dot={false}>
                                                {formatRelevance(item.relevance_score, mode)}
                                            </StatusBadge>
                                            <button
                                                onClick={() => handleOpenDocument(item)}
                                                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-cyan)] hover:underline cursor-pointer"
                                            >
                                                Open Document <ExternalLink size={13} />
                                            </button>
                                        </div>
                                    </div>

                                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line line-clamp-4">
                                        {item.content}
                                    </p>
                                </GlassCard>
                            ))}
                        </div>
                    )}

                    {totalPages > 1 && (
                        <div className="flex items-center justify-between pt-2">
                            <Button variant="glass" size="sm" onClick={() => runSearch(submittedQuery, page - 1, mode)} disabled={page <= 1 || isLoading}>
                                <ChevronLeft size={14} /> Previous
                            </Button>
                            <span className="text-xs text-[var(--text-muted)]">Page {page} of {totalPages}</span>
                            <Button variant="glass" size="sm" onClick={() => runSearch(submittedQuery, page + 1, mode)} disabled={page >= totalPages || isLoading}>
                                Next <ChevronRight size={14} />
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

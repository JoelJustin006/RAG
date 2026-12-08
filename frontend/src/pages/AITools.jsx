import { useState, useEffect, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import {
    Sparkles, Loader2, CheckCircle2, XCircle, ChevronLeft, ChevronRight,
    Eye, Award, AlertCircle, BookOpen, RefreshCw, FileText, HelpCircle,
    Layers, GraduationCap, GitCompare, ChevronDown
} from 'lucide-react'
import { getDocuments, getSourcePreview, getSettings } from '../services/api'
import { useAIToolsJobs, JOB_STATUS } from '../context/AIToolsJobContext'
import GlassCard from '../components/ui/GlassCard'
import StatusBadge from '../components/ui/StatusBadge'
import { Button } from '../components/ui/button'
import EmptyState from '../components/ui/EmptyState'
import { CardSkeleton } from '../components/ui/Skeleton'

const TABS = [
    { id: 'summarizer', label: 'Summarizer', icon: FileText },
    { id: 'quiz', label: 'Quiz Generator', icon: HelpCircle },
    { id: 'flashcards', label: 'Flashcards', icon: Layers },
    { id: 'study', label: 'Study Mode', icon: GraduationCap },
    { id: 'compare', label: 'Compare Docs', icon: GitCompare },
]

export default function AITools() {
    const { activeToolTab, setActiveToolTab, jobs } = useAIToolsJobs()
    const [documents, setDocuments] = useState([])
    const [selectedDocId, setSelectedDocId] = useState('')
    const [loadingDocs, setLoadingDocs] = useState(true)
    const [docsError, setDocsError] = useState('')
    const [llmProvider, setLlmProvider] = useState(null)

    const [quizHistory, setQuizHistory] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('rag_quiz_history') || '[]')
        } catch {
            return []
        }
    })

    const loadDocuments = useCallback(async () => {
        setLoadingDocs(true)
        setDocsError('')
        try {
            const docs = await getDocuments()
            const list = Array.isArray(docs) ? docs : []
            const indexed = list.filter((d) => d.status === 'Indexed')
            setDocuments(indexed)
            if (indexed.length > 0) {
                setSelectedDocId((prev) => {
                    if (prev && indexed.some((d) => String(d.id) === String(prev))) return prev
                    return String(indexed[0].id)
                })
            }
        } catch (err) {
            setDocsError(err.response?.data?.error || 'Failed to load your indexed documents.')
        } finally {
            setLoadingDocs(false)
        }
    }, [])

    useEffect(() => {
        loadDocuments()
    }, [loadDocuments])

    useEffect(() => {
        let active = true
        getSettings()
            .then((data) => {
                if (active && data?.providers?.llm_provider) {
                    setLlmProvider(data.providers.llm_provider.toLowerCase())
                }
            })
            .catch(() => {
                // Non-fatal: keep neutral fallback label if settings fetch fails
            })
        return () => {
            active = false
        }
    }, [])

    const providerLabel = llmProvider === 'gemini' ? 'Gemini' : llmProvider === 'ollama' ? 'Ollama' : 'AI'

    const recordQuizScore = (docName, score, total, difficulty) => {
        const next = [
            { docName, score, total, pct: Math.round((score / total) * 100), difficulty, date: new Date().toISOString() },
            ...quizHistory,
        ].slice(0, 20)
        setQuizHistory(next)
        localStorage.setItem('rag_quiz_history', JSON.stringify(next))
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6 motion-cinematic-enter">
            <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI Tools</h1>
                <p className="text-[var(--text-secondary)] mt-1 text-sm">
                    Grounded study, summarization, quiz, flashcard, and document comparison tools powered by {providerLabel}.
                </p>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
                {TABS.map((tab) => {
                    const Icon = tab.icon
                    const active = activeToolTab === tab.id
                    const tabJob = jobs[tab.id]
                    const isTabBusy = tabJob?.status === JOB_STATUS.GENERATING
                    return (
                        <Button
                            key={tab.id}
                            variant={active ? 'aurora' : 'glass'}
                            size="sm"
                            onClick={() => setActiveToolTab(tab.id)}
                        >
                            {isTabBusy ? <Loader2 size={14} className="animate-spin" /> : <Icon size={15} />}
                            {tab.label}
                        </Button>
                    )
                })}
            </div>

            {loadingDocs ? (
                <div className="space-y-4">
                    <CardSkeleton lines={2} />
                    <CardSkeleton lines={4} />
                </div>
            ) : docsError ? (
                <GlassCard className="p-6 border-rose-500/30 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm text-rose-500">
                        <AlertCircle size={16} />
                        <span>{docsError}</span>
                    </div>
                    <Button variant="glass" size="sm" onClick={loadDocuments}>
                        <RefreshCw size={14} /> Retry
                    </Button>
                </GlassCard>
            ) : documents.length === 0 ? (
                <EmptyState
                    icon={Sparkles}
                    title="No indexed documents available"
                    description="Upload and index at least one document in the Documents tab to use AI Tools."
                />
            ) : (
                <>
                    {activeToolTab !== 'compare' && selectedDocId && (
                        <SourcePreviewCard documentId={selectedDocId} />
                    )}
                    {activeToolTab === 'summarizer' && (
                        <SummarizerTool documents={documents} selectedDocId={selectedDocId} setSelectedDocId={setSelectedDocId} providerLabel={providerLabel} />
                    )}
                    {activeToolTab === 'quiz' && (
                        <QuizTool documents={documents} selectedDocId={selectedDocId} setSelectedDocId={setSelectedDocId} onQuizComplete={recordQuizScore} />
                    )}
                    {activeToolTab === 'flashcards' && (
                        <FlashcardTool documents={documents} selectedDocId={selectedDocId} setSelectedDocId={setSelectedDocId} />
                    )}
                    {activeToolTab === 'study' && (
                        <StudyModeTool
                            documents={documents}
                            selectedDocId={selectedDocId}
                            setSelectedDocId={setSelectedDocId}
                            quizHistory={quizHistory}
                            onOpenQuiz={() => setActiveToolTab('quiz')}
                            onOpenFlashcards={() => setActiveToolTab('flashcards')}
                        />
                    )}
                    {activeToolTab === 'compare' && (
                        <CompareTool documents={documents} />
                    )}
                </>
            )}
        </div>
    )
}

function JobStatusBanner({ job, label, onRetry }) {
    if (!job || job.status === JOB_STATUS.IDLE) return null

    if (job.status === JOB_STATUS.GENERATING) {
        return (
            <GlassCard className="p-4 flex flex-wrap items-center justify-between gap-3 border-[var(--accent-cyan)]/35">
                <div className="flex items-center gap-3 text-sm text-[var(--text-primary)]">
                    <Loader2 size={18} className="animate-spin text-[var(--accent-cyan)] shrink-0" />
                    <div>
                        <p className="font-medium">Generating {label}...</p>
                        <p className="text-xs text-[var(--text-muted)]">
                            You can switch to Documents, Chat, or Collections — generation will continue in the background.
                        </p>
                    </div>
                </div>
                <StatusBadge tone="ai" pulse>Generating</StatusBadge>
            </GlassCard>
        )
    }

    if (job.status === JOB_STATUS.FAILED && job.error) {
        return (
            <GlassCard className="p-4 border-rose-500/30 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-rose-500 flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{job.error}</span>
                </div>
                <div className="flex items-center gap-2">
                    <StatusBadge tone="error">Failed</StatusBadge>
                    <Button type="button" variant="glass" size="sm" onClick={onRetry}>
                        <RefreshCw size={14} /> Retry
                    </Button>
                </div>
            </GlassCard>
        )
    }

    if (job.status === JOB_STATUS.COMPLETED) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <StatusBadge tone="ok">Completed</StatusBadge>
                    <span>{job.result?.document_name || 'Ready'}</span>
                </div>
            </div>
        )
    }

    return null
}

function SourcePreviewCard({ documentId }) {
    const [preview, setPreview] = useState(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [expanded, setExpanded] = useState(false)

    useEffect(() => {
        if (!documentId) return
        let active = true
        setLoading(true)
        setError('')
        getSourcePreview(documentId)
            .then((data) => {
                if (active) setPreview(data)
            })
            .catch((err) => {
                if (active) {
                    setPreview(null)
                    setError(err.response?.data?.error || 'Unable to preview academic source.')
                }
            })
            .finally(() => {
                if (active) setLoading(false)
            })
        return () => {
            active = false
        }
    }, [documentId])

    if (loading && !preview) {
        return (
            <GlassCard className="px-4 py-3 text-xs text-[var(--text-muted)] flex items-center gap-2">
                <Loader2 size={14} className="animate-spin text-[var(--accent-cyan)]" /> Inspecting extracted academic source...
            </GlassCard>
        )
    }

    if (error) {
        return (
            <GlassCard className="px-4 py-3 border-amber-500/30 text-xs text-amber-600 dark:text-amber-300 flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0" /> {error}
            </GlassCard>
        )
    }

    if (!preview) return null

    const topics = Array.isArray(preview.detected_topics) ? preview.detected_topics : []
    const chunks = Array.isArray(preview.chunks) ? preview.chunks : []

    return (
        <GlassCard className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <StatusBadge tone="ai" dot={false}>Verified Source</StatusBadge>
                    <span className="font-semibold text-[var(--text-primary)]">{preview.document_name}</span>
                    <span className="text-[var(--text-muted)]">•</span>
                    <span className="text-[var(--text-secondary)]">{preview.pages_available} pages</span>
                    <span className="text-[var(--text-muted)]">•</span>
                    <span className="text-[var(--text-secondary)]">{preview.retrieved_chunks_count} academic chunks sampled</span>
                </div>
                <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    className="text-xs font-medium text-[var(--accent-primary)] hover:underline flex items-center gap-1 cursor-pointer"
                >
                    {expanded ? 'Hide retrieved text' : 'Preview retrieved academic text'}
                    <ChevronDown size={14} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
                </button>
            </div>

            {topics.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[var(--text-muted)] mr-1">Detected topics:</span>
                    {topics.slice(0, 6).map((t) => (
                        <StatusBadge key={t} tone="neutral" dot={false} className="text-[10px]">
                            {t}
                        </StatusBadge>
                    ))}
                </div>
            )}

            {expanded && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)] max-h-60 overflow-y-auto">
                    {chunks.map((c) => (
                        <div key={c.chunk_id} className="p-3 rounded-xl bg-[var(--surface-secondary)]/70 border border-[var(--border-subtle)] text-xs space-y-1">
                            <span className="text-[10px] font-semibold text-[var(--accent-cyan)]">
                                Page {c.page_number || 'N/A'} • Chunk #{c.chunk_id}
                            </span>
                            <p className="text-[var(--text-secondary)] leading-relaxed line-clamp-4">{c.preview}</p>
                        </div>
                    ))}
                </div>
            )}
        </GlassCard>
    )
}

function CitationBadges({ citations }) {
    if (!citations || citations.length === 0) return null
    const unique = []
    const seen = new Set()
    for (const c of citations) {
        const key = `${c.document_name}-${c.page_number}`
        if (!seen.has(key)) {
            seen.add(key)
            unique.push(c)
        }
    }
    return (
        <div className="mt-4 pt-3 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-2 flex items-center gap-1">
                <BookOpen size={12} /> Grounded Sources
            </p>
            <div className="flex flex-wrap gap-1.5">
                {unique.map((c, i) => (
                    <StatusBadge key={i} tone="ai" dot={false}>
                        {c.document_name}{c.page_number ? ` • Page ${c.page_number}` : ''}
                    </StatusBadge>
                ))}
            </div>
        </div>
    )
}

function SummarizerTool({ documents, selectedDocId, setSelectedDocId, providerLabel = 'AI' }) {
    const { jobs, startSummarizer, retryJob } = useAIToolsJobs()
    const job = jobs.summarizer
    const loading = job.status === JOB_STATUS.GENERATING

    const [scope, setScope] = useState(() => job.params?.scope || 'complete')
    const [style, setStyle] = useState(() => job.params?.style || 'detailed')
    const [pageStart, setPageStart] = useState(() => String(job.params?.page_start || '1'))
    const [pageEnd, setPageEnd] = useState(() => String(job.params?.page_end || '5'))
    const [sectionQuery, setSectionQuery] = useState(() => job.params?.section_query || '')

    useEffect(() => {
        if (job.status !== JOB_STATUS.IDLE && job.documentIds?.[0]) {
            setSelectedDocId(job.documentIds[0])
        }
    }, [job.id])

    const handleRun = async (e) => {
        e.preventDefault()
        if (loading) return
        await startSummarizer({
            document_id: parseInt(selectedDocId, 10),
            scope,
            style,
            page_start: scope === 'pages' ? parseInt(pageStart, 10) : null,
            page_end: scope === 'pages' ? parseInt(pageEnd, 10) : null,
            section_query: scope === 'section' ? sectionQuery : null,
        })
    }

    const result = job.result

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <GlassCard className="lg:col-span-4 p-5 h-fit">
                <form onSubmit={handleRun} className="space-y-4">
                    <h2 className="font-semibold text-base">Document Summarizer</h2>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Document</label>
                        <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            {documents.map((d) => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Scope</label>
                        <select value={scope} onChange={(e) => setScope(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            <option value="complete">Complete Document</option>
                            <option value="pages">Selected Pages</option>
                            <option value="section">Individual Section / Topic</option>
                        </select>
                    </div>
                    {scope === 'pages' && (
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="block text-xs text-[var(--text-muted)] mb-1">From Page</label>
                                <input type="number" min="1" value={pageStart} onChange={(e) => setPageStart(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                            </div>
                            <div>
                                <label className="block text-xs text-[var(--text-muted)] mb-1">To Page</label>
                                <input type="number" min="1" value={pageEnd} onChange={(e) => setPageEnd(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                            </div>
                        </div>
                    )}
                    {scope === 'section' && (
                        <div>
                            <label className="block text-xs text-[var(--text-muted)] mb-1">Section / Topic</label>
                            <input type="text" value={sectionQuery} onChange={(e) => setSectionQuery(e.target.value)} disabled={loading} placeholder="e.g., Intelligent Agents" className="aurora-input w-full px-3 py-2 text-sm rounded-xl" required />
                        </div>
                    )}
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Summary Format</label>
                        <select value={style} onChange={(e) => setStyle(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            <option value="short">Short Summary</option>
                            <option value="detailed">Detailed Summary</option>
                            <option value="bullets">Bullet-Point Summary</option>
                        </select>
                    </div>
                    <Button type="submit" variant="aurora" disabled={loading} className="w-full">
                        {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                        {loading ? 'Summarizing...' : 'Generate Summary'}
                    </Button>
                </form>
            </GlassCard>

            <div className="lg:col-span-8 space-y-4">
                <JobStatusBanner job={job} label="summary" onRetry={() => retryJob('summarizer')} />
                <GlassCard className="p-6">
                    {!result && !loading && job.status !== JOB_STATUS.FAILED && (
                        <p className="text-sm text-[var(--text-muted)] text-center py-16">Choose your summary options and click Generate Summary.</p>
                    )}
                    {loading && (
                        <div className="flex items-center justify-center py-16 text-[var(--text-secondary)] gap-2 text-sm">
                            <Loader2 size={18} className="animate-spin text-[var(--accent-cyan)]" /> Generating grounded summary with {providerLabel}...
                        </div>
                    )}
                    {result && !loading && (
                        <div>
                            <div className="prose prose-sm dark:prose-invert max-w-none">
                                <ReactMarkdown>{result.summary}</ReactMarkdown>
                            </div>
                            <CitationBadges citations={result.citations} />
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    )
}

function QuizTool({ documents, selectedDocId, setSelectedDocId, onQuizComplete }) {
    const { jobs, quizUi, setQuizUi, startQuiz, retryJob } = useAIToolsJobs()
    const job = jobs.quiz
    const isGenerating = job.status === JOB_STATUS.GENERATING

    const [difficulty, setDifficulty] = useState(() => job.params?.difficulty || 'medium')
    const [numQuestions, setNumQuestions] = useState(() => String(job.params?.num_questions || 5))
    const [topic, setTopic] = useState(() => job.params?.topic || '')

    useEffect(() => {
        if (job.status !== JOB_STATUS.IDLE && job.documentIds?.[0]) {
            setSelectedDocId(job.documentIds[0])
        }
    }, [job.id])

    const handleGenerate = async (e) => {
        e.preventDefault()
        if (isGenerating) return
        await startQuiz({
            document_id: parseInt(selectedDocId, 10),
            difficulty,
            num_questions: Math.max(1, Math.min(10, parseInt(numQuestions, 10) || 5)),
            topic: topic.trim() || null,
        })
    }

    const quiz = job.result
    const { answers, submitted } = quizUi
    const score = quiz ? quiz.questions.reduce((acc, q, idx) => acc + (answers[idx] === q.correct_index ? 1 : 0), 0) : 0

    const handleSubmitQuiz = () => {
        setQuizUi((prev) => ({ ...prev, submitted: true }))
        if (quiz?.questions?.length) {
            onQuizComplete(quiz.document_name, score, quiz.questions.length, job.params?.difficulty || difficulty)
        }
    }

    return (
        <div className="space-y-6">
            <GlassCard className="p-5">
                <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Document</label>
                        <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} disabled={isGenerating} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            {documents.map((d) => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Difficulty</label>
                        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} disabled={isGenerating} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            <option value="easy">Easy</option>
                            <option value="medium">Medium</option>
                            <option value="hard">Hard</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Questions</label>
                        <input type="number" min="1" max="10" value={numQuestions} onChange={(e) => setNumQuestions(e.target.value)} disabled={isGenerating} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Topic (optional)</label>
                        <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={isGenerating} placeholder="All topics" className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                    </div>
                    <Button type="submit" variant="aurora" disabled={isGenerating}>
                        {isGenerating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                        {isGenerating ? 'Generating quiz...' : 'Generate Quiz'}
                    </Button>
                </form>
            </GlassCard>

            <JobStatusBanner job={job} label="quiz" onRetry={() => retryJob('quiz')} />

            {quiz && (
                <div className="space-y-4">
                    {submitted && (
                        <GlassCard variant="elevated" className="p-4 border-[var(--accent-primary)]/40 flex items-center gap-2 text-[var(--accent-primary)] font-semibold">
                            <Award size={20} /> Score: {score} / {quiz.questions.length} ({Math.round((score / quiz.questions.length) * 100)}%)
                        </GlassCard>
                    )}

                    {quiz.questions.map((q, qIdx) => (
                        <GlassCard key={qIdx} className="p-5 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                                <p className="font-medium text-sm">{qIdx + 1}. {q.question}</p>
                                {q.page_number && <StatusBadge tone="neutral" dot={false}>Page {q.page_number}</StatusBadge>}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {(q.options || []).map((opt, oIdx) => {
                                    const selected = answers[qIdx] === oIdx
                                    const isCorrect = q.correct_index === oIdx
                                    let cls = 'border-[var(--border-subtle)] hover:border-[var(--border-hover)] bg-[var(--surface-secondary)]/45'
                                    if (submitted) {
                                        if (isCorrect) cls = 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                        else if (selected) cls = 'border-rose-500 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                    } else if (selected) {
                                        cls = 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                                    }
                                    return (
                                        <button
                                            key={oIdx}
                                            type="button"
                                            disabled={submitted}
                                            onClick={() => setQuizUi((prev) => ({ ...prev, answers: { ...prev.answers, [qIdx]: oIdx } }))}
                                            className={`btn-floating text-left px-3.5 py-2.5 text-sm rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${cls}`}
                                        >
                                            <span>{opt}</span>
                                            {submitted && isCorrect && <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />}
                                            {submitted && selected && !isCorrect && <XCircle size={16} className="text-rose-500 shrink-0" />}
                                        </button>
                                    )
                                })}
                            </div>
                            {submitted && q.explanation && (
                                <p className="text-xs text-[var(--text-secondary)] bg-[var(--surface-secondary)] p-3 rounded-xl">
                                    <strong>Explanation:</strong> {q.explanation}
                                </p>
                            )}
                        </GlassCard>
                    ))}

                    {!submitted && quiz.questions.length > 0 && (
                        <Button variant="aurora" size="lg" onClick={handleSubmitQuiz}>
                            Submit & Calculate Score
                        </Button>
                    )}
                </div>
            )}
        </div>
    )
}

function FlashcardTool({ documents, selectedDocId, setSelectedDocId }) {
    const { jobs, flashcardsUi, setFlashcardsUi, startFlashcards, retryJob } = useAIToolsJobs()
    const job = jobs.flashcards
    const loading = job.status === JOB_STATUS.GENERATING

    const [numCards, setNumCards] = useState(() => String(job.params?.num_cards || 6))
    const [topic, setTopic] = useState(() => job.params?.topic || '')

    useEffect(() => {
        if (job.status !== JOB_STATUS.IDLE && job.documentIds?.[0]) {
            setSelectedDocId(job.documentIds[0])
        }
    }, [job.id])

    const handleGenerate = async (e) => {
        e.preventDefault()
        if (loading) return
        await startFlashcards({
            document_id: parseInt(selectedDocId, 10),
            num_cards: Math.max(1, Math.min(12, parseInt(numCards, 10) || 6)),
            topic: topic.trim() || null,
        })
    }

    const deck = job.result
    const cards = deck?.flashcards || []
    const { index, revealed, reviewed } = flashcardsUi
    const current = cards[index]

    const handleReveal = () => {
        setFlashcardsUi((prev) => ({
            ...prev,
            revealed: true,
            reviewed: prev.reviewed.includes(index) ? prev.reviewed : [...prev.reviewed, index],
        }))
    }

    const goTo = (nextIdx) => {
        setFlashcardsUi((prev) => ({ ...prev, index: nextIdx, revealed: false }))
    }

    return (
        <div className="space-y-6">
            <GlassCard className="p-5">
                <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Document</label>
                        <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            {documents.map((d) => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Number of Cards</label>
                        <input type="number" min="1" max="12" value={numCards} onChange={(e) => setNumCards(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Topic (optional)</label>
                        <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={loading} placeholder="All topics" className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                    </div>
                    <Button type="submit" variant="aurora" disabled={loading}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                        {loading ? 'Generating...' : 'Generate Flashcards'}
                    </Button>
                </form>
            </GlassCard>

            <JobStatusBanner job={job} label="flashcards" onRetry={() => retryJob('flashcards')} />

            {current && (
                <div className="max-w-2xl mx-auto space-y-4">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>Card {index + 1} of {cards.length}</span>
                        <span>Study Progress: {reviewed.length} / {cards.length} reviewed</span>
                    </div>
                    <div className="h-2 bg-[var(--surface-secondary)] rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#695CE7] to-[#42D6E8] transition-all" style={{ width: `${(reviewed.length / cards.length) * 100}%` }} />
                    </div>

                    <GlassCard variant="elevated" className="p-8 min-h-[250px] flex flex-col justify-between">
                        <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-4">
                            <span>{current.source_document || deck.document_name}</span>
                            {current.page_number && <StatusBadge tone="ai" dot={false}>Page {current.page_number}</StatusBadge>}
                        </div>

                        <div className="my-auto text-center space-y-4">
                            <p className="text-lg font-semibold">{current.question}</p>
                            {revealed ? (
                                <div className="p-4 rounded-xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 text-sm">
                                    {current.answer}
                                </div>
                            ) : (
                                <Button variant="aurora" onClick={handleReveal}>
                                    <Eye size={16} /> Reveal Answer
                                </Button>
                            )}
                        </div>

                        <div className="flex items-center justify-between pt-6 mt-6 border-t border-[var(--border-subtle)]">
                            <Button variant="glass" size="sm" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0}>
                                <ChevronLeft size={14} /> Previous
                            </Button>
                            <Button variant="glass" size="sm" onClick={() => goTo(Math.min(cards.length - 1, index + 1))} disabled={index >= cards.length - 1}>
                                Next <ChevronRight size={14} />
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            )}
        </div>
    )
}

function StudyModeTool({ documents, selectedDocId, setSelectedDocId, quizHistory, onOpenQuiz, onOpenFlashcards }) {
    const { jobs, studyUi, setStudyUi, startStudy, retryJob } = useAIToolsJobs()
    const job = jobs.study
    const loading = job.status === JOB_STATUS.GENERATING

    const [topic, setTopic] = useState(() => job.params?.topic || '')

    useEffect(() => {
        if (job.status !== JOB_STATUS.IDLE && job.documentIds?.[0]) {
            setSelectedDocId(job.documentIds[0])
        }
    }, [job.id])

    const handleRun = async (customAction = studyUi.action, evalAnswer = false) => {
        if (loading) return
        setStudyUi((prev) => ({ ...prev, action: customAction }))
        await startStudy(
            {
                document_id: parseInt(selectedDocId, 10),
                action: customAction,
                topic: topic.trim() || null,
                question: evalAnswer ? studyUi.askedQuestion : null,
                user_answer: evalAnswer ? studyUi.userAnswer : null,
            },
            { evalAnswer }
        )
    }

    const result = job.result
    const avgPct = quizHistory.length
        ? Math.round(quizHistory.reduce((s, q) => s + q.pct, 0) / quizHistory.length)
        : 0

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-4">
                <GlassCard className="p-5 space-y-4">
                    <h2 className="font-semibold text-base">Interactive Study Mode</h2>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Document</label>
                        <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            {documents.map((d) => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Topic / Concept (optional)</label>
                        <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={loading} placeholder="e.g., Four approaches to AI" className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                        <Button variant="aurora" size="sm" onClick={() => handleRun('ask_me', false)} disabled={loading}>
                            Ask Me a Question
                        </Button>
                        <Button variant="glass" size="sm" onClick={() => handleRun('explain', false)} disabled={loading}>
                            Explain Concept
                        </Button>
                        <Button variant="glass" size="sm" onClick={() => handleRun('revision_notes', false)} disabled={loading}>
                            Generate Revision Notes
                        </Button>
                    </div>
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex gap-2">
                        <Button variant="outline" size="xs" className="flex-1" onClick={onOpenQuiz}>Practice Quiz</Button>
                        <Button variant="outline" size="xs" className="flex-1" onClick={onOpenFlashcards}>Flashcards</Button>
                    </div>
                </GlassCard>

                <GlassCard className="p-5 space-y-3">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                        <Award size={16} className="text-[var(--accent-cyan)]" /> Quiz Performance
                    </h3>
                    {quizHistory.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)]">Complete a practice quiz to track your score history.</p>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="p-2.5 rounded-xl bg-[var(--surface-secondary)]">
                                    <p className="text-[var(--text-muted)]">Quizzes Taken</p>
                                    <p className="font-semibold text-base">{quizHistory.length}</p>
                                </div>
                                <div className="p-2.5 rounded-xl bg-[var(--surface-secondary)]">
                                    <p className="text-[var(--text-muted)]">Average Score</p>
                                    <p className="font-semibold text-base">{avgPct}%</p>
                                </div>
                            </div>
                            <div className="space-y-1.5 max-h-36 overflow-y-auto">
                                {quizHistory.slice(0, 5).map((q, i) => (
                                    <div key={i} className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                                        <span className="truncate max-w-[160px]">{q.docName}</span>
                                        <span className="font-medium text-[var(--accent-primary)]">{q.score}/{q.total} ({q.pct}%)</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </GlassCard>
            </div>

            <div className="lg:col-span-8 space-y-4">
                <JobStatusBanner job={job} label="study material" onRetry={() => retryJob('study')} />
                <GlassCard className="p-6 space-y-4">
                    {loading && (
                        <div className="flex items-center justify-center py-16 text-[var(--text-secondary)] gap-2 text-sm">
                            <Loader2 size={18} className="animate-spin text-[var(--accent-cyan)]" /> Preparing study material...
                        </div>
                    )}
                    {!result && !loading && job.status !== JOB_STATUS.FAILED && (
                        <p className="text-sm text-[var(--text-muted)] text-center py-16">Select a study action on the left to begin.</p>
                    )}
                    {result && !loading && (
                        <>
                            <div className="prose prose-sm dark:prose-invert max-w-none">
                                <ReactMarkdown>{result.content}</ReactMarkdown>
                            </div>

                            {studyUi.action === 'ask_me' && studyUi.askedQuestion && (
                                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                                    <label className="block text-xs font-medium text-[var(--text-secondary)]">Your Answer</label>
                                    <textarea
                                        rows={3}
                                        value={studyUi.userAnswer}
                                        onChange={(e) => setStudyUi((prev) => ({ ...prev, userAnswer: e.target.value }))}
                                        placeholder="Type your answer to check it against the document..."
                                        className="aurora-input w-full px-3 py-2 text-sm rounded-xl"
                                    />
                                    <Button variant="aurora" size="sm" onClick={() => handleRun('ask_me', true)} disabled={!studyUi.userAnswer.trim() || loading}>
                                        Check My Answer
                                    </Button>
                                </div>
                            )}
                            <CitationBadges citations={result.citations} />
                        </>
                    )}
                </GlassCard>
            </div>
        </div>
    )
}

function CompareTool({ documents }) {
    const { jobs, startCompare, retryJob } = useAIToolsJobs()
    const job = jobs.compare
    const loading = job.status === JOB_STATUS.GENERATING

    const [doc1, setDoc1] = useState(() => job.documentIds?.[0] || (documents[0]?.id ? String(documents[0].id) : ''))
    const [doc2, setDoc2] = useState(() => job.documentIds?.[1] || (documents[1]?.id ? String(documents[1].id) : ''))

    const handleCompare = async (e) => {
        e.preventDefault()
        if (loading) return
        await startCompare({
            document_id_1: parseInt(doc1, 10),
            document_id_2: parseInt(doc2, 10),
        })
    }

    if (documents.length < 2) {
        return (
            <EmptyState
                icon={GitCompare}
                title="Need at least 2 indexed documents"
                description="Upload and index at least two documents to compare them side by side."
            />
        )
    }

    const result = job.result

    return (
        <div className="space-y-6">
            <GlassCard className="p-5">
                <form onSubmit={handleCompare} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Document A</label>
                        <select value={doc1} onChange={(e) => setDoc1(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            {documents.map((d) => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Document B</label>
                        <select value={doc2} onChange={(e) => setDoc2(e.target.value)} disabled={loading} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                            {documents.map((d) => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                        </select>
                    </div>
                    <Button type="submit" variant="aurora" disabled={loading || doc1 === doc2}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : <GitCompare size={16} />}
                        {loading ? 'Comparing...' : 'Compare Documents'}
                    </Button>
                </form>
            </GlassCard>

            <JobStatusBanner job={job} label="document comparison" onRetry={() => retryJob('compare')} />

            {result && !loading && (
                <GlassCard className="p-6">
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{result.comparison}</ReactMarkdown>
                    </div>
                    <CitationBadges citations={result.citations} />
                </GlassCard>
            )}
        </div>
    )
}

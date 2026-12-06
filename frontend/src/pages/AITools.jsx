import { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import {
    FileText, HelpCircle, Layers, GraduationCap, GitCompare,
    Sparkles, Loader2, CheckCircle2, XCircle, ChevronLeft, ChevronRight,
    Eye, Award, AlertCircle, BookOpen
} from 'lucide-react'
import {
    getDocuments, summarizeDocument, generateQuiz,
    generateFlashcards, studyAssist, compareDocuments
} from '../services/api'

const TABS = [
    { id: 'summarizer', label: 'Summarizer', icon: FileText },
    { id: 'quiz', label: 'Quiz Generator', icon: HelpCircle },
    { id: 'flashcards', label: 'Flashcards', icon: Layers },
    { id: 'study', label: 'Study Mode', icon: GraduationCap },
    { id: 'compare', label: 'Compare Docs', icon: GitCompare },
]

export default function AITools() {
    const [activeTab, setActiveTab] = useState('summarizer')
    const [documents, setDocuments] = useState([])
    const [selectedDocId, setSelectedDocId] = useState('')

    // Quiz performance history persisted in localStorage
    const [quizHistory, setQuizHistory] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('rag_quiz_history') || '[]')
        } catch {
            return []
        }
    })

    useEffect(() => {
        getDocuments()
            .then(docs => {
                const indexed = docs.filter(d => d.status === 'Indexed')
                setDocuments(indexed)
                if (indexed.length > 0) setSelectedDocId(String(indexed[0].id))
            })
            .catch(() => {})
    }, [])

    const recordQuizScore = (docName, score, total, difficulty) => {
        const next = [
            { docName, score, total, pct: Math.round((score / total) * 100), difficulty, date: new Date().toISOString() },
            ...quizHistory,
        ].slice(0, 20)
        setQuizHistory(next)
        localStorage.setItem('rag_quiz_history', JSON.stringify(next))
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-300">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">AI Tools</h1>
                <p className="text-slate-500 dark:text-zinc-400 mt-1">
                    Grounded study, summarization, quiz, flashcard, and document comparison tools powered by Ollama.
                </p>
            </div>

            {/* Tool Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
                {TABS.map(tab => {
                    const Icon = tab.icon
                    const active = activeTab === tab.id
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${active
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-indigo-300'
                            }`}
                        >
                            <Icon size={16} /> {tab.label}
                        </button>
                    )
                })}
            </div>

            {documents.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800">
                    <Sparkles className="w-10 h-10 mx-auto text-indigo-500 opacity-50 mb-3" />
                    <p className="text-sm text-slate-500">Upload and index at least one document in the Documents tab to use AI Tools.</p>
                </div>
            ) : (
                <>
                    {activeTab === 'summarizer' && (
                        <SummarizerTool documents={documents} selectedDocId={selectedDocId} setSelectedDocId={setSelectedDocId} />
                    )}
                    {activeTab === 'quiz' && (
                        <QuizTool documents={documents} selectedDocId={selectedDocId} setSelectedDocId={setSelectedDocId} onQuizComplete={recordQuizScore} />
                    )}
                    {activeTab === 'flashcards' && (
                        <FlashcardTool documents={documents} selectedDocId={selectedDocId} setSelectedDocId={setSelectedDocId} />
                    )}
                    {activeTab === 'study' && (
                        <StudyModeTool
                            documents={documents}
                            selectedDocId={selectedDocId}
                            setSelectedDocId={setSelectedDocId}
                            quizHistory={quizHistory}
                            onOpenQuiz={() => setActiveTab('quiz')}
                            onOpenFlashcards={() => setActiveTab('flashcards')}
                        />
                    )}
                    {activeTab === 'compare' && (
                        <CompareTool documents={documents} />
                    )}
                </>
            )}
        </div>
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
        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-zinc-800">
            <p className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-1">
                <BookOpen size={12} /> Grounded Sources
            </p>
            <div className="flex flex-wrap gap-1.5">
                {unique.map((c, i) => (
                    <span key={i} className="text-xs px-2.5 py-1 rounded-md bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300">
                        {c.document_name}{c.page_number ? ` • Page ${c.page_number}` : ''}
                    </span>
                ))}
            </div>
        </div>
    )
}

function SummarizerTool({ documents, selectedDocId, setSelectedDocId }) {
    const [scope, setScope] = useState('complete')
    const [style, setStyle] = useState('detailed')
    const [pageStart, setPageStart] = useState('1')
    const [pageEnd, setPageEnd] = useState('5')
    const [sectionQuery, setSectionQuery] = useState('')
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState(null)
    const [error, setError] = useState('')

    const handleRun = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError('')
        try {
            const data = await summarizeDocument({
                document_id: parseInt(selectedDocId, 10),
                scope,
                style,
                page_start: scope === 'pages' ? parseInt(pageStart, 10) : null,
                page_end: scope === 'pages' ? parseInt(pageEnd, 10) : null,
                section_query: scope === 'section' ? sectionQuery : null,
            })
            setResult(data)
        } catch (err) {
            setError(err.response?.data?.error || err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleRun} className="lg:col-span-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4 h-fit">
                <h2 className="font-semibold text-base">Document Summarizer</h2>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Document</label>
                    <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                        {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Scope</label>
                    <select value={scope} onChange={(e) => setScope(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                        <option value="complete">Complete Document</option>
                        <option value="pages">Selected Pages</option>
                        <option value="section">Individual Section / Topic</option>
                    </select>
                </div>
                {scope === 'pages' && (
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="block text-xs text-slate-500 mb-1">From Page</label>
                            <input type="number" min="1" value={pageStart} onChange={(e) => setPageStart(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 mb-1">To Page</label>
                            <input type="number" min="1" value={pageEnd} onChange={(e) => setPageEnd(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                        </div>
                    </div>
                )}
                {scope === 'section' && (
                    <div>
                        <label className="block text-xs text-slate-500 mb-1">Section / Topic</label>
                        <input type="text" value={sectionQuery} onChange={(e) => setSectionQuery(e.target.value)} placeholder="e.g., Computer Networks Module 1" className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" required />
                    </div>
                )}
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Summary Format</label>
                    <select value={style} onChange={(e) => setStyle(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                        <option value="short">Short Summary</option>
                        <option value="detailed">Detailed Summary</option>
                        <option value="bullets">Bullet-Point Summary</option>
                    </select>
                </div>
                <button type="submit" disabled={loading} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-xl flex items-center justify-center gap-2">
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    {loading ? 'Summarizing...' : 'Generate Summary'}
                </button>
            </form>

            <div className="lg:col-span-8 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6">
                {error && <div className="text-sm text-red-500 flex items-center gap-2"><AlertCircle size={16} /> {error}</div>}
                {!result && !loading && !error && (
                    <p className="text-sm text-slate-500 text-center py-16">Choose your summary options and click Generate Summary.</p>
                )}
                {loading && (
                    <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
                        <Loader2 size={18} className="animate-spin text-indigo-500" /> Generating grounded summary with Ollama...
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
            </div>
        </div>
    )
}

function QuizTool({ documents, selectedDocId, setSelectedDocId, onQuizComplete }) {
    const [difficulty, setDifficulty] = useState('medium')
    const [numQuestions, setNumQuestions] = useState('5')
    const [topic, setTopic] = useState('')
    const [loading, setLoading] = useState(false)
    const [quiz, setQuiz] = useState(null)
    const [answers, setAnswers] = useState({})
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState('')

    const handleGenerate = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError('')
        setAnswers({})
        setSubmitted(false)
        try {
            const data = await generateQuiz({
                document_id: parseInt(selectedDocId, 10),
                difficulty,
                num_questions: parseInt(numQuestions, 10),
                topic: topic.trim() || null,
            })
            setQuiz(data)
        } catch (err) {
            setError(err.response?.data?.error || err.message)
        } finally {
            setLoading(false)
        }
    }

    const score = quiz ? quiz.questions.reduce((acc, q, idx) => acc + (answers[idx] === q.correct_index ? 1 : 0), 0) : 0

    const handleSubmitQuiz = () => {
        setSubmitted(true)
        if (quiz?.questions?.length) {
            onQuizComplete(quiz.document_name, score, quiz.questions.length, difficulty)
        }
    }

    return (
        <div className="space-y-6">
            <form onSubmit={handleGenerate} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Document</label>
                    <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                        {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Difficulty</label>
                    <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Questions</label>
                    <input type="number" min="1" max="10" value={numQuestions} onChange={(e) => setNumQuestions(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Topic (optional)</label>
                    <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="All topics" className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                </div>
                <button type="submit" disabled={loading} className="py-2 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2">
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    {loading ? 'Generating...' : 'Generate Quiz'}
                </button>
            </form>

            {error && <div className="text-sm text-red-500 flex items-center gap-2"><AlertCircle size={16} /> {error}</div>}

            {quiz && (
                <div className="space-y-4">
                    {submitted && (
                        <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-900 flex items-center justify-between">
                            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-semibold">
                                <Award size={20} /> Score: {score} / {quiz.questions.length} ({Math.round((score / quiz.questions.length) * 100)}%)
                            </div>
                        </div>
                    )}

                    {quiz.questions.map((q, qIdx) => (
                        <div key={qIdx} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                                <p className="font-medium text-sm text-slate-900 dark:text-zinc-100">
                                    {qIdx + 1}. {q.question}
                                </p>
                                {q.page_number && (
                                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-900 text-slate-500 shrink-0">
                                        Page {q.page_number}
                                    </span>
                                )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {(q.options || []).map((opt, oIdx) => {
                                    const selected = answers[qIdx] === oIdx
                                    const isCorrect = q.correct_index === oIdx
                                    let cls = 'border-slate-200 dark:border-zinc-800 hover:border-indigo-400'
                                    if (submitted) {
                                        if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                        else if (selected) cls = 'border-red-500 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300'
                                    } else if (selected) {
                                        cls = 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                                    }
                                    return (
                                        <button
                                            key={oIdx}
                                            type="button"
                                            disabled={submitted}
                                            onClick={() => setAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                                            className={`text-left px-3.5 py-2.5 text-sm rounded-xl border transition-colors flex items-center justify-between gap-2 ${cls}`}
                                        >
                                            <span>{opt}</span>
                                            {submitted && isCorrect && <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />}
                                            {submitted && selected && !isCorrect && <XCircle size={16} className="text-red-500 shrink-0" />}
                                        </button>
                                    )
                                })}
                            </div>
                            {submitted && q.explanation && (
                                <p className="text-xs text-slate-600 dark:text-zinc-400 bg-slate-50 dark:bg-zinc-900 p-3 rounded-lg">
                                    <strong>Explanation:</strong> {q.explanation}
                                </p>
                            )}
                        </div>
                    ))}

                    {!submitted && quiz.questions.length > 0 && (
                        <button
                            onClick={handleSubmitQuiz}
                            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-xl"
                        >
                            Submit & Calculate Score
                        </button>
                    )}
                </div>
            )}
        </div>
    )
}

function FlashcardTool({ documents, selectedDocId, setSelectedDocId }) {
    const [numCards, setNumCards] = useState('6')
    const [topic, setTopic] = useState('')
    const [loading, setLoading] = useState(false)
    const [deck, setDeck] = useState(null)
    const [index, setIndex] = useState(0)
    const [revealed, setRevealed] = useState(false)
    const [reviewed, setReviewed] = useState(new Set())
    const [error, setError] = useState('')

    const handleGenerate = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError('')
        setIndex(0)
        setRevealed(false)
        setReviewed(new Set())
        try {
            const data = await generateFlashcards({
                document_id: parseInt(selectedDocId, 10),
                num_cards: parseInt(numCards, 10),
                topic: topic.trim() || null,
            })
            setDeck(data)
        } catch (err) {
            setError(err.response?.data?.error || err.message)
        } finally {
            setLoading(false)
        }
    }

    const cards = deck?.flashcards || []
    const current = cards[index]

    const handleReveal = () => {
        setRevealed(true)
        setReviewed(prev => new Set(prev).add(index))
    }

    const goTo = (nextIdx) => {
        setIndex(nextIdx)
        setRevealed(false)
    }

    return (
        <div className="space-y-6">
            <form onSubmit={handleGenerate} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Document</label>
                    <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                        {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Number of Cards</label>
                    <input type="number" min="1" max="12" value={numCards} onChange={(e) => setNumCards(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Topic (optional)</label>
                    <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="All topics" className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                </div>
                <button type="submit" disabled={loading} className="py-2 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2">
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    {loading ? 'Generating...' : 'Generate Flashcards'}
                </button>
            </form>

            {error && <div className="text-sm text-red-500 flex items-center gap-2"><AlertCircle size={16} /> {error}</div>}

            {current && (
                <div className="max-w-2xl mx-auto space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Card {index + 1} of {cards.length}</span>
                        <span>Study Progress: {reviewed.size} / {cards.length} reviewed</span>
                    </div>
                    <div className="h-2 bg-slate-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-600 transition-all" style={{ width: `${(reviewed.size / cards.length) * 100}%` }} />
                    </div>

                    <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 min-h-[240px] flex flex-col justify-between shadow-sm">
                        <div className="flex items-center justify-between text-xs text-slate-400 mb-4">
                            <span>{current.source_document || deck.document_name}</span>
                            {current.page_number && <span>Page {current.page_number}</span>}
                        </div>

                        <div className="my-auto text-center space-y-4">
                            <p className="text-lg font-semibold text-slate-900 dark:text-zinc-100">{current.question}</p>
                            {revealed ? (
                                <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-900 text-sm text-slate-800 dark:text-zinc-200">
                                    {current.answer}
                                </div>
                            ) : (
                                <button onClick={handleReveal} className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl">
                                    <Eye size={16} /> Reveal Answer
                                </button>
                            )}
                        </div>

                        <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-100 dark:border-zinc-800">
                            <button onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-800 disabled:opacity-40">
                                <ChevronLeft size={14} /> Previous
                            </button>
                            <button onClick={() => goTo(Math.min(cards.length - 1, index + 1))} disabled={index >= cards.length - 1} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-800 disabled:opacity-40">
                                Next <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

function StudyModeTool({ documents, selectedDocId, setSelectedDocId, quizHistory, onOpenQuiz, onOpenFlashcards }) {
    const [action, setAction] = useState('explain')
    const [topic, setTopic] = useState('')
    const [askedQuestion, setAskedQuestion] = useState('')
    const [userAnswer, setUserAnswer] = useState('')
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState(null)
    const [error, setError] = useState('')

    const handleRun = async (customAction = action, evalAnswer = false) => {
        setLoading(true)
        setError('')
        try {
            const data = await studyAssist({
                document_id: parseInt(selectedDocId, 10),
                action: customAction,
                topic: topic.trim() || null,
                question: evalAnswer ? askedQuestion : null,
                user_answer: evalAnswer ? userAnswer : null,
            })
            setResult(data)
            if (customAction === 'ask_me' && !evalAnswer) {
                setAskedQuestion(data.content)
                setUserAnswer('')
            }
        } catch (err) {
            setError(err.response?.data?.error || err.message)
        } finally {
            setLoading(false)
        }
    }

    const avgPct = quizHistory.length
        ? Math.round(quizHistory.reduce((s, q) => s + q.pct, 0) / quizHistory.length)
        : 0

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-4">
                <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
                    <h2 className="font-semibold text-base">Interactive Study Mode</h2>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">Document</label>
                        <select value={selectedDocId} onChange={(e) => setSelectedDocId(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                            {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">Topic / Concept (optional)</label>
                        <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g., Context-Free Grammars" className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                        <button onClick={() => { setAction('ask_me'); handleRun('ask_me', false) }} disabled={loading} className="py-2 px-3 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white">
                            Ask Me a Question
                        </button>
                        <button onClick={() => { setAction('explain'); handleRun('explain', false) }} disabled={loading} className="py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-900">
                            Explain Concept
                        </button>
                        <button onClick={() => { setAction('revision_notes'); handleRun('revision_notes', false) }} disabled={loading} className="py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-900">
                            Generate Revision Notes
                        </button>
                    </div>
                    <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex gap-2">
                        <button onClick={onOpenQuiz} className="flex-1 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-zinc-900 hover:bg-indigo-50 hover:text-indigo-600">
                            Practice Quiz
                        </button>
                        <button onClick={onOpenFlashcards} className="flex-1 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-zinc-900 hover:bg-indigo-50 hover:text-indigo-600">
                            Flashcards
                        </button>
                    </div>
                </div>

                {/* Quiz Performance Tracker */}
                <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                    <h3 className="font-semibold text-sm flex items-center gap-2"><Award size={16} className="text-indigo-500" /> Quiz Performance</h3>
                    {quizHistory.length === 0 ? (
                        <p className="text-xs text-slate-500">Complete a practice quiz to track your score history.</p>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-900">
                                    <p className="text-slate-400">Quizzes Taken</p>
                                    <p className="font-semibold text-base">{quizHistory.length}</p>
                                </div>
                                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-900">
                                    <p className="text-slate-400">Average Score</p>
                                    <p className="font-semibold text-base">{avgPct}%</p>
                                </div>
                            </div>
                            <div className="space-y-1.5 max-h-36 overflow-y-auto">
                                {quizHistory.slice(0, 5).map((q, i) => (
                                    <div key={i} className="flex items-center justify-between text-xs text-slate-600 dark:text-zinc-400">
                                        <span className="truncate max-w-[160px]">{q.docName}</span>
                                        <span className="font-medium text-indigo-600">{q.score}/{q.total} ({q.pct}%)</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>

            <div className="lg:col-span-8 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
                {error && <div className="text-sm text-red-500 flex items-center gap-2"><AlertCircle size={16} /> {error}</div>}
                {loading && (
                    <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
                        <Loader2 size={18} className="animate-spin text-indigo-500" /> Preparing study material...
                    </div>
                )}
                {!result && !loading && !error && (
                    <p className="text-sm text-slate-500 text-center py-16">Select a study action on the left to begin.</p>
                )}
                {result && !loading && (
                    <>
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                            <ReactMarkdown>{result.content}</ReactMarkdown>
                        </div>

                        {action === 'ask_me' && askedQuestion && (
                            <div className="pt-4 border-t border-slate-200 dark:border-zinc-800 space-y-2">
                                <label className="block text-xs font-medium text-slate-500">Your Answer</label>
                                <textarea
                                    rows={3}
                                    value={userAnswer}
                                    onChange={(e) => setUserAnswer(e.target.value)}
                                    placeholder="Type your answer to check it against the document..."
                                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl"
                                />
                                <button
                                    onClick={() => handleRun('ask_me', true)}
                                    disabled={!userAnswer.trim() || loading}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-medium rounded-lg"
                                >
                                    Check My Answer
                                </button>
                            </div>
                        )}
                        <CitationBadges citations={result.citations} />
                    </>
                )}
            </div>
        </div>
    )
}

function CompareTool({ documents }) {
    const [doc1, setDoc1] = useState(documents[0]?.id ? String(documents[0].id) : '')
    const [doc2, setDoc2] = useState(documents[1]?.id ? String(documents[1].id) : '')
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState(null)
    const [error, setError] = useState('')

    const handleCompare = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError('')
        try {
            const data = await compareDocuments({
                document_id_1: parseInt(doc1, 10),
                document_id_2: parseInt(doc2, 10),
            })
            setResult(data)
        } catch (err) {
            setError(err.response?.data?.error || err.message)
        } finally {
            setLoading(false)
        }
    }

    if (documents.length < 2) {
        return (
            <div className="text-center py-14 bg-white dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800">
                <GitCompare className="w-10 h-10 mx-auto text-slate-300 mb-3" />
                <p className="text-sm text-slate-500">Upload and index at least 2 documents to compare them side by side.</p>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <form onSubmit={handleCompare} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Document A</label>
                    <select value={doc1} onChange={(e) => setDoc1(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                        {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Document B</label>
                    <select value={doc2} onChange={(e) => setDoc2(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                        {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                    </select>
                </div>
                <button type="submit" disabled={loading || doc1 === doc2} className="py-2 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2">
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <GitCompare size={16} />}
                    {loading ? 'Comparing...' : 'Compare Documents'}
                </button>
            </form>

            {error && <div className="text-sm text-red-500 flex items-center gap-2"><AlertCircle size={16} /> {error}</div>}

            {result && (
                <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6">
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{result.comparison}</ReactMarkdown>
                    </div>
                    <CitationBadges citations={result.citations} />
                </div>
            )}
        </div>
    )
}

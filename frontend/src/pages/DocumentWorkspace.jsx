import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { ArrowLeft, Send, Bot, Square, BookOpen, Sparkles } from 'lucide-react'
import PDFViewer from '../components/PDFViewer'
import api, { streamChatMessage } from '../services/api'

export default function DocumentWorkspace() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const initialPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)

    const [document, setDocument] = useState(null)
    const [error, setError] = useState(false)
    const [currentPage, setCurrentPage] = useState(initialPage)
    const [highlightText, setHighlightText] = useState('')

    const [messages, setMessages] = useState([])
    const [input, setInput] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [chatId, setChatId] = useState(null)
    const messagesEndRef = useRef(null)
    const textareaRef = useRef(null)
    const abortControllerRef = useRef(null)
    const isSubmittingRef = useRef(false)

    useEffect(() => {
        api.get(`/documents/${id}`)
            .then(res => setDocument(res.data))
            .catch(() => setError(true))
    }, [id])

    const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    useEffect(() => scrollToBottom(), [messages, isLoading])

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto'
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`
        }
    }, [input])

    const stopGeneration = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort()
            abortControllerRef.current = null
        }
        isSubmittingRef.current = false
        setIsLoading(false)
        setMessages(prev => {
            if (prev.length === 0) return prev
            const last = prev[prev.length - 1]
            if (!last.isStreaming) return prev
            return [...prev.slice(0, -1), { ...last, isStreaming: false, content: last.content || '_Generation stopped._' }]
        })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!input.trim() || isLoading || isSubmittingRef.current) return
        isSubmittingRef.current = true

        const userQuery = input.trim()
        setInput('')
        setMessages(prev => [
            ...prev,
            { role: 'user', content: userQuery },
            { role: 'assistant', content: '', isStreaming: true }
        ])
        setIsLoading(true)

        const controller = new AbortController()
        abortControllerRef.current = controller

        try {
            await streamChatMessage(
                userQuery,
                chatId,
                parseInt(id, 10),
                (meta) => {
                    if (!chatId && meta.chat_id) setChatId(meta.chat_id)
                    setMessages(prev => {
                        if (prev.length === 0) return prev
                        const last = prev[prev.length - 1]
                        return [...prev.slice(0, -1), { ...last, sources: meta.sources }]
                    })
                },
                (token) => {
                    setMessages(prev => {
                        if (prev.length === 0) return prev
                        const last = prev[prev.length - 1]
                        return [...prev.slice(0, -1), { ...last, content: last.content + token }]
                    })
                },
                (err) => {
                    setMessages(prev => {
                        if (prev.length === 0) return prev
                        const last = prev[prev.length - 1]
                        const prefix = last.content ? `${last.content}\n\n` : ''
                        return [...prev.slice(0, -1), { ...last, content: `${prefix}Error: ${err}`, isError: true, isStreaming: false }]
                    })
                },
                controller.signal,
                () => {
                    setMessages(prev => {
                        if (prev.length === 0) return prev
                        const last = prev[prev.length - 1]
                        if (!last.isStreaming) return prev
                        return [...prev.slice(0, -1), { ...last, isStreaming: false, content: last.content || '_Generation stopped._' }]
                    })
                }
            )
        } finally {
            setMessages(prev => {
                if (prev.length === 0) return prev
                const last = prev[prev.length - 1]
                if (!last.isStreaming) return prev
                return [...prev.slice(0, -1), { ...last, isStreaming: false }]
            })
            isSubmittingRef.current = false
            setIsLoading(false)
            abortControllerRef.current = null
        }
    }

    const handleCitationClick = (src) => {
        if (src.page_number) {
            setCurrentPage(src.page_number)
        }
        if (src.content) {
            setHighlightText(src.content)
        }
    }

    const getSnippet = (text) => text.length > 80 ? text.substring(0, 80) + "..." : text;

    if (error) return <div className="p-8 text-center text-red-500">Failed to load document details.</div>
    if (!document) return <div className="p-8 text-center text-slate-500">Loading document...</div>

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] -m-8 bg-white dark:bg-zinc-950">
            <div className="h-14 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between px-4 shrink-0">
                <div className="flex items-center min-w-0">
                    <button onClick={() => navigate('/documents')} className="mr-3 p-2 hover:bg-slate-100 dark:hover:bg-zinc-900 rounded-lg shrink-0">
                        <ArrowLeft size={18} />
                    </button>
                    <h1 className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {document.original_filename}
                    </h1>
                </div>
                <span className="text-xs text-slate-500 shrink-0 ml-4">
                    {document.chunk_count} chunks • {document.status}
                </span>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
                {/* LEFT: PDF Viewer */}
                <div className="w-full lg:w-1/2 h-1/2 lg:h-full p-4 bg-slate-50 dark:bg-zinc-900/50">
                    <PDFViewer
                        fileUrl={`/api/documents/${id}/file`}
                        pageNumber={currentPage}
                        onPageChange={setCurrentPage}
                        highlightText={highlightText}
                        onClearHighlight={() => setHighlightText('')}
                    />
                </div>

                {/* RIGHT: AI Chat */}
                <div className="w-full lg:w-1/2 h-1/2 lg:h-full flex flex-col border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                        {messages.length === 0 && (
                            <div className="text-center text-slate-500 mt-16 animate-in fade-in">
                                <Sparkles className="w-12 h-12 mx-auto mb-4 text-indigo-500 opacity-50" />
                                <p className="font-medium text-slate-700 dark:text-zinc-300 mb-1">Document Workspace</p>
                                <p className="text-sm">Ask questions specifically about this document. Click any citation to jump to that page.</p>
                            </div>
                        )}

                        {messages.map((msg, idx) => (
                            <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {msg.role === 'assistant' && (
                                    <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center shrink-0 mt-1 shadow-sm">
                                        <Bot className="w-5 h-5 text-white" />
                                    </div>
                                )}

                                <div className={`max-w-[85%] flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                    <div className={`rounded-2xl px-5 py-3.5 ${msg.role === 'user'
                                        ? 'bg-indigo-600 text-white rounded-br-sm'
                                        : msg.isError
                                            ? 'bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 rounded-bl-sm'
                                            : 'bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-bl-sm'
                                    }`}>
                                        <div className={`prose prose-sm dark:prose-invert max-w-none ${msg.role === 'user' ? 'text-white' : ''}`}>
                                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                                            {msg.isStreaming && <span className="inline-block w-1.5 h-4 ml-1 bg-indigo-500 animate-pulse align-middle"></span>}
                                        </div>
                                    </div>

                                    {msg.sources && msg.sources.length > 0 && !msg.isStreaming && (
                                        <div className="mt-3 w-full">
                                            <p className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-1">
                                                <BookOpen size={12} /> Click to jump to cited page
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {msg.sources.map((src, i) => (
                                                    <div
                                                        key={i}
                                                        onClick={() => handleCitationClick(src)}
                                                        className="flex flex-col p-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg shadow-sm cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors max-w-xs group"
                                                    >
                                                        <div className="flex items-center justify-between gap-4 mb-1">
                                                            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Page {src.page_number || 1}</span>
                                                        </div>
                                                        <p className="text-xs text-slate-500 dark:text-zinc-500 line-clamp-2 group-hover:text-slate-700 dark:group-hover:text-zinc-300">
                                                            "{getSnippet(src.content)}"
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>

                    <div className="p-4 border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                        <form onSubmit={handleSubmit} className="relative flex items-end bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-indigo-500 transition-all shadow-sm">
                            <textarea
                                ref={textareaRef}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); }
                                }}
                                placeholder="Ask a question about this document..."
                                disabled={isLoading}
                                rows={1}
                                className="w-full bg-transparent px-3 py-2 text-sm focus:outline-none resize-none overflow-y-auto max-h-32 dark:text-zinc-100 placeholder-slate-400"
                                style={{ minHeight: '44px' }}
                            />
                            {isLoading ? (
                                <button
                                    type="button"
                                    onClick={stopGeneration}
                                    className="p-2.5 mb-0.5 mr-0.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl transition-colors shrink-0 flex items-center gap-1.5 text-xs font-medium px-3"
                                >
                                    <Square size={12} className="fill-current" /> Stop
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={!input.trim()}
                                    className="p-2.5 mb-0.5 mr-0.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-zinc-800 text-white rounded-xl transition-colors shrink-0"
                                >
                                    <Send size={18} />
                                </button>
                            )}
                        </form>
                    </div>
                </div>
            </div>
        </div>
    )
}

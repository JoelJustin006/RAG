import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { ArrowLeft, Send, Bot, Square, BookOpen, Sparkles } from 'lucide-react'
import PDFViewer from '../components/PDFViewer'
import api, { streamChatMessage } from '../services/api'
import { buildApiUrl } from '../config/api'
import GlassCard from '../components/ui/GlassCard'
import StatusBadge from '../components/ui/StatusBadge'
import { Button } from '../components/ui/button'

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
        if (src.page_number) setCurrentPage(src.page_number)
        if (src.content) setHighlightText(src.content)
    }

    const getSnippet = (text) => text.length > 80 ? text.substring(0, 80) + "..." : text

    if (error) return <div className="p-8 text-center text-rose-500">Failed to load document details.</div>
    if (!document) return <div className="p-8 text-center text-[var(--text-secondary)]">Loading document...</div>

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] -m-4 sm:-m-6 md:-m-8 overflow-hidden">
            <div className="h-14 aurora-glass border-x-0 border-t-0 rounded-none flex items-center justify-between px-4 shrink-0">
                <div className="flex items-center min-w-0">
                    <button onClick={() => navigate('/documents')} className="mr-3 p-2 hover:bg-[var(--surface-secondary)] rounded-xl shrink-0 cursor-pointer">
                        <ArrowLeft size={18} />
                    </button>
                    <h1 className="font-semibold text-sm sm:text-base truncate">{document.original_filename}</h1>
                </div>
                <StatusBadge tone="ai" className="ml-4 shrink-0">
                    {document.chunk_count} chunks • {document.status}
                </StatusBadge>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
                {/* LEFT: PDF Viewer */}
                <div className="w-full lg:w-1/2 h-1/2 lg:h-full p-4 bg-[var(--bg-secondary)]/50">
                    <PDFViewer
                        fileUrl={buildApiUrl(`/api/documents/${id}/file`)}
                        pageNumber={currentPage}
                        onPageChange={setCurrentPage}
                        highlightText={highlightText}
                        onClearHighlight={() => setHighlightText('')}
                    />
                </div>

                {/* RIGHT: AI Chat */}
                <div className="w-full lg:w-1/2 h-1/2 lg:h-full flex flex-col border-t lg:border-t-0 lg:border-l border-[var(--border-subtle)]">
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                        {messages.length === 0 && (
                            <div className="text-center text-[var(--text-secondary)] mt-16 motion-cinematic-enter">
                                <Sparkles className="w-11 h-11 mx-auto mb-3 text-[var(--accent-primary)] opacity-80" />
                                <p className="font-semibold text-[var(--text-primary)] mb-1">Document Workspace</p>
                                <p className="text-xs">Ask questions specifically about this document. Click any citation to jump to that page.</p>
                            </div>
                        )}

                        {messages.map((msg, idx) => (
                            <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {msg.role === 'assistant' && (
                                    <div className={`w-8 h-8 rounded-xl bg-gradient-to-br from-[#695CE7] to-[#42D6E8] flex items-center justify-center shrink-0 mt-1 shadow-sm ${msg.isStreaming ? 'motion-ai-pulse' : ''}`}>
                                        <Bot className="w-4 h-4 text-white" />
                                    </div>
                                )}

                                <div className={`max-w-[85%] flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                    <div
                                        className={`rounded-2xl px-5 py-3.5 ${
                                            msg.role === 'user'
                                                ? 'bg-gradient-to-r from-[#695CE7] to-[#648CFF] text-white rounded-br-sm'
                                                : msg.isError
                                                    ? 'bg-rose-500/12 border border-rose-500/30 text-rose-600 dark:text-rose-300 rounded-bl-sm'
                                                    : 'aurora-glass rounded-bl-sm'
                                        }`}
                                    >
                                        <div className={`prose prose-sm dark:prose-invert max-w-none ${msg.role === 'user' ? 'text-white prose-p:text-white' : ''}`}>
                                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                                            {msg.isStreaming && <span className="inline-block w-1.5 h-4 ml-1 bg-[var(--accent-cyan)] animate-pulse align-middle rounded-sm" />}
                                        </div>
                                    </div>

                                    {msg.sources && msg.sources.length > 0 && !msg.isStreaming && (
                                        <div className="mt-3 w-full">
                                            <p className="text-xs font-semibold text-[var(--text-muted)] mb-2 flex items-center gap-1">
                                                <BookOpen size={12} /> Click to jump to cited page
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {msg.sources.map((src, i) => (
                                                    <GlassCard
                                                        key={i}
                                                        interactive
                                                        onClick={() => handleCitationClick(src)}
                                                        className="p-2.5 cursor-pointer max-w-xs"
                                                    >
                                                        <div className="flex items-center justify-between gap-4 mb-1">
                                                            <span className="text-xs font-semibold text-[var(--accent-cyan)]">Page {src.page_number || 1}</span>
                                                        </div>
                                                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                                                            "{getSnippet(src.content)}"
                                                        </p>
                                                    </GlassCard>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>

                    <div className="p-4 pt-2">
                        <form onSubmit={handleSubmit} className="aurora-glass-elevated rounded-2xl p-2 flex items-end gap-2 focus-within:border-[var(--border-hover)] transition-colors">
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
                                className="w-full bg-transparent px-3 py-2 text-sm focus:outline-none resize-none overflow-y-auto max-h-32 text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                                style={{ minHeight: '44px' }}
                            />
                            {isLoading ? (
                                <Button type="button" variant="destructive" size="sm" onClick={stopGeneration} className="mb-0.5 mr-0.5 shrink-0">
                                    <Square size={12} className="fill-current" /> Stop
                                </Button>
                            ) : (
                                <Button type="submit" variant="aurora" size="icon" disabled={!input.trim()} className="mb-0.5 mr-0.5 shrink-0">
                                    <Send size={17} />
                                </Button>
                            )}
                        </form>
                    </div>
                </div>
            </div>
        </div>
    )
}

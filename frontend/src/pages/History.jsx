import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessageSquare, Clock, Trash2, Search, Plus } from 'lucide-react'
import { getChats, deleteChat, deleteAllChats } from '../services/api'
import { CardSkeleton } from '../components/ui/Skeleton'
import EmptyState from '../components/ui/EmptyState'
import GlassCard from '../components/ui/GlassCard'
import { Button } from '../components/ui/button'
import { useChat } from '../context/ChatContext'

export default function History() {
    const [chats, setChats] = useState([])
    const [isLoading, setIsLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const navigate = useNavigate()
    const { newChat } = useChat()

    const fetchHistory = async () => {
        try {
            const data = await getChats()
            setChats(data)
        } catch (error) {
            console.error("Failed to load chat history", error)
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        fetchHistory()
    }, [])

    const handleDeleteOne = async (e, id) => {
        e.preventDefault()
        e.stopPropagation()
        if (confirm("Delete this conversation?")) {
            await deleteChat(id)
            fetchHistory()
        }
    }

    const handleDeleteAll = async () => {
        if (confirm("Are you sure you want to delete ALL conversations? This cannot be undone.")) {
            await deleteAllChats()
            setChats([])
        }
    }

    const filteredChats = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        if (!q) return chats
        return chats.filter(c => c.title.toLowerCase().includes(q))
    }, [chats, searchQuery])

    return (
        <div className="max-w-4xl mx-auto space-y-6 motion-cinematic-enter">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Chat History</h1>
                    <p className="text-[var(--text-secondary)] mt-1 text-sm">Review and continue your past conversations.</p>
                </div>

                <div className="flex items-center gap-2">
                    <Button variant="aurora" size="sm" onClick={() => { newChat(); navigate('/chat') }}>
                        <Plus size={15} /> New Chat
                    </Button>
                    {chats.length > 0 && (
                        <Button variant="destructive" size="sm" onClick={handleDeleteAll}>
                            <Trash2 size={15} /> Delete All
                        </Button>
                    )}
                </div>
            </div>

            {chats.length > 0 && (
                <div className="relative">
                    <Search size={16} className="absolute left-3.5 top-2.5 text-[var(--text-muted)]" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter conversations by title..."
                        className="aurora-input w-full pl-10 pr-4 py-2 text-sm rounded-xl"
                    />
                </div>
            )}

            {isLoading ? (
                <div className="space-y-3">
                    <CardSkeleton lines={2} />
                    <CardSkeleton lines={2} />
                </div>
            ) : filteredChats.length === 0 ? (
                <EmptyState
                    icon={Clock}
                    title={searchQuery ? 'No matching conversations' : 'No past conversations'}
                    description={searchQuery ? 'Try a different search keyword.' : 'Start an AI chat to see your conversation history here.'}
                    action={!searchQuery && (
                        <Button variant="aurora" size="sm" onClick={() => { newChat(); navigate('/chat') }}>
                            Start a Conversation
                        </Button>
                    )}
                />
            ) : (
                <div className="grid gap-3">
                    {filteredChats.map(chat => (
                        <Link key={chat.id} to={`/chat?id=${chat.id}`} className="block group">
                            <GlassCard interactive className="p-4 flex items-center justify-between">
                                <div className="flex items-center gap-4 min-w-0">
                                    <div className="p-2.5 bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 rounded-xl text-[var(--accent-primary)] shrink-0">
                                        <MessageSquare className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-medium truncate">{chat.title}</h3>
                                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                            {new Date(chat.created_at).toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                <button
                                    onClick={(e) => handleDeleteOne(e, chat.id)}
                                    className="p-2 text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 shrink-0 ml-2 cursor-pointer"
                                    title="Delete conversation"
                                >
                                    <Trash2 size={17} />
                                </button>
                            </GlassCard>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    )
}

import { createContext, useContext, useState, useRef, useEffect } from 'react'
import { streamChatMessage, getChats, getChatHistory, truncateChatMessages } from '../services/api'
import { useAuth } from './AuthContext'

const ChatContext = createContext()

export function ChatProvider({ children }) {
    const { isAuthenticated } = useAuth()
    const [messages, setMessages] = useState([])
    const [chatId, setChatId] = useState(null)
    const [isLoading, setIsLoading] = useState(false)
    const [chats, setChats] = useState([])

    const abortControllerRef = useRef(null)
    const isSubmittingRef = useRef(false)

    // Fetch the recent chat list for the sidebar
    const refreshChats = async () => {
        if (!isAuthenticated) return
        try {
            const data = await getChats()
            setChats(data)
        } catch (err) {
            console.error(err)
        }
    }

    useEffect(() => {
        if (isAuthenticated) {
            refreshChats()
        } else {
            setMessages([])
            setChatId(null)
            setChats([])
        }
    }, [isAuthenticated])

    const loadChat = async (id) => {
        if (isLoading) return // Don't interrupt an active generation
        try {
            const data = await getChatHistory(id)
            setChatId(data.id)
            setMessages(data.messages)
        } catch (err) {
            console.error("Failed to load chat", err)
        }
    }

    const newChat = () => {
        if (isLoading) stopGeneration()
        setMessages([])
        setChatId(null)
    }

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
            const updated = {
                ...last,
                isStreaming: false,
                content: last.content || '_Generation stopped._',
            }
            return [...prev.slice(0, -1), updated]
        })
    }

    const executeStreamedTurn = async (query, documentId = null, collectionId = null, replaceFromIndex = null) => {
        if (isLoading || isSubmittingRef.current) return false
        isSubmittingRef.current = true
        setIsLoading(true)

        if (replaceFromIndex !== null) {
            if (chatId) {
                try {
                    await truncateChatMessages(chatId, replaceFromIndex)
                } catch (err) {
                    isSubmittingRef.current = false
                    setIsLoading(false)
                    throw err
                }
            }
            setMessages(prev => [
                ...prev.slice(0, replaceFromIndex),
                { role: 'user', content: query },
                { role: 'assistant', content: '', isStreaming: true },
            ])
        } else {
            // 1. Add user message and placeholder AI message
            setMessages(prev => [
                ...prev,
                { role: 'user', content: query },
                { role: 'assistant', content: '', isStreaming: true },
            ])
        }

        const controller = new AbortController()
        abortControllerRef.current = controller

        try {
            // 2. Stream
            await streamChatMessage(
                query,
                chatId,
                documentId,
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
                        return [
                            ...prev.slice(0, -1),
                            {
                                ...last,
                                content: `${prefix}Error: ${err}`,
                                isError: true,
                                isStreaming: false,
                            },
                        ]
                    })
                },
                controller.signal,
                () => {
                    // onAbort: ensure streaming cursor is cleared cleanly
                    setMessages(prev => {
                        if (prev.length === 0) return prev
                        const last = prev[prev.length - 1]
                        if (!last.isStreaming) return prev
                        return [
                            ...prev.slice(0, -1),
                            {
                                ...last,
                                isStreaming: false,
                                content: last.content || '_Generation stopped._',
                            },
                        ]
                    })
                },
                collectionId
            )
            return true
        } finally {
            // 3. Finish — never leave loading/streaming stuck
            setMessages(prev => {
                if (prev.length === 0) return prev
                const last = prev[prev.length - 1]
                if (!last.isStreaming) return prev
                return [...prev.slice(0, -1), { ...last, isStreaming: false }]
            })
            isSubmittingRef.current = false
            setIsLoading(false)
            abortControllerRef.current = null
            refreshChats()
        }
    }

    const sendMessage = (query, documentId = null, collectionId = null) =>
        executeStreamedTurn(query, documentId, collectionId, null)

    const editMessage = (messageIndex, newQuery, documentId = null, collectionId = null) =>
        executeStreamedTurn(newQuery, documentId, collectionId, messageIndex)

    return (
        <ChatContext.Provider value={{
            messages, chatId, isLoading, chats,
            sendMessage, editMessage, stopGeneration, newChat, loadChat, refreshChats
        }}>
            {children}
        </ChatContext.Provider>
    )
}

export const useChat = () => useContext(ChatContext)